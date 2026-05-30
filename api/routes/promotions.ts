import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Promotion, ActivityDiscount, ApiResponse, PaginatedResponse } from '../../shared/types.js';

const router = Router();

router.use(authenticateToken);

function formatPromotion(row: any): Promotion {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    discountRate: row.discount_rate,
    fullAmount: row.full_amount,
    cutAmount: row.cut_amount,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status,
    createdAt: row.created_at,
  };
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const pageSize = parseInt(req.query.pageSize as string) || 10;
  const status = req.query.status as string;
  const type = req.query.type as string;
  const offset = (page - 1) * pageSize;

  const whereClauses: string[] = [];
  const params: any[] = [];

  if (status) {
    whereClauses.push('status = ?');
    params.push(status);
  }
  if (type) {
    whereClauses.push('type = ?');
    params.push(type);
  }

  const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM promotions ${whereClause}`);
  const total = (countStmt.get(...params) as any).count;

  const stmt = db.prepare(`
    SELECT * FROM promotions ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `);
  const rows = stmt.all(...params, pageSize, offset) as any[];

  const list = rows.map((row: any) => {
    const promotion = formatPromotion(row);
    const productStmt = db.prepare('SELECT product_id FROM promotion_products WHERE promotion_id = ?');
    const productRows = productStmt.all(row.id) as any[];
    promotion.productIds = productRows.map((pr: any) => pr.product_id);
    return promotion;
  });

  const result: PaginatedResponse<Promotion> = {
    list,
    total,
    page,
    pageSize,
  };

  res.json({ success: true, data: result } as ApiResponse<PaginatedResponse<Promotion>>);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const stmt = db.prepare('SELECT * FROM promotions WHERE id = ?');
  const row = stmt.get(id) as any;

  if (!row) {
    res.status(404).json({ success: false, error: '活动不存在' } as ApiResponse);
    return;
  }

  const promotion = formatPromotion(row);

  const productStmt = db.prepare('SELECT product_id FROM promotion_products WHERE promotion_id = ?');
  const productRows = productStmt.all(id) as any[];
  promotion.productIds = productRows.map((pr: any) => pr.product_id);

  res.json({ success: true, data: promotion } as ApiResponse<Promotion>);
});

router.post('/', requireRoles('admin'), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { name, type, discountRate, fullAmount, cutAmount, startTime, endTime, status = 'draft', productIds = [] } = req.body;

  if (!name || !type || !startTime || !endTime) {
    res.status(400).json({ success: false, error: '请填写完整的活动信息' } as ApiResponse);
    return;
  }

  if (type === 'discount' && (discountRate === undefined || discountRate <= 0 || discountRate >= 1)) {
    res.status(400).json({ success: false, error: '折扣率必须在0到1之间' } as ApiResponse);
    return;
  }

  if (type === 'fullcut' && (fullAmount === undefined || cutAmount === undefined || fullAmount <= cutAmount)) {
    res.status(400).json({ success: false, error: '满减金额配置不正确' } as ApiResponse);
    return;
  }

  const insertPromotionStmt = db.prepare(`
    INSERT INTO promotions (name, type, discount_rate, full_amount, cut_amount, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProductStmt = db.prepare(`
    INSERT INTO promotion_products (promotion_id, product_id)
    VALUES (?, ?)
  `);

  const transaction = db.transaction(() => {
    const result = insertPromotionStmt.run(
      name,
      type,
      type === 'discount' ? discountRate : null,
      type === 'fullcut' ? fullAmount : null,
      type === 'fullcut' ? cutAmount : null,
      startTime,
      endTime,
      status
    );

    const promotionId = result.lastInsertRowid as number;

    if (productIds && productIds.length > 0) {
      for (const productId of productIds) {
        insertProductStmt.run(promotionId, productId);
      }
    }

    return promotionId;
  });

  try {
    const promotionId = transaction();

    const selectStmt = db.prepare('SELECT * FROM promotions WHERE id = ?');
    const row = selectStmt.get(promotionId) as any;
    const promotion = formatPromotion(row);

    const productStmt = db.prepare('SELECT product_id FROM promotion_products WHERE promotion_id = ?');
    const productRows = productStmt.all(promotionId) as any[];
    promotion.productIds = productRows.map((pr: any) => pr.product_id);

    res.json({ success: true, data: promotion, message: '活动创建成功' } as ApiResponse<Promotion>);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message } as ApiResponse);
  }
});

