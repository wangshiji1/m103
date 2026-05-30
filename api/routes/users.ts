import { Router, type Response } from 'express';
import bcrypt from 'bcrypt';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { User, ApiResponse, PaginatedResponse } from '../../shared/types.js';

const router = Router();

function mapUser(row: any): User {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = '123456';

router.use(authenticateToken);
router.use(requireRoles('admin'));

router.get('/', (req: AuthRequest, res: Response<ApiResponse<PaginatedResponse<User>>>): void => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const keyword = (req.query.keyword as string) || '';

    const db = getDb();
    let whereClause = '';
    const params: any[] = [];

    if (keyword) {
      whereClause = 'WHERE username LIKE ? OR name LIKE ?';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM users ${whereClause}`).get(...params) as any;
    const total = countRow.total;

    const offset = (page - 1) * pageSize;
    const rows = db.prepare(
      `SELECT * FROM users ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`
    ).all(...params, pageSize, offset) as any[];

    const users = rows.map(mapUser);

    res.json({
      success: true,
      data: {
        list: users,
        total,
        page,
        pageSize,
      },
    });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ success: false, error: '获取用户列表失败' });
  }
});

router.post('/', (req: AuthRequest, res: Response<ApiResponse<User>>): void => {
  try {
    const { username, name, role, status } = req.body;

    if (!username || !name || !role) {
      res.status(400).json({ success: false, error: '用户名、姓名和角色不能为空' });
      return;
    }

    if (!['admin', 'cashier', 'warehouse'].includes(role)) {
      res.status(400).json({ success: false, error: '角色值无效' });
      return;
    }

    if (status && !['active', 'disabled'].includes(status)) {
      res.status(400).json({ success: false, error: '状态值无效' });
      return;
    }

    const db = getDb();
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username) as any;

    if (existingUser) {
      res.status(400).json({ success: false, error: '用户名已存在' });
      return;
    }

    const passwordHash = bcrypt.hashSync(DEFAULT_PASSWORD, SALT_ROUNDS);
    const userStatus = status || 'active';

    const stmt = db.prepare(`
      INSERT INTO users (username, password_hash, name, role, status)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = stmt.run(username, passwordHash, name, role, userStatus);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as any;
    const user = mapUser(row);

    res.status(201).json({ success: true, data: user });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ success: false, error: '创建用户失败' });
  }
});

router.put('/:id', (req: AuthRequest, res: Response<ApiResponse<User>>): void => {
  try {
    const id = parseInt(req.params.id);
    const { name, role, status } = req.body;

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的用户ID' });
      return;
    }

    if (!name || !role) {
      res.status(400).json({ success: false, error: '姓名和角色不能为空' });
      return;
    }

    if (!['admin', 'cashier', 'warehouse'].includes(role)) {
      res.status(400).json({ success: false, error: '角色值无效' });
      return;
    }

    if (status && !['active', 'disabled'].includes(status)) {
      res.status(400).json({ success: false, error: '状态值无效' });
      return;
    }

    const db = getDb();
    const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(id) as any;

    if (!existingUser) {
      res.status(404).json({ success: false, error: '用户不存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE users SET name = ?, role = ?, status = COALESCE(?, status)
      WHERE id = ?
    `);

    stmt.run(name, role, status || null, id);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    const user = mapUser(row);

    res.json({ success: true, data: user });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, error: '更新用户失败' });
  }
});

router.delete('/:id', (req: AuthRequest, res: Response<ApiResponse>): void => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的用户ID' });
      return;
    }

    if (req.user && req.user.id === id) {
      res.status(400).json({ success: false, error: '不能删除当前登录用户' });
      return;
    }

    const db = getDb();
    const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(id) as any;

    if (!existingUser) {
      res.status(404).json({ success: false, error: '用户不存在' });
      return;
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ success: false, error: '删除用户失败' });
  }
});

router.put('/:id/password', (req: AuthRequest, res: Response<ApiResponse>): void => {
  try {
    const id = parseInt(req.params.id);
    const { password } = req.body;

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的用户ID' });
      return;
    }

    const newPassword = password || DEFAULT_PASSWORD;

    if (newPassword.length < 6) {
      res.status(400).json({ success: false, error: '密码长度不能少于6位' });
      return;
    }

    const db = getDb();
    const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(id) as any;

    if (!existingUser) {
      res.status(404).json({ success: false, error: '用户不存在' });
      return;
    }

    const passwordHash = bcrypt.hashSync(newPassword, SALT_ROUNDS);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);

    res.json({ success: true, message: '密码重置成功' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ success: false, error: '重置密码失败' });
  }
});

export default router;
