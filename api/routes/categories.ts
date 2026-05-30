import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Category, ApiResponse } from '../../shared/types.js';

const router = Router();

function mapCategory(row: any): Category {
  return {
    id: row.id,
    name: row.name,
    sort: row.sort,
    createdAt: row.created_at,
  };
}

router.use(authenticateToken);
router.use(requireRoles('admin'));

router.get('/', (req: AuthRequest, res: Response<ApiResponse<Category[]>>): void => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM categories ORDER BY sort ASC, id DESC').all() as any[];
    const categories = rows.map(mapCategory);
    res.json({ success: true, data: categories });
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ success: false, error: '获取分类列表失败' });
  }
});

router.post('/', (req: AuthRequest, res: Response<ApiResponse<Category>>): void => {
  try {
    const { name, sort } = req.body;

    if (!name) {
      res.status(400).json({ success: false, error: '分类名称不能为空' });
      return;
    }

    const db = getDb();
    const existingCategory = db.prepare('SELECT id FROM categories WHERE name = ?').get(name) as any;

    if (existingCategory) {
      res.status(400).json({ success: false, error: '分类名称已存在' });
      return;
    }

    const stmt = db.prepare('INSERT INTO categories (name, sort) VALUES (?, ?)');
    const result = stmt.run(name, sort || 0);

    const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid) as any;
    const category = mapCategory(row);

    res.status(201).json({ success: true, data: category });
  } catch (err) {
    console.error('Create category error:', err);
    res.status(500).json({ success: false, error: '创建分类失败' });
  }
});

router.put('/:id', (req: AuthRequest, res: Response<ApiResponse<Category>>): void => {
  try {
    const id = parseInt(req.params.id);
    const { name, sort } = req.body;

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的分类ID' });
      return;
    }

    if (!name) {
      res.status(400).json({ success: false, error: '分类名称不能为空' });
      return;
    }

    const db = getDb();
    const existingCategory = db.prepare('SELECT id FROM categories WHERE id = ?').get(id) as any;

    if (!existingCategory) {
      res.status(404).json({ success: false, error: '分类不存在' });
      return;
    }

    const duplicateName = db.prepare('SELECT id FROM categories WHERE name = ? AND id != ?').get(name, id) as any;
    if (duplicateName) {
      res.status(400).json({ success: false, error: '分类名称已存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE categories
      SET name = ?, sort = COALESCE(?, sort)
      WHERE id = ?
    `);
    stmt.run(name, sort !== undefined ? sort : null, id);

    const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as any;
    const category = mapCategory(row);

    res.json({ success: true, data: category });
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ success: false, error: '更新分类失败' });
  }
});

router.delete('/:id', (req: AuthRequest, res: Response<ApiResponse>): void => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的分类ID' });
      return;
    }

    const db = getDb();
    const existingCategory = db.prepare('SELECT id FROM categories WHERE id = ?').get(id) as any;

    if (!existingCategory) {
      res.status(404).json({ success: false, error: '分类不存在' });
      return;
    }

    const productCount = db.prepare('SELECT COUNT(*) as count FROM products WHERE category_id = ?').get(id) as any;
    if (productCount.count > 0) {
      res.status(400).json({ success: false, error: '该分类下存在商品，无法删除' });
      return;
    }

    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ success: false, error: '删除分类失败' });
  }
});

export default router;