router.put('/:id', requireRoles('admin'), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const { name, type, discountRate, fullAmount, cutAmount, startTime, endTime, status, productIds } = req.body;

  const checkStmt = db.prepare('SELECT id FROM promotions WHERE id = ?');
  const existing = checkStmt.get(id);
  if (!existing) {
    res.status(404).json({ success: false, error: '活动不存在' } as ApiResponse);
    return;
  }

  if (type === 'discount' && discountRate !== undefined && (discountRate <= 0 || discountRate >= 1)) {
    res.status(400).json({ success: false, error: '折扣率必须在0到1之间' } as ApiResponse);
    return;
  }

  if (type === 'fullcut' && fullAmount !== undefined && cutAmount !== undefined && fullAmount <= cutAmount) {
    res.status(400).json({ success: false, error: '满减金额配置不正确' } as ApiResponse);
    return;
  }

  const updateFields: string[] = [];
  const updateValues: any[] = [];

  if (name !== undefined) {
    updateFields.push('name = ?');
    updateValues.push(name);
  }
  if (type !== undefined) {
    updateFields.push('type = ?');
    updateValues.push(type);
  }
  if (discountRate !== undefined) {
    updateFields.push('discount_rate = ?');
    updateValues.push(discountRate);
  }
  if (fullAmount !== undefined) {
    updateFields.push('full_amount = ?');
    updateValues.push(fullAmount);
  }
  if (cutAmount !== undefined) {
    updateFields.push('cut_amount = ?');
    updateValues.push(cutAmount);
  }
  if (startTime !== undefined) {
    updateFields.push('start_time = ?');
    updateValues.push(startTime);
  }
  if (endTime !== undefined) {
    updateFields.push('end_time = ?');
    updateValues.push(endTime);
  }
  if (status !== undefined) {
    updateFields.push('status = ?');
    updateValues.push(status);
  }

  updateValues.push(id);

  const updateStmt = db.prepare(`
    UPDATE promotions SET ${updateFields.join(', ')} WHERE id = ?
  `);

  const deleteProductStmt = db.prepare('DELETE FROM promotion_products WHERE promotion_id = ?');
  const insertProductStmt = db.prepare(`
    INSERT INTO promotion_products (promotion_id, product_id)
    VALUES (?, ?)
  `);

  const transaction = db.transaction(() => {
    updateStmt.run(...updateValues);

    if (productIds !== undefined) {
      deleteProductStmt.run(id);
      if (productIds.length > 0) {
        for (const productId of productIds) {
          insertProductStmt.run(id, productId);
        }
      }
    }
  });

  try {
    transaction();

    const selectStmt = db.prepare('SELECT * FROM promotions WHERE id = ?');
    const row = selectStmt.get(id) as any;
    const promotion = formatPromotion(row);

    const productStmt = db.prepare('SELECT product_id FROM promotion_products WHERE promotion_id = ?');
    const productRows = productStmt.all(id) as any[];
    promotion.productIds = productRows.map((pr: any) => pr.product_id);

    res.json({ success: true, data: promotion, message: '活动更新成功' } as ApiResponse<Promotion>);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message } as ApiResponse);
  }
});

router.delete('/:id', requireRoles('admin'), async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const checkStmt = db.prepare('SELECT id FROM promotions WHERE id = ?');
  const existing = checkStmt.get(id);
  if (!existing) {
    res.status(404).json({ success: false, error: '活动不存在' } as ApiResponse);
    return;
  }

  const deleteProductsStmt = db.prepare('DELETE FROM promotion_products WHERE promotion_id = ?');
  const deletePromotionStmt = db.prepare('DELETE FROM promotions WHERE id = ?');

  const transaction = db.transaction(() => {
    deleteProductsStmt.run(id);
    deletePromotionStmt.run(id);
  });

  transaction();

  res.json({ success: true, message: '活动删除成功' } as ApiResponse);
});

router.post('/calculate', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { items, totalAmount } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ success: false, error: '购物车不能为空' } as ApiResponse);
    return;
  }

  const now = new Date();
  const nowStr = now.toISOString().replace('T', ' ').substring(0, 19);

  const stmt = db.prepare(`
    SELECT p.*, GROUP_CONCAT(pp.product_id) as product_ids
    FROM promotions p
    LEFT JOIN promotion_products pp ON p.id = pp.promotion_id
    WHERE p.status = 'active'
      AND p.start_time <= ?
      AND p.end_time >= ?
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `);

  const promotions = stmt.all(nowStr, nowStr) as any[];

  let bestDiscount: ActivityDiscount | null = null;
  let maxDiscount = 0;
  let bestItemDiscounts: number[] = [];

  for (const promotion of promotions) {
    const productIds = promotion.product_ids ? promotion.product_ids.split(',').map(Number) : null;
    let promotionDiscount = 0;
    const itemDiscounts: number[] = [];

    if (promotion.type === 'discount') {
      for (const item of items) {
        if (productIds === null || productIds.includes(item.productId)) {
          const discount = Math.round(item.subtotal * (1 - promotion.discount_rate) * 100) / 100;
          itemDiscounts.push(discount);
          promotionDiscount += discount;
        } else {
          itemDiscounts.push(0);
        }
      }
    } else if (promotion.type === 'fullcut') {
      if (totalAmount >= promotion.full_amount) {
        let eligibleAmount = 0;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (productIds === null || productIds.includes(item.productId)) {
            eligibleAmount += item.subtotal;
            itemDiscounts.push(0);
          } else {
            itemDiscounts.push(0);
          }
        }

        if (eligibleAmount > 0) {
          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (productIds === null || productIds.includes(item.productId)) {
              const share = Math.round((item.subtotal / eligibleAmount) * promotion.cut_amount * 100) / 100;
              itemDiscounts[i] = share;
            }
          }
          promotionDiscount = promotion.cut_amount;
        }
      }
    }

    if (promotionDiscount > maxDiscount) {
      maxDiscount = promotionDiscount;
      bestDiscount = {
        promotionId: promotion.id,
        promotionName: promotion.name,
        promotionType: promotion.type,
        discountAmount: Math.round(promotionDiscount * 100) / 100,
        productIds: productIds || undefined,
      };
      bestItemDiscounts = itemDiscounts;
    }
  }

  res.json({
    success: true,
    data: {
      bestPromotion: bestDiscount,
      discountAmount: Math.round(maxDiscount * 100) / 100,
      itemDiscounts: bestItemDiscounts,
    },
  } as ApiResponse);
});

export default router;
