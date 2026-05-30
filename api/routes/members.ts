import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Member, MemberCoupon, MemberLevel, MemberUpgradeLog, PaginatedResponse, ApiResponse } from '../../shared/types.js';

const router = Router();

router.use(authenticateToken);
router.use(requireRoles('admin', 'cashier'));

function formatMember(row: any): Member {
  return {
    id: row.id,
    memberNo: row.member_no,
    name: row.name,
    phone: row.phone,
    level: row.level,
    points: row.points,
    totalConsumption: row.total_consumption,
    createdAt: row.created_at,
  };
}

function formatMemberCoupon(row: any): MemberCoupon {
  return {
    id: row.id,
    memberId: row.member_id,
    couponId: row.coupon_id,
    status: row.status,
    usedAt: row.used_at,
    createdAt: row.created_at,
    coupon: row.coupon_id ? {
      id: row.coupon_id,
      code: row.code,
      name: row.coupon_name,
      type: row.type,
      value: row.value,
      minAmount: row.min_amount,
      startTime: row.start_time,
      endTime: row.end_time,
      totalCount: row.total_count,
      usedCount: row.used_count,
      createdAt: row.coupon_created_at,
    } : undefined,
  };
}

function formatMemberLevel(row: any): MemberLevel {
  return {
    id: row.id,
    level: row.level,
    name: row.name,
    minPoints: row.min_points,
    maxPoints: row.max_points,
    discountRate: row.discount_rate,
    color: row.color,
    createdAt: row.created_at,
  };
}

function formatMemberUpgradeLog(row: any): MemberUpgradeLog {
  return {
    id: row.id,
    memberId: row.member_id,
    memberName: row.member_name,
    memberNo: row.member_no,
    oldLevel: row.old_level,
    newLevel: row.new_level,
    oldLevelName: row.old_level_name,
    newLevelName: row.new_level_name,
    totalConsumption: row.total_consumption,
    upgradeType: row.upgrade_type,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    remark: row.remark,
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
    whereClause = 'WHERE name LIKE ? OR phone LIKE ? OR member_no LIKE ?';
    const searchTerm = `%${keyword}%`;
    params.push(searchTerm, searchTerm, searchTerm);
  }

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM members ${whereClause}`);
  const total = (countStmt.get(...params) as any).count;

  const stmt = db.prepare(`
    SELECT * FROM members ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `);
  const rows = stmt.all(...params, pageSize, offset) as any[];

  const list = rows.map(formatMember);

  const result: PaginatedResponse<Member> = {
    list,
    total,
    page,
    pageSize,
  };

  res.json({ success: true, data: result } as ApiResponse<PaginatedResponse<Member>>);
});

router.get('/phone/:phone', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { phone } = req.params;

  const stmt = db.prepare('SELECT * FROM members WHERE phone = ?');
  const row = stmt.get(phone) as any;

  if (!row) {
    res.status(404).json({ success: false, error: '会员不存在' } as ApiResponse);
    return;
  }

  const member = formatMember(row);
  res.json({ success: true, data: member } as ApiResponse<Member>);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const stmt = db.prepare('SELECT * FROM members WHERE id = ?');
  const row = stmt.get(id) as any;

  if (!row) {
    res.status(404).json({ success: false, error: '会员不存在' } as ApiResponse);
    return;
  }

  const member = formatMember(row);
  res.json({ success: true, data: member } as ApiResponse<Member>);
});

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { name, phone, level = 1 } = req.body;

  if (!phone) {
    res.status(400).json({ success: false, error: '手机号不能为空' } as ApiResponse);
    return;
  }

  const existingStmt = db.prepare('SELECT id FROM members WHERE phone = ?');
  const existing = existingStmt.get(phone);
  if (existing) {
    res.status(400).json({ success: false, error: '该手机号已注册' } as ApiResponse);
    return;
  }

  const memberNo = 'M' + Date.now();

  const stmt = db.prepare(`
    INSERT INTO members (member_no, name, phone, level)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(memberNo, name || '', phone, level);

  const selectStmt = db.prepare('SELECT * FROM members WHERE id = ?');
  const row = selectStmt.get(result.lastInsertRowid) as any;
  const member = formatMember(row);

  res.json({ success: true, data: member, message: '会员创建成功' } as ApiResponse<Member>);
});

