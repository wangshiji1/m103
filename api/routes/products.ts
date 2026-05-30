import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, requireRoles, type AuthRequest } from '../middleware/auth.js';
import type { Product, ApiResponse, PaginatedResponse } from '../../shared/types.js';

const router = Router();

function mapProduct(row: any): Product {
  return {
    id: row.id,
    barcode: row.barcode,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    price: row.price,
    cost: row.cost,
    unit: row.unit,
    isWeighed: Boolean(row.is_weighed),
    shelfLife: row.shelf_life,
    createdAt: row.created_at,
  };
}

const PRODUCT_FIELDS = `
  p.id,
  p.barcode,
  p.name,
  p.category_id,
  c.name as category_name,
  p.price,
  p.cost,
  p.unit,
  p.is_weighed,
  p.shelf_life,
  p.created_at
`;

router.get('/', authenticateToken, (req: AuthRequest, res: Response<ApiResponse<PaginatedResponse<Product>>>): void => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const keyword = (req.query.keyword as string) || '';
    const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : null;

    const db = getDb();
    const conditions: string[] = [];
    const params: any[] = [];

    if (keyword) {
      conditions.push('(p.name LIKE ? OR p.barcode LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (categoryId !== null && !isNaN(categoryId)) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRow = db.prepare(`
      SELECT COUNT(*) as total
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
    `).get(...params) as any;
    const total = countRow.total;

    const offset = (page - 1) * pageSize;
    const rows = db.prepare(`
      SELECT ${PRODUCT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset) as any[];

    const products = rows.map(mapProduct);

    res.json({
      success: true,
      data: {
        list: products,
        total,
        page,
        pageSize,
      },
    });
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ success: false, error: '获取商品列表失败' });
  }
});

router.get('/barcode/:barcode', authenticateToken, (req: AuthRequest, res: Response<ApiResponse<Product>>): void => {
  try {
    const barcode = req.params.barcode;

    if (!barcode) {
      res.status(400).json({ success: false, error: '条码不能为空' });
      return;
    }

    const db = getDb();
    const row = db.prepare(`
      SELECT ${PRODUCT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.barcode = ?
    `).get(barcode) as any;

    if (!row) {
      res.status(404).json({ success: false, error: '商品不存在' });
      return;
    }

    const product = mapProduct(row);
    res.json({ success: true, data: product });
  } catch (err) {
    console.error('Get product by barcode error:', err);
    res.status(500).json({ success: false, error: '根据条码查询商品失败' });
  }
});

router.get('/:id', authenticateToken, (req: AuthRequest, res: Response<ApiResponse<Product>>): void => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的商品ID' });
      return;
    }

    const db = getDb();
    const row = db.prepare(`
      SELECT ${PRODUCT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `).get(id) as any;

    if (!row) {
      res.status(404).json({ success: false, error: '商品不存在' });
      return;
    }

    const product = mapProduct(row);
    res.json({ success: true, data: product });
  } catch (err) {
    console.error('Get product error:', err);
    res.status(500).json({ success: false, error: '获取商品信息失败' });
  }
});

router.post('/', authenticateToken, requireRoles('admin'), (req: AuthRequest, res: Response<ApiResponse<Product>>): void => {
  try {
    const { barcode, name, categoryId, price, cost, unit, isWeighed, shelfLife } = req.body;

    if (!name) {
      res.status(400).json({ success: false, error: '商品名称不能为空' });
      return;
    }

    if (price === undefined || price < 0) {
      res.status(400).json({ success: false, error: '售价不能为空且不能小于0' });
      return;
    }

    if (cost === undefined || cost < 0) {
      res.status(400).json({ success: false, error: '成本不能为空且不能小于0' });
      return;
    }

    const db = getDb();

    if (barcode) {
      const existingProduct = db.prepare('SELECT id FROM products WHERE barcode = ?').get(barcode) as any;
      if (existingProduct) {
        res.status(400).json({ success: false, error: '条码已存在' });
        return;
      }
    }

    if (categoryId !== undefined && categoryId !== null) {
      const existingCategory = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId) as any;
      if (!existingCategory) {
        res.status(400).json({ success: false, error: '分类不存在' });
        return;
      }
    }

    const stmt = db.prepare(`
      INSERT INTO products (barcode, name, category_id, price, cost, unit, is_weighed, shelf_life)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      barcode || null,
      name,
      categoryId || null,
      price,
      cost,
      unit || '个',
      isWeighed ? 1 : 0,
      shelfLife || 30
    );

    const row = db.prepare(`
      SELECT ${PRODUCT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `).get(result.lastInsertRowid) as any;

    const product = mapProduct(row);
    res.status(201).json({ success: true, data: product });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ success: false, error: '创建商品失败' });
  }
});

router.put('/:id', authenticateToken, requireRoles('admin'), (req: AuthRequest, res: Response<ApiResponse<Product>>): void => {
  try {
    const id = parseInt(req.params.id);
    const { barcode, name, categoryId, price, cost, unit, isWeighed, shelfLife } = req.body;

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的商品ID' });
      return;
    }

    if (!name) {
      res.status(400).json({ success: false, error: '商品名称不能为空' });
      return;
    }

    if (price === undefined || price < 0) {
      res.status(400).json({ success: false, error: '售价不能为空且不能小于0' });
      return;
    }

    if (cost === undefined || cost < 0) {
      res.status(400).json({ success: false, error: '成本不能为空且不能小于0' });
      return;
    }

    const db = getDb();
    const existingProduct = db.prepare('SELECT id FROM products WHERE id = ?').get(id) as any;

    if (!existingProduct) {
      res.status(404).json({ success: false, error: '商品不存在' });
      return;
    }

    if (barcode) {
      const duplicateBarcode = db.prepare('SELECT id FROM products WHERE barcode = ? AND id != ?').get(barcode, id) as any;
      if (duplicateBarcode) {
        res.status(400).json({ success: false, error: '条码已存在' });
        return;
      }
    }

    if (categoryId !== undefined && categoryId !== null) {
      const existingCategory = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId) as any;
      if (!existingCategory) {
        res.status(400).json({ success: false, error: '分类不存在' });
        return;
      }
    }

    const stmt = db.prepare(`
      UPDATE products
      SET barcode = COALESCE(?, barcode),
          name = ?,
          category_id = COALESCE(?, category_id),
          price = ?,
          cost = ?,
          unit = COALESCE(?, unit),
          is_weighed = COALESCE(?, is_weighed),
          shelf_life = COALESCE(?, shelf_life)
      WHERE id = ?
    `);

    stmt.run(
      barcode || null,
      name,
      categoryId !== undefined ? categoryId : null,
      price,
      cost,
      unit || null,
      isWeighed !== undefined ? (isWeighed ? 1 : 0) : null,
      shelfLife !== undefined ? shelfLife : null,
      id
    );

    const row = db.prepare(`
      SELECT ${PRODUCT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `).get(id) as any;

    const product = mapProduct(row);
    res.json({ success: true, data: product });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ success: false, error: '更新商品失败' });
  }
});

router.delete('/:id', authenticateToken, requireRoles('admin'), (req: AuthRequest, res: Response<ApiResponse>): void => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的商品ID' });
      return;
    }

    const db = getDb();
    const existingProduct = db.prepare('SELECT id FROM products WHERE id = ?').get(id) as any;

    if (!existingProduct) {
      res.status(404).json({ success: false, error: '商品不存在' });
      return;
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ success: false, error: '删除商品失败' });
  }
});

export default router;
