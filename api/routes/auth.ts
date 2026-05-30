import { Router, type Response } from 'express';
import bcrypt from 'bcrypt';
import { getDb } from '../db/index.js';
import { authenticateToken, generateToken, type AuthRequest } from '../middleware/auth.js';
import type { User, LoginRequest, LoginResponse, ApiResponse } from '../../shared/types.js';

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

router.post('/login', (req: AuthRequest, res: Response<ApiResponse<LoginResponse>>): void => {
  try {
    const { username, password, role }: LoginRequest = req.body;

    if (!username || !password) {
      res.status(400).json({ success: false, error: '用户名和密码不能为空' });
      return;
    }

    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;

    if (!row) {
      res.status(401).json({ success: false, error: '用户名或密码错误' });
      return;
    }

    if (row.status !== 'active') {
      res.status(403).json({ success: false, error: '账户已被禁用' });
      return;
    }

    if (role && row.role !== role) {
      res.status(403).json({ success: false, error: '角色权限不匹配' });
      return;
    }

    const isValidPassword = bcrypt.compareSync(password, row.password_hash);
    if (!isValidPassword) {
      res.status(401).json({ success: false, error: '用户名或密码错误' });
      return;
    }

    const user = mapUser(row);
    const token = generateToken({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });

    res.json({ success: true, data: { token, user } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: '登录失败，请稍后重试' });
  }
});

router.get('/profile', authenticateToken, (req: AuthRequest, res: Response<ApiResponse<User>>): void => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: '未登录' });
      return;
    }

    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id) as any;

    if (!row) {
      res.status(404).json({ success: false, error: '用户不存在' });
      return;
    }

    if (row.status !== 'active') {
      res.status(403).json({ success: false, error: '账户已被禁用' });
      return;
    }

    const user = mapUser(row);
    res.json({ success: true, data: user });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ success: false, error: '获取用户信息失败' });
  }
});

export default router;
