import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Supplier, ApiResponse } from '../../shared/types.js';

const router = Router();

function mapSupplier(row: any): Supplier {
  return {
    id: row.id,
    name: row.name,
    contact: row.contact,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at,
  };
}

router.use(authenticateToken);
router.use(requireRoles('admin', 'warehouse'));

router.get('/', (req: AuthRequest, res: Response<ApiResponse<Supplier[]>>): void => {
  try {
    const keyword = (req.query.keyword as string) || '';

    const db = getDb();
    let whereClause = '';
    const params: any[] = [];

    if (keyword) {
      whereClause = 'WHERE name LIKE ? OR contact LIKE ? OR phone LIKE ?';
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    const rows = db.prepare(`
      SELECT * FROM suppliers
      ${whereClause}
      ORDER BY id DESC
    `).all(...params) as any[];

    const suppliers = rows.map(mapSupplier);
    res.json({ success: true, data: suppliers });
  } catch (err) {
    console.error('Get suppliers error:', err);
    res.status(500).json({ success: false, error: '获取供应商列表失败' });
  }
});

router.post('/', (req: AuthRequest, res: Response<ApiResponse<Supplier>>): void => {
  try {
    const { name, contact, phone, address } = req.body;

    if (!name) {
      res.status(400).json({ success: false, error: '供应商名称不能为空' });
      return;
    }

    const db = getDb();
    const existingSupplier = db.prepare('SELECT id FROM suppliers WHERE name = ?').get(name) as any;

    if (existingSupplier) {
      res.status(400).json({ success: false, error: '供应商名称已存在' });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO suppliers (name, contact, phone, address)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(name, contact || null, phone || null, address || null);

    const row = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(result.lastInsertRowid) as any;
    const supplier = mapSupplier(row);

    res.status(201).json({ success: true, data: supplier });
  } catch (err) {
    console.error('Create supplier error:', err);
    res.status(500).json({ success: false, error: '创建供应商失败' });
  }
});

router.put('/:id', (req: AuthRequest, res: Response<ApiResponse<Supplier>>): void => {
  try {
    const id = parseInt(req.params.id);
    const { name, contact, phone, address } = req.body;

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的供应商ID' });
      return;
    }

    if (!name) {
      res.status(400).json({ success: false, error: '供应商名称不能为空' });
      return;
    }

    const db = getDb();
    const existingSupplier = db.prepare('SELECT id FROM suppliers WHERE id = ?').get(id) as any;

    if (!existingSupplier) {
      res.status(404).json({ success: false, error: '供应商不存在' });
      return;
    }

    const duplicateName = db.prepare('SELECT id FROM suppliers WHERE name = ? AND id != ?').get(name, id) as any;
    if (duplicateName) {
      res.status(400).json({ success: false, error: '供应商名称已存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE suppliers
      SET name = ?,
          contact = COALESCE(?, contact),
          phone = COALESCE(?, phone),
          address = COALESCE(?, address)
      WHERE id = ?
    `);
    stmt.run(name, contact !== undefined ? contact : null, phone !== undefined ? phone : null, address !== undefined ? address : null, id);

    const row = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id) as any;
    const supplier = mapSupplier(row);

    res.json({ success: true, data: supplier });
  } catch (err) {
    console.error('Update supplier error:', err);
    res.status(500).json({ success: false, error: '更新供应商失败' });
  }
});

router.delete('/:id', (req: AuthRequest, res: Response<ApiResponse>): void => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的供应商ID' });
      return;
    }

    const db = getDb();
    const existingSupplier = db.prepare('SELECT id FROM suppliers WHERE id = ?').get(id) as any;

    if (!existingSupplier) {
      res.status(404).json({ success: false, error: '供应商不存在' });
      return;
    }

    const orderCount = db.prepare('SELECT COUNT(*) as count FROM purchase_orders WHERE supplier_id = ?').get(id) as any;
    if (orderCount.count > 0) {
      res.status(400).json({ success: false, error: '该供应商存在关联采购单，无法删除' });
      return;
    }

    db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error('Delete supplier error:', err);
    res.status(500).json({ success: false, error: '删除供应商失败' });
  }
});

export default router;
