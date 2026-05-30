import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Coupon, PaginatedResponse, ApiResponse } from '../../shared/types.js';

const router = Router();

router.use(authenticateToken);
router.use(requireRoles('admin'));

function formatCoupon(row: any): Coupon {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    value: row.value,
    minAmount: row.min_amount,
    startTime: row.start_time,
    endTime: row.end_time,
    totalCount: row.total_count,
    usedCount: row.used_count,
    createdAt: row.created_at,
  };
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const pageSize = parseInt(req.query.pageSize as string) || 10;
  const keyword = req.query.keyword as string || '';
  const offset = (page - 1) * pageSize;

  let whereClause = '';
  const params: any[] = [];

  if (keyword) {
    whereClause = 'WHERE name LIKE ? OR code LIKE ?';
    const searchTerm = `%${keyword}%`;
    params.push(searchTerm, searchTerm);
  }

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM coupons ${whereClause}`);
  const total = (countStmt.get(...params) as any).count;

  const stmt = db.prepare(`
    SELECT * FROM coupons ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `);
  const rows = stmt.all(...params, pageSize, offset) as any[];

  const list = rows.map(formatCoupon);

  const result: PaginatedResponse<Coupon> = {
    list,
    total,
    page,
    pageSize,
  };

  res.json({ success: true, data: result } as ApiResponse<PaginatedResponse<Coupon>>);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const stmt = db.prepare('SELECT * FROM coupons WHERE id = ?');
  const row = stmt.get(id) as any;

  if (!row) {
    res.status(404).json({ success: false, error: '优惠券不存在' } as ApiResponse);
    return;
  }

  const coupon = formatCoupon(row);
  res.json({ success: true, data: coupon } as ApiResponse<Coupon>);
});

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { code, name, type, value, minAmount, startTime, endTime, totalCount } = req.body;

  if (!code || !name || !type || value === undefined) {
    res.status(400).json({ success: false, error: '必填字段不能为空' } as ApiResponse);
    return;
  }

  const existingStmt = db.prepare('SELECT id FROM coupons WHERE code = ?');
  const existing = existingStmt.get(code);
  if (existing) {
    res.status(400).json({ success: false, error: '优惠券编码已存在' } as ApiResponse);
    return;
  }

  const stmt = db.prepare(`
    INSERT INTO coupons (code, name, type, value, min_amount, start_time, end_time, total_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    code,
    name,
    type,
    value,
    minAmount || 0,
    startTime || null,
    endTime || null,
    totalCount || 0
  );

  const selectStmt = db.prepare('SELECT * FROM coupons WHERE id = ?');
  const row = selectStmt.get(result.lastInsertRowid) as any;
  const coupon = formatCoupon(row);

  res.json({ success: true, data: coupon, message: '优惠券创建成功' } as ApiResponse<Coupon>);
});

router.post('/:id/issue', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const { memberIds } = req.body;

  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    res.status(400).json({ success: false, error: '请选择要发放的会员' } as ApiResponse);
    return;
  }

  const couponStmt = db.prepare('SELECT * FROM coupons WHERE id = ?');
  const coupon = couponStmt.get(id) as any;
  if (!coupon) {
    res.status(404).json({ success: false, error: '优惠券不存在' } as ApiResponse);
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO member_coupons (member_id, coupon_id, status)
    VALUES (?, ?, 'unused')
  `);

  const updateCouponStmt = db.prepare(`
    UPDATE coupons SET used_count = used_count + ? WHERE id = ?
  `);

  const checkMemberStmt = db.prepare('SELECT id FROM members WHERE id = ?');
  const existingCheckStmt = db.prepare(`
    SELECT id FROM member_coupons WHERE member_id = ? AND coupon_id = ? AND status = 'unused'
  `);

  const transaction = db.transaction((memberIds: number[]) => {
    let successCount = 0;
    for (const memberId of memberIds) {
      const member = checkMemberStmt.get(memberId);
      if (!member) continue;

      const existing = existingCheckStmt.get(memberId, id);
      if (existing) continue;

      insertStmt.run(memberId, id);
      successCount++;
    }
    if (successCount > 0) {
      updateCouponStmt.run(successCount, id);
    }
    return successCount;
  });

  try {
    const successCount = transaction(memberIds);
    res.json({
      success: true,
      data: { successCount, totalCount: memberIds.length },
      message: `成功发放 ${successCount} 张优惠券`,
    } as ApiResponse);
  } catch (err) {
    res.status(500).json({ success: false, error: '发放失败，请重试' } as ApiResponse);
  }
});

export default router;
