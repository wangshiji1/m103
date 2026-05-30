import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { SalesReport, InventoryLog, ApiResponse, ProductAnalysis } from '../../shared/types.js';
import * as xlsx from 'xlsx';

const router = Router();

router.use(authenticateToken);
router.use(requireRoles('admin'));

function formatInventoryLog(row: any): InventoryLog {
  return {
    id: row.id,
    type: row.type,
    productId: row.product_id,
    productName: row.product_name,
    quantity: row.quantity,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    remark: row.remark,
    createdAt: row.created_at,
  };
}

router.get('/sales', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;
  const groupBy = (req.query.groupBy as string) || 'day';

  const whereClauses: string[] = ["o.status IN ('paid', 'completed')"];
  const params: any[] = [];

  if (startDate) {
    whereClauses.push('o.created_at >= ?');
    params.push(startDate + ' 00:00:00');
  }
  if (endDate) {
    whereClauses.push('o.created_at <= ?');
    params.push(endDate + ' 23:59:59');
  }

  const whereClause = 'WHERE ' + whereClauses.join(' AND ');

  const dateFormat = groupBy === 'month'
    ? "strftime('%Y-%m', o.created_at)"
    : "date(o.created_at)";

  const stmt = db.prepare(`
    SELECT
      ${dateFormat} as date,
      COUNT(*) as orderCount,
      SUM(o.total_amount) as totalAmount,
      SUM(CASE WHEN o.member_id IS NOT NULL THEN o.total_amount ELSE 0 END) as memberAmount,
      SUM(o.discount_amount) as discountAmount,
      SUM(profit_data.profit) as profit
    FROM orders o
    LEFT JOIN (
      SELECT oi.order_id, SUM((oi.price - p.cost) * oi.quantity) as profit
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id
      GROUP BY oi.order_id
    ) profit_data ON o.id = profit_data.order_id
    ${whereClause}
    GROUP BY ${dateFormat}
    ORDER BY date DESC
  `);

  const rows = stmt.all(...params) as any[];

  const data: SalesReport[] = rows.map((row: any) => ({
    date: row.date,
    orderCount: row.orderCount || 0,
    totalAmount: row.totalAmount || 0,
    memberAmount: row.memberAmount || 0,
    discountAmount: row.discountAmount || 0,
    profit: row.profit || 0,
  }));

  res.json({ success: true, data } as ApiResponse<SalesReport[]>);
});

router.get('/inventory', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const dateRange = req.query.dateRange as string;
  const productId = req.query.productId as string;

  const whereClauses: string[] = [];
  const params: any[] = [];

  if (dateRange) {
    const [startDate, endDate] = dateRange.split(',');
    if (startDate) {
      whereClauses.push('il.created_at >= ?');
      params.push(startDate + ' 00:00:00');
    }
    if (endDate) {
      whereClauses.push('il.created_at <= ?');
      params.push(endDate + ' 23:59:59');
    }
  }

  if (productId) {
    whereClauses.push('il.product_id = ?');
    params.push(parseInt(productId));
  }

  const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

  const stmt = db.prepare(`
    SELECT il.*, p.name as product_name, u.name as operator_name
    FROM inventory_logs il
    LEFT JOIN products p ON il.product_id = p.id
    LEFT JOIN users u ON il.operator_id = u.id
    ${whereClause}
    ORDER BY il.created_at DESC
  `);

  const rows = stmt.all(...params) as any[];
  const data = rows.map(formatInventoryLog);

  res.json({ success: true, data } as ApiResponse<InventoryLog[]>);
});

router.get('/products/hot', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;
  const limit = parseInt(req.query.limit as string) || 10;

  const whereClauses: string[] = ["o.status IN ('paid', 'completed')"];
  const params: any[] = [];

  if (startDate) {
    whereClauses.push('oi.created_at >= ?');
    params.push(startDate + ' 00:00:00');
  }
  if (endDate) {
    whereClauses.push('oi.created_at <= ?');
    params.push(endDate + ' 23:59:59');
  }

  const whereClause = 'WHERE ' + whereClauses.join(' AND ');

  const stmt = db.prepare(`
    SELECT
      p.id as product_id,
      p.name as product_name,
      c.name as category_name,
      SUM(oi.quantity) as total_quantity,
      SUM(oi.subtotal) as total_amount,
      SUM((oi.price - p.cost) * oi.quantity) as total_profit,
      AVG(oi.price) as avg_price,
      COUNT(DISTINCT date(oi.created_at)) as sale_days
    FROM order_items oi
    LEFT JOIN orders o ON oi.order_id = o.id
    LEFT JOIN products p ON oi.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    ${whereClause}
    GROUP BY p.id, p.name, c.name
    ORDER BY total_quantity DESC
    LIMIT ?
  `);

  params.push(limit);

  const rows = stmt.all(...params) as any[];

  const data: ProductAnalysis[] = rows.map((row: any, index: number) => ({
    id: index + 1,
    productId: row.product_id,
    productName: row.product_name,
    categoryName: row.category_name,
    totalQuantity: row.total_quantity || 0,
    totalAmount: row.total_amount || 0,
    totalProfit: row.total_profit || 0,
    avgPrice: row.avg_price || 0,
    saleDays: row.sale_days || 0,
    rank: index + 1,
  }));

  res.json({ success: true, data } as ApiResponse<ProductAnalysis[]>);
});