router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const { name, phone, level, points, totalConsumption } = req.body;

  const checkStmt = db.prepare('SELECT id FROM members WHERE id = ?');
  const existing = checkStmt.get(id);
  if (!existing) {
    res.status(404).json({ success: false, error: '会员不存在' } as ApiResponse);
    return;
  }

  if (phone) {
    const phoneCheckStmt = db.prepare('SELECT id FROM members WHERE phone = ? AND id != ?');
    const phoneExists = phoneCheckStmt.get(phone, id);
    if (phoneExists) {
      res.status(400).json({ success: false, error: '该手机号已被使用' } as ApiResponse);
      return;
    }
  }

  const updateFields: string[] = [];
  const updateValues: any[] = [];

  if (name !== undefined) {
    updateFields.push('name = ?');
    updateValues.push(name);
  }
  if (phone !== undefined) {
    updateFields.push('phone = ?');
    updateValues.push(phone);
  }
  if (level !== undefined) {
    updateFields.push('level = ?');
    updateValues.push(level);
  }
  if (points !== undefined) {
    updateFields.push('points = ?');
    updateValues.push(points);
  }
  if (totalConsumption !== undefined) {
    updateFields.push('total_consumption = ?');
    updateValues.push(totalConsumption);
  }

  updateValues.push(id);

  const stmt = db.prepare(`
    UPDATE members SET ${updateFields.join(', ')} WHERE id = ?
  `);
  stmt.run(...updateValues);

  const selectStmt = db.prepare('SELECT * FROM members WHERE id = ?');
  const row = selectStmt.get(id) as any;
  const member = formatMember(row);

  res.json({ success: true, data: member, message: '会员更新成功' } as ApiResponse<Member>);
});

router.get('/:id/coupons', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const status = req.query.status as string;

  let whereClause = 'WHERE mc.member_id = ?';
  const params: any[] = [id];

  if (status) {
    whereClause += ' AND mc.status = ?';
    params.push(status);
  }

  const stmt = db.prepare(`
    SELECT mc.*, c.code, c.name as coupon_name, c.type, c.value, c.min_amount,
           c.start_time, c.end_time, c.total_count, c.used_count, c.created_at as coupon_created_at
    FROM member_coupons mc
    LEFT JOIN coupons c ON mc.coupon_id = c.id
    ${whereClause}
    ORDER BY mc.created_at DESC
  `);
  const rows = stmt.all(...params) as any[];

  const coupons = rows.map(formatMemberCoupon);
  res.json({ success: true, data: coupons } as ApiResponse<MemberCoupon[]>);
});

router.get('/levels', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();

  const stmt = db.prepare(`
    SELECT * FROM member_levels
    ORDER BY level ASC
  `);
  const rows = stmt.all() as any[];

  const levels = rows.map(formatMemberLevel);
  res.json({ success: true, data: levels } as ApiResponse<MemberLevel[]>);
});

