import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Inventory, InventoryLog, CheckOrder, CheckItem, PaginatedResponse, ApiResponse } from '../../shared/types.js';

const router = Router();
const db = getDb();

router.use(authenticateToken);
router.use(requireRoles('warehouse'));

function generateCheckNo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `CK${year}${month}${day}${hours}${minutes}${seconds}`;
}

function calculateDaysLeft(expiryDate: string): number {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const today = new Date(todayStr + 'T00:00:00');
  const expiry = new Date(expiryDate + 'T00:00:00');
  const diffTime = expiry.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const keyword = req.query.keyword as string;
    const categoryId = req.query.categoryId as string;
    const offset = (page - 1) * pageSize;

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (keyword) {
      whereClause += ' AND (p.name LIKE ? OR p.barcode LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (categoryId) {
      whereClause += ' AND p.category_id = ?';
      params.push(categoryId);
    }

    const countSql = `
      SELECT COUNT(*) as total
      FROM inventory i
      LEFT JOIN products p ON i.product_id = p.id
      ${whereClause}
    `;
    const { total } = db.prepare(countSql).get(...params) as { total: number };

    const listSql = `
      SELECT 
        i.*,
        p.name as product_name,
        p.category_id,
        c.name as category_name
      FROM inventory i
      LEFT JOIN products p ON i.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY i.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const rows = db.prepare(listSql).all(...params, pageSize, offset) as any[];

    const list = rows.map((row): Inventory => ({
      id: row.id,
      productId: row.product_id,
      productName: row.product_name,
      quantity: row.quantity,
      batchNo: row.batch_no,
      productionDate: row.production_date,
      expiryDate: row.expiry_date,
      daysLeft: calculateDaysLeft(row.expiry_date),
      createdAt: row.created_at
    }));

    const response: ApiResponse<PaginatedResponse<Inventory>> = {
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
    console.error('Get inventory list error:', err);
    res.status(500).json({ success: false, error: '获取库存列表失败' });
  }
});

router.get('/expiring', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const days = parseInt(req.query.days as string) || 7;

    const sql = `
      SELECT 
        i.*,
        p.name as product_name,
        p.category_id,
        c.name as category_name
      FROM inventory i
      LEFT JOIN products p ON i.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE i.expiry_date IS NOT NULL
      ORDER BY i.expiry_date ASC
    `;
    const rows = db.prepare(sql).all() as any[];

    const list = rows
      .map((row): Inventory => ({
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        quantity: row.quantity,
        batchNo: row.batch_no,
        productionDate: row.production_date,
        expiryDate: row.expiry_date,
        daysLeft: calculateDaysLeft(row.expiry_date),
        createdAt: row.created_at
      }))
      .filter((item) => item.daysLeft! <= days);

    res.json({ success: true, data: list });
  } catch (err) {
    console.error('Get expiring inventory error:', err);
    res.status(500).json({ success: false, error: '获取临期商品失败' });
  }
});

router.get('/logs', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const offset = (page - 1) * pageSize;

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (startDate) {
      whereClause += ' AND DATE(il.created_at) >= ?';
      params.push(startDate);
    }

    if (endDate) {
      whereClause += ' AND DATE(il.created_at) <= ?';
      params.push(endDate);
    }

    const countSql = `
      SELECT COUNT(*) as total
      FROM inventory_logs il
      ${whereClause}
    `;
    const { total } = db.prepare(countSql).get(...params) as { total: number };

    const listSql = `
      SELECT 
        il.*,
        p.name as product_name,
        u.name as operator_name
      FROM inventory_logs il
      LEFT JOIN products p ON il.product_id = p.id
      LEFT JOIN users u ON il.operator_id = u.id
      ${whereClause}
      ORDER BY il.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const rows = db.prepare(listSql).all(...params, pageSize, offset) as any[];

    const list = rows.map((row): InventoryLog => ({
      id: row.id,
      type: row.type,
      productId: row.product_id,
      productName: row.product_name,
      quantity: row.quantity,
      operatorId: row.operator_id,
      operatorName: row.operator_name,
      remark: row.remark,
      createdAt: row.created_at
    }));

    const response: ApiResponse<PaginatedResponse<InventoryLog>> = {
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
    console.error('Get inventory logs error:', err);
    res.status(500).json({ success: false, error: '获取库存流水失败' });
  }
});