router.get('/products/slow', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;
  const limit = parseInt(req.query.limit as string) || 10;

  const whereClauses: string[] = ["o.status IN ('paid', 'completed')"];
  const params: any[] = [];

  if (startDate) {
    whereClauses.push('oi.created_at >= ?');
    params.push(startDate + ' 00:00:00');
  }
  if (endDate) {
    whereClauses.push('oi.created_at <= ?');
    params.push(endDate + ' 23:59:59');
  }

  const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

  const stmt = db.prepare(`
    SELECT
      p.id as product_id,
      p.name as product_name,
      c.name as category_name,
      COALESCE(SUM(oi.quantity), 0) as total_quantity,
      COALESCE(SUM(oi.subtotal), 0) as total_amount,
      COALESCE(SUM((oi.price - p.cost) * oi.quantity), 0) as total_profit,
      COALESCE(AVG(oi.price), p.price) as avg_price,
      COUNT(DISTINCT date(oi.created_at)) as sale_days,
      COALESCE(SUM(i.quantity), 0) as inventory_quantity
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN order_items oi ON p.id = oi.product_id
    LEFT JOIN orders o ON oi.order_id = o.id
    LEFT JOIN inventory i ON p.id = i.product_id
    ${whereClause}
    GROUP BY p.id, p.name, c.name
    HAVING total_quantity = 0 OR (total_quantity < 5 AND inventory_quantity > 0)
    ORDER BY total_quantity ASC, inventory_quantity DESC
    LIMIT ?
  `);

  params.push(limit);

  const rows = stmt.all(...params) as any[];

  const data: ProductAnalysis[] = rows.map((row: any, index: number) => ({
    id: index + 1,
    productId: row.product_id,
    productName: row.product_name,
    categoryName: row.category_name,
    totalQuantity: row.total_quantity || 0,
    totalAmount: row.total_amount || 0,
    totalProfit: row.total_profit || 0,
    avgPrice: row.avg_price || 0,
    saleDays: row.sale_days || 0,
    inventoryQuantity: row.inventory_quantity || 0,
  }));

  res.json({ success: true, data } as ApiResponse<ProductAnalysis[]>);
});

router.get('/products/analysis', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;

  const whereClauses: string[] = ["o.status IN ('paid', 'completed')"];
  const params: any[] = [];

  if (startDate) {
    whereClauses.push('oi.created_at >= ?');
    params.push(startDate + ' 00:00:00');
  }
  if (endDate) {
    whereClauses.push('oi.created_at <= ?');
    params.push(endDate + ' 23:59:59');
  }

  const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

  const dateDiffClause = startDate && endDate
    ? "CAST((julianday(?) - julianday(?)) AS INTEGER) + 1"
    : "30";

  if (startDate && endDate) {
    params.push(endDate, startDate);
  }

  const stmt = db.prepare(`
    SELECT
      p.id as product_id,
      p.name as product_name,
      c.name as category_name,
      COALESCE(SUM(oi.quantity), 0) as total_quantity,
      COALESCE(SUM(oi.subtotal), 0) as total_amount,
      COALESCE(SUM((oi.price - p.cost) * oi.quantity), 0) as total_profit,
      COALESCE(AVG(oi.price), p.price) as avg_price,
      COUNT(DISTINCT date(oi.created_at)) as sale_days,
      COALESCE(SUM(i.quantity), 0) as inventory_quantity,
      CASE
        WHEN COALESCE(SUM(i.quantity), 0) > 0
        THEN COALESCE(SUM(oi.quantity), 0) / (COALESCE(SUM(i.quantity), 0) * 1.0)
        ELSE 0
      END as turnover_rate
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN order_items oi ON p.id = oi.product_id
    LEFT JOIN orders o ON oi.order_id = o.id
    LEFT JOIN inventory i ON p.id = i.product_id
    ${whereClause}
    GROUP BY p.id, p.name, c.name
    ORDER BY total_amount DESC
  `);

  const rows = stmt.all(...params) as any[];

  const data: ProductAnalysis[] = rows.map((row: any, index: number) => ({
    id: index + 1,
    productId: row.product_id,
    productName: row.product_name,
    categoryName: row.category_name,
    totalQuantity: row.total_quantity || 0,
    totalAmount: row.total_amount || 0,
    totalProfit: row.total_profit || 0,
    avgPrice: row.avg_price || 0,
    saleDays: row.sale_days || 0,
    inventoryQuantity: row.inventory_quantity || 0,
    turnoverRate: Math.round(row.turnover_rate * 10000) / 10000 || 0,
  }));

  res.json({ success: true, data } as ApiResponse<ProductAnalysis[]>);
});