router.post('/levels', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const { id, level, name, minPoints, maxPoints, discountRate, color } = req.body;

  if (level === undefined || !name || minPoints === undefined || maxPoints === undefined || discountRate === undefined) {
    res.status(400).json({ success: false, error: '请填写完整的等级配置信息' } as ApiResponse);
    return;
  }

  if (minPoints > maxPoints) {
    res.status(400).json({ success: false, error: '最低消费额不能大于最高消费额' } as ApiResponse);
    return;
  }

  const levelCheckStmt = db.prepare('SELECT id FROM member_levels WHERE level = ? AND id != ?');
  const levelExists = levelCheckStmt.get(level, id || 0);
  if (levelExists) {
    res.status(400).json({ success: false, error: '该等级值已存在' } as ApiResponse);
    return;
  }

  const overlapStmt = db.prepare(`
    SELECT id FROM member_levels 
    WHERE id != ? AND (
      (min_points <= ? AND max_points >= ?) OR
      (min_points <= ? AND max_points >= ?) OR
      (min_points >= ? AND max_points <= ?)
    )
  `);
  const overlap = overlapStmt.get(id || 0, minPoints, minPoints, maxPoints, maxPoints, minPoints, maxPoints);
  if (overlap) {
    res.status(400).json({ success: false, error: '消费区间与其他等级重叠' } as ApiResponse);
    return;
  }

  let result;
  if (id) {
    const checkStmt = db.prepare('SELECT id FROM member_levels WHERE id = ?');
    const existing = checkStmt.get(id);
    if (!existing) {
      res.status(404).json({ success: false, error: '等级配置不存在' } as ApiResponse);
      return;
    }

    const updateStmt = db.prepare(`
      UPDATE member_levels 
      SET level = ?, name = ?, min_points = ?, max_points = ?, discount_rate = ?, color = ?
      WHERE id = ?
    `);
    updateStmt.run(level, name, minPoints, maxPoints, discountRate, color || '#22c55e', id);
    result = { lastInsertRowid: id };
  } else {
    const insertStmt = db.prepare(`
      INSERT INTO member_levels (level, name, min_points, max_points, discount_rate, color)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    result = insertStmt.run(level, name, minPoints, maxPoints, discountRate, color || '#22c55e');
  }

  const selectStmt = db.prepare('SELECT * FROM member_levels WHERE id = ?');
  const row = selectStmt.get(result.lastInsertRowid) as any;
  const memberLevel = formatMemberLevel(row);

  res.json({ 
    success: true, 
    data: memberLevel, 
    message: id ? '等级配置更新成功' : '等级配置创建成功' 
  } as ApiResponse<MemberLevel>);
});

router.put('/levels/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const { level, name, minPoints, maxPoints, discountRate, color } = req.body;

  const checkStmt = db.prepare('SELECT id FROM member_levels WHERE id = ?');
  const existing = checkStmt.get(id);
  if (!existing) {
    res.status(404).json({ success: false, error: '等级配置不存在' } as ApiResponse);
    return;
  }

  if (level !== undefined) {
    const levelCheckStmt = db.prepare('SELECT id FROM member_levels WHERE level = ? AND id != ?');
    const levelExists = levelCheckStmt.get(level, id);
    if (levelExists) {
      res.status(400).json({ success: false, error: '该等级值已存在' } as ApiResponse);
      return;
    }
  }

  if ((minPoints !== undefined && maxPoints !== undefined) && minPoints > maxPoints) {
    res.status(400).json({ success: false, error: '最低消费额不能大于最高消费额' } as ApiResponse);
    return;
  }

  const updateFields: string[] = [];
  const updateValues: any[] = [];

  if (level !== undefined) {
    updateFields.push('level = ?');
    updateValues.push(level);
  }
  if (name !== undefined) {
    updateFields.push('name = ?');
    updateValues.push(name);
  }
  if (minPoints !== undefined) {
    updateFields.push('min_points = ?');
    updateValues.push(minPoints);
  }
  if (maxPoints !== undefined) {
    updateFields.push('max_points = ?');
    updateValues.push(maxPoints);
  }
  if (discountRate !== undefined) {
    updateFields.push('discount_rate = ?');
    updateValues.push(discountRate);
  }
  if (color !== undefined) {
    updateFields.push('color = ?');
    updateValues.push(color);
  }

  updateValues.push(id);

  const stmt = db.prepare(`
    UPDATE member_levels SET ${updateFields.join(', ')} WHERE id = ?
  `);
  stmt.run(...updateValues);

  const selectStmt = db.prepare('SELECT * FROM member_levels WHERE id = ?');
  const row = selectStmt.get(id) as any;
  const memberLevel = formatMemberLevel(row);

  res.json({ success: true, data: memberLevel, message: '等级配置更新成功' } as ApiResponse<MemberLevel>);
});

router.delete('/levels/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const checkStmt = db.prepare('SELECT id, level FROM member_levels WHERE id = ?');
  const existing = checkStmt.get(id) as any;
  if (!existing) {
    res.status(404).json({ success: false, error: '等级配置不存在' } as ApiResponse);
    return;
  }

  const memberCheckStmt = db.prepare('SELECT COUNT(*) as count FROM members WHERE level = ?');
  const memberCount = (memberCheckStmt.get(existing.level) as any).count;
  if (memberCount > 0) {
    res.status(400).json({ success: false, error: '该等级下存在会员，无法删除' } as ApiResponse);
    return;
  }

  const levelCountStmt = db.prepare('SELECT COUNT(*) as count FROM member_levels');
  const levelCount = (levelCountStmt.get() as any).count;
  if (levelCount <= 1) {
    res.status(400).json({ success: false, error: '至少保留一个等级配置' } as ApiResponse);
    return;
  }

  const stmt = db.prepare('DELETE FROM member_levels WHERE id = ?');
  stmt.run(id);

  res.json({ success: true, message: '等级配置删除成功' } as ApiResponse);
});

router.post('/auto-upgrade', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();

  const levelsStmt = db.prepare('SELECT * FROM member_levels ORDER BY level ASC');
  const levels = levelsStmt.all() as any[];

  if (levels.length === 0) {
    res.status(400).json({ success: false, error: '未配置会员等级' } as ApiResponse);
    return;
  }

  const membersStmt = db.prepare('SELECT * FROM members');
  const members = membersStmt.all() as any[];

  let upgradeCount = 0;
  let downgradeCount = 0;

  const updateMemberStmt = db.prepare('UPDATE members SET level = ? WHERE id = ?');
  const insertLogStmt = db.prepare(`
    INSERT INTO member_upgrade_logs 
    (member_id, member_name, member_no, old_level, new_level, old_level_name, new_level_name, total_consumption, upgrade_type, operator_id, operator_name, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const getLevelName = (levelValue: number) => {
    const level = levels.find((l: any) => l.level === levelValue);
    return level ? level.name : '未知等级';
  };

  const transaction = db.transaction(() => {
    for (const member of members) {
      const totalConsumption = member.total_consumption || 0;
      let newLevel = levels[0].level;

      for (const level of levels) {
        if (totalConsumption >= level.min_points && totalConsumption <= level.max_points) {
          newLevel = level.level;
          break;
        }
      }

      for (const level of levels) {
        if (totalConsumption > level.max_points) {
          newLevel = level.level;
        }
      }

      if (newLevel !== member.level) {
        const oldLevelName = getLevelName(member.level);
        const newLevelName = getLevelName(newLevel);
        const upgradeType = newLevel > member.level ? 'upgrade' : 'downgrade';

        updateMemberStmt.run(newLevel, member.id);
        insertLogStmt.run(
          member.id,
          member.name,
          member.member_no,
          member.level,
          newLevel,
          oldLevelName,
          newLevelName,
          totalConsumption,
          upgradeType,
          req.user?.id,
          req.user?.name,
          `系统自动${upgradeType === 'upgrade' ? '升级' : '降级'}`
        );

        if (upgradeType === 'upgrade') {
          upgradeCount++;
        } else {
          downgradeCount++;
        }
      }
    }
  });

  transaction();

  res.json({ 
    success: true, 
    data: { upgradeCount, downgradeCount, totalProcessed: members.length },
    message: `会员等级自动更新完成，升级${upgradeCount}人，降级${downgradeCount}人` 
  } as ApiResponse);
});

router.get('/upgrade-log', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const pageSize = parseInt(req.query.pageSize as string) || 10;
  const memberId = req.query.memberId as string;
  const upgradeType = req.query.upgradeType as string;
  const offset = (page - 1) * pageSize;

  let whereClause = '';
  const params: any[] = [];

  if (memberId) {
    whereClause = 'WHERE member_id = ?';
    params.push(parseInt(memberId));
  }
  if (upgradeType) {
    whereClause += whereClause ? ' AND upgrade_type = ?' : 'WHERE upgrade_type = ?';
    params.push(upgradeType);
  }

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM member_upgrade_logs ${whereClause}`);
  const total = (countStmt.get(...params) as any).count;

  const stmt = db.prepare(`
    SELECT * FROM member_upgrade_logs ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `);
  const rows = stmt.all(...params, pageSize, offset) as any[];

  const list = rows.map(formatMemberUpgradeLog);

  const result: PaginatedResponse<MemberUpgradeLog> = {
    list,
    total,
    page,
    pageSize,
  };

  res.json({ success: true, data: result } as ApiResponse<PaginatedResponse<MemberUpgradeLog>>);
});

export default router;