router.post('/check', async (req: AuthRequest, res: Response): Promise<void> => {
  const createCheckTransaction = db.transaction(() => {
    const operatorId = req.user!.id;
    const checkNo = generateCheckNo();

    const insertCheckOrder = db.prepare(`
      INSERT INTO check_orders (check_no, operator_id, status)
      VALUES (?, ?, 'draft')
    `);
    const checkResult = insertCheckOrder.run(checkNo, operatorId);
    const checkId = checkResult.lastInsertRowid as number;

    const inventorySql = `
      SELECT 
        product_id,
        SUM(quantity) as total_qty
      FROM inventory
      GROUP BY product_id
    `;
    const inventoryItems = db.prepare(inventorySql).all() as any[];

    const insertCheckItem = db.prepare(`
      INSERT INTO check_items (check_id, product_id, system_qty, actual_qty, diff_qty)
      VALUES (?, ?, ?, 0, 0)
    `);

    for (const item of inventoryItems) {
      insertCheckItem.run(checkId, item.product_id, item.total_qty);
    }

    return checkId;
  });

  try {
    const checkId = createCheckTransaction();

    res.status(201).json({ success: true, data: { id: checkId }, message: '盘点单创建成功' });
  } catch (err) {
    console.error('Create check order error:', err);
    res.status(500).json({ success: false, error: '创建盘点单失败' });
  }
});

router.put('/check/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, error: '参数不完整' });
      return;
    }

    const checkSql = 'SELECT * FROM check_orders WHERE id = ?';
    const checkOrder = db.prepare(checkSql).get(id) as any;

    if (!checkOrder) {
      res.status(404).json({ success: false, error: '盘点单不存在' });
      return;
    }

    if (checkOrder.status !== 'draft') {
      res.status(400).json({ success: false, error: '只能编辑草稿状态的盘点单' });
      return;
    }

    const updateItem = db.prepare(`
      UPDATE check_items 
      SET actual_qty = ?
      WHERE id = ?
    `);

    for (const item of items) {
      updateItem.run(item.actualQty, item.id);
    }

    res.json({ success: true, message: '盘点数量更新成功' });
  } catch (err) {
    console.error('Update check items error:', err);
    res.status(500).json({ success: false, error: '更新盘点数量失败' });
  }
});

router.post('/check/:id/complete', async (req: AuthRequest, res: Response): Promise<void> => {
  const completeCheckTransaction = db.transaction((checkId: number) => {
    const operatorId = req.user!.id;

    const itemsSql = `
      SELECT 
        ci.*,
        p.name as product_name
      FROM check_items ci
      LEFT JOIN products p ON ci.product_id = p.id
      WHERE ci.check_id = ?
    `;
    const items = db.prepare(itemsSql).all(checkId) as any[];

    const updateItem = db.prepare(`
      UPDATE check_items 
      SET diff_qty = ?
      WHERE id = ?
    `);

    const insertLog = db.prepare(`
      INSERT INTO inventory_logs (type, product_id, quantity, operator_id, remark)
      VALUES ('check', ?, ?, ?, ?)
    `);

    for (const item of items) {
      const diffQty = item.actual_qty - item.system_qty;
      updateItem.run(diffQty, item.id);

      if (diffQty !== 0) {
        const currentInventory = db.prepare(`
          SELECT id, SUM(quantity) as total_qty 
          FROM inventory 
          WHERE product_id = ?
          GROUP BY product_id
        `).get(item.product_id) as any;

        if (currentInventory) {
          db.prepare(`
            UPDATE inventory 
            SET quantity = quantity + ?
            WHERE product_id = ?
            LIMIT 1
          `).run(diffQty, item.product_id);
        } else {
          db.prepare(`
            INSERT INTO inventory (product_id, quantity, batch_no)
            VALUES (?, ?, '盘点调整')
          `).run(item.product_id, diffQty);
        }

        const remark = diffQty > 0 
          ? `盘点盘盈，商品: ${item.product_name}，数量: +${diffQty}`
          : `盘点盘亏，商品: ${item.product_name}，数量: ${diffQty}`;
        insertLog.run(item.product_id, diffQty, operatorId, remark);
      }
    }

    db.prepare("UPDATE check_orders SET status = 'completed' WHERE id = ?").run(checkId);
  });

  try {
    const { id } = req.params;

    const checkSql = 'SELECT * FROM check_orders WHERE id = ?';
    const checkOrder = db.prepare(checkSql).get(id) as any;

    if (!checkOrder) {
      res.status(404).json({ success: false, error: '盘点单不存在' });
      return;
    }

    if (checkOrder.status !== 'draft') {
      res.status(400).json({ success: false, error: '只能完成草稿状态的盘点单' });
      return;
    }

    completeCheckTransaction(parseInt(id));

    res.json({ success: true, message: '盘点完成，库存已更新' });
  } catch (err) {
    console.error('Complete check order error:', err);
    res.status(500).json({ success: false, error: '完成盘点失败' });
  }
});

export default router;