router.get('/export', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const type = req.query.type as string;

  if (!type || !['sales', 'inventory', 'purchase'].includes(type)) {
    res.status(400).json({ success: false, error: '无效的导出类型' } as ApiResponse);
    return;
  }

  let worksheetData: any[] = [];
  let filename = '';
  let headers: string[] = [];

  if (type === 'sales') {
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const groupBy = (req.query.groupBy as string) || 'day';

    const whereClauses: string[] = ["o.status IN ('paid', 'completed')"];
    const params: any[] = [];

    if (startDate) {
      whereClauses.push('o.created_at >= ?');
      params.push(startDate + ' 00:00:00');
    }
    if (endDate) {
      whereClauses.push('o.created_at <= ?');
      params.push(endDate + ' 23:59:59');
    }

    const whereClause = 'WHERE ' + whereClauses.join(' AND ');
    const dateFormat = groupBy === 'month'
      ? "strftime('%Y-%m', o.created_at)"
      : "date(o.created_at)";

    const stmt = db.prepare(`
      SELECT
        ${dateFormat} as date,
        COUNT(*) as orderCount,
        SUM(o.total_amount) as totalAmount,
        SUM(CASE WHEN o.member_id IS NOT NULL THEN o.total_amount ELSE 0 END) as memberAmount,
        SUM(o.discount_amount) as discountAmount,
        SUM(profit_data.profit) as profit
      FROM orders o
      LEFT JOIN (
        SELECT oi.order_id, SUM((oi.price - p.cost) * oi.quantity) as profit
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        GROUP BY oi.order_id
      ) profit_data ON o.id = profit_data.order_id
      ${whereClause}
      GROUP BY ${dateFormat}
      ORDER BY date DESC
    `);

    const rows = stmt.all(...params) as any[];
    worksheetData = rows.map((row: any) => ({
      '日期': row.date,
      '订单数': row.orderCount || 0,
      '销售总额': row.totalAmount || 0,
      '会员消费': row.memberAmount || 0,
      '优惠金额': row.discountAmount || 0,
      '利润': row.profit || 0,
    }));
    headers = ['日期', '订单数', '销售总额', '会员消费', '优惠金额', '利润'];
    filename = `销售报表_${new Date().toISOString().split('T')[0]}.xlsx`;
  } else if (type === 'inventory') {
    const dateRange = req.query.dateRange as string;
    const productId = req.query.productId as string;

    const whereClauses: string[] = [];
    const params: any[] = [];

    if (dateRange) {
      const [startDate, endDate] = dateRange.split(',');
      if (startDate) {
        whereClauses.push('il.created_at >= ?');
        params.push(startDate + ' 00:00:00');
      }
      if (endDate) {
        whereClauses.push('il.created_at <= ?');
        params.push(endDate + ' 23:59:59');
      }
    }

    if (productId) {
      whereClauses.push('il.product_id = ?');
      params.push(parseInt(productId));
    }

    const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

    const stmt = db.prepare(`
      SELECT il.*, p.name as product_name, u.name as operator_name
      FROM inventory_logs il
      LEFT JOIN products p ON il.product_id = p.id
      LEFT JOIN users u ON il.operator_id = u.id
      ${whereClause}
      ORDER BY il.created_at DESC
    `);

    const rows = stmt.all(...params) as any[];
    worksheetData = rows.map((row: any) => ({
      'ID': row.id,
      '类型': row.type === 'in' ? '入库' : row.type === 'out' ? '出库' : row.type === 'adjust' ? '调整' : '盘点',
      '商品名称': row.product_name,
      '数量': row.quantity,
      '操作人': row.operator_name,
      '备注': row.remark,
      '操作时间': row.created_at,
    }));
    headers = ['ID', '类型', '商品名称', '数量', '操作人', '备注', '操作时间'];
    filename = `库存台账_${new Date().toISOString().split('T')[0]}.xlsx`;
  } else if (type === 'purchase') {
    const stmt = db.prepare(`
      SELECT po.*, s.name as supplier_name, u.name as operator_name,
             SUM(pi.quantity * pi.price) as total_amount
      FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN users u ON po.operator_id = u.id
      LEFT JOIN purchase_items pi ON po.id = pi.order_id
      GROUP BY po.id
      ORDER BY po.created_at DESC
    `);

    const rows = stmt.all() as any[];
    worksheetData = rows.map((row: any) => ({
      'ID': row.id,
      '采购单号': row.order_no,
      '供应商': row.supplier_name,
      '操作人': row.operator_name,
      '状态': row.status === 'draft' ? '草稿' : row.status === 'approved' ? '已审核' : row.status === 'received' ? '已收货' : '已完成',
      '总金额': row.total_amount || 0,
      '创建时间': row.created_at,
    }));
    headers = ['ID', '采购单号', '供应商', '操作人', '状态', '总金额', '创建时间'];
    filename = `采购报表_${new Date().toISOString().split('T')[0]}.xlsx`;
  }

  const worksheet = xlsx.utils.json_to_sheet(worksheetData, { header: headers });
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, worksheet, 'Sheet1');

  const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

export default router;
