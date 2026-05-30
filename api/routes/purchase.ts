import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { PurchaseOrder, PurchaseItem, PaginatedResponse, ApiResponse } from '../../shared/types.js';

const router = Router();
const db = getDb();

router.use(authenticateToken);
router.use(requireRoles('warehouse'));

function generateOrderNo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `PO${year}${month}${day}${hours}${minutes}${seconds}`;
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;
    const offset = (page - 1) * pageSize;

    let whereClause = '';
    const params: any[] = [];

    if (status) {
      whereClause = 'WHERE po.status = ?';
      params.push(status);
    }

    const countSql = `
      SELECT COUNT(*) as total
      FROM purchase_orders po
      ${whereClause}
    `;
    const { total } = db.prepare(countSql).get(...params) as { total: number };

    const listSql = `
      SELECT 
        po.*,
        s.name as supplier_name,
        u.name as operator_name
      FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN users u ON po.operator_id = u.id
      ${whereClause}
      ORDER BY po.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const rows = db.prepare(listSql).all(...params, pageSize, offset) as any[];

    const list = rows.map((row): PurchaseOrder => {
      const itemsSql = `
        SELECT 
          pi.*,
          p.name as product_name
        FROM purchase_items pi
        LEFT JOIN products p ON pi.product_id = p.id
        WHERE pi.order_id = ?
      `;
      const items = db.prepare(itemsSql).all(row.id) as any[];

      const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.price, 0);

      return {
        id: row.id,
        orderNo: row.order_no,
        supplierId: row.supplier_id,
        supplierName: row.supplier_name,
        operatorId: row.operator_id,
        operatorName: row.operator_name,
        status: row.status,
        items: items.map((item): PurchaseItem => ({
          id: item.id,
          orderId: item.order_id,
          productId: item.product_id,
          productName: item.product_name,
          quantity: item.quantity,
          price: item.price,
          receivedQty: item.received_qty,
          createdAt: item.created_at
        })),
        totalAmount,
        createdAt: row.created_at
      };
    });

    const response: ApiResponse<PaginatedResponse<PurchaseOrder>> = {
      success: true,
      data: {
        list,
        total,
        page,
        pageSize
      }
    };

    res.json(response);
  } catch (err) {
    console.error('Get purchase orders error:', err);
    res.status(500).json({ success: false, error: '获取采购单列表失败' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const orderSql = `
      SELECT 
        po.*,
        s.name as supplier_name,
        u.name as operator_name
      FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN users u ON po.operator_id = u.id
      WHERE po.id = ?
    `;
    const row = db.prepare(orderSql).get(id) as any;

    if (!row) {
      res.status(404).json({ success: false, error: '采购单不存在' });
      return;
    }

    const itemsSql = `
      SELECT 
        pi.*,
        p.name as product_name
      FROM purchase_items pi
      LEFT JOIN products p ON pi.product_id = p.id
      WHERE pi.order_id = ?
    `;
    const items = db.prepare(itemsSql).all(id) as any[];

    const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.price, 0);

    const order: PurchaseOrder = {
      id: row.id,
      orderNo: row.order_no,
      supplierId: row.supplier_id,
      supplierName: row.supplier_name,
      operatorId: row.operator_id,
      operatorName: row.operator_name,
      status: row.status,
      items: items.map((item): PurchaseItem => ({
        id: item.id,
        orderId: item.order_id,
        productId: item.product_id,
        productName: item.product_name,
        quantity: item.quantity,
        price: item.price,
        receivedQty: item.received_qty,
        createdAt: item.created_at
      })),
      totalAmount,
      createdAt: row.created_at
    };

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('Get purchase order detail error:', err);
    res.status(500).json({ success: false, error: '获取采购单详情失败' });
  }
});

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const insertTransaction = db.transaction((data: any) => {
    const { supplierId, items } = data;
    const operatorId = req.user!.id;
    const orderNo = generateOrderNo();

    const insertOrder = db.prepare(`
      INSERT INTO purchase_orders (order_no, supplier_id, operator_id, status)
      VALUES (?, ?, ?, 'draft')
    `);
    const orderResult = insertOrder.run(orderNo, supplierId, operatorId);
    const orderId = orderResult.lastInsertRowid as number;

    const insertItem = db.prepare(`
      INSERT INTO purchase_items (order_id, product_id, quantity, price, received_qty)
      VALUES (?, ?, ?, ?, 0)
    `);

    for (const item of items) {
      insertItem.run(orderId, item.productId, item.quantity, item.price);
    }

    return orderId;
  });

  try {
    const { supplierId, items } = req.body;

    if (!supplierId || !items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, error: '参数不完整' });
      return;
    }

    const orderId = insertTransaction({ supplierId, items });

    res.status(201).json({ success: true, data: { id: orderId }, message: '采购单创建成功' });
  } catch (err) {
    console.error('Create purchase order error:', err);
    res.status(500).json({ success: false, error: '创建采购单失败' });
  }
});

router.put('/:id/approve', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const checkSql = 'SELECT * FROM purchase_orders WHERE id = ?';
    const order = db.prepare(checkSql).get(id) as any;

    if (!order) {
      res.status(404).json({ success: false, error: '采购单不存在' });
      return;
    }

    if (order.status !== 'draft') {
      res.status(400).json({ success: false, error: '只能审核草稿状态的采购单' });
      return;
    }

    const updateSql = "UPDATE purchase_orders SET status = 'approved' WHERE id = ?";
    db.prepare(updateSql).run(id);

    res.json({ success: true, message: '采购单审核成功' });
  } catch (err) {
    console.error('Approve purchase order error:', err);
    res.status(500).json({ success: false, error: '审核采购单失败' });
  }
});

router.post('/:id/receive', async (req: AuthRequest, res: Response): Promise<void> => {
  const receiveTransaction = db.transaction((data: any) => {
    const { orderId, items, batchNo, productionDate, expiryDate } = data;
    const operatorId = req.user!.id;

    const updateItemQty = db.prepare(`
      UPDATE purchase_items 
      SET received_qty = received_qty + ?
      WHERE id = ?
    `);

    const updateInventory = db.prepare(`
      UPDATE inventory 
      SET quantity = quantity + ?
      WHERE product_id = ? AND batch_no = ?
    `);

    const insertInventory = db.prepare(`
      INSERT INTO inventory (product_id, quantity, batch_no, production_date, expiry_date)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertLog = db.prepare(`
      INSERT INTO inventory_logs (type, product_id, quantity, operator_id, remark)
      VALUES ('in', ?, ?, ?, ?)
    `);

    for (const item of items) {
      updateItemQty.run(item.receivedQty, item.id);

      const existingInventory = db.prepare(`
        SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?
      `).get(item.productId, batchNo) as any;

      if (existingInventory) {
        updateInventory.run(item.receivedQty, item.productId, batchNo);
      } else {
        insertInventory.run(item.productId, item.receivedQty, batchNo, productionDate, expiryDate);
      }

      insertLog.run(item.productId, item.receivedQty, operatorId, `采购入库，订单ID: ${orderId}`);
    }

    const checkAllReceived = db.prepare(`
      SELECT 
        SUM(quantity) as total_qty,
        SUM(received_qty) as total_received
      FROM purchase_items 
      WHERE order_id = ?
    `);
    const { total_qty, total_received } = checkAllReceived.get(orderId) as any;

    if (total_received >= total_qty) {
      db.prepare("UPDATE purchase_orders SET status = 'completed' WHERE id = ?").run(orderId);
    } else {
      db.prepare("UPDATE purchase_orders SET status = 'received' WHERE id = ?").run(orderId);
    }
  });

  try {
    const { id } = req.params;
    const { items, batchNo, productionDate, expiryDate } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, error: '参数不完整' });
      return;
    }

    const checkSql = 'SELECT * FROM purchase_orders WHERE id = ?';
    const order = db.prepare(checkSql).get(id) as any;

    if (!order) {
      res.status(404).json({ success: false, error: '采购单不存在' });
      return;
    }

    if (order.status !== 'approved') {
      res.status(400).json({ success: false, error: '只能入库已审核的采购单' });
      return;
    }

    receiveTransaction({ orderId: id, items, batchNo, productionDate, expiryDate });

    res.json({ success: true, message: '采购入库成功' });
  } catch (err) {
    console.error('Receive purchase order error:', err);
    res.status(500).json({ success: false, error: '采购入库失败' });
  }
});

export default router;
