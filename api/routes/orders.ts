import { Router, type Response } from 'express';
import { getDb } from '../db/index.js';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';
import type { Order, OrderItem, PaginatedResponse, ApiResponse, CartItem, ActivityDiscount } from '../../shared/types.js';

const router = Router();

router.use(authenticateToken);

function formatOrder(row: any): Order {
  return {
    id: row.id,
    orderNo: row.order_no,
    type: row.type,
    status: row.status,
    memberId: row.member_id,
    memberName: row.member_name,
    couponId: row.coupon_id,
    cashierId: row.cashier_id,
    cashierName: row.cashier_name,
    totalAmount: row.total_amount,
    discountAmount: row.discount_amount,
    payAmount: row.pay_amount,
    payMethod: row.pay_method,
    createdAt: row.created_at,
    items: [],
  };
}

function formatOrderItem(row: any): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    productName: row.product_name,
    price: row.price,
    quantity: row.quantity,
    weight: row.weight,
    subtotal: row.subtotal,
    createdAt: row.created_at,
  };
}

function generateOrderNo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `O${year}${month}${day}${hours}${minutes}${seconds}`;
}

function calculateActivityDiscount(db: any, items: CartItem[], totalAmount: number): {
  bestPromotion: ActivityDiscount | null;
  discountAmount: number;
  itemDiscounts: number[];
} {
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
          }
          itemDiscounts.push(0);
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

  return {
    bestPromotion: bestDiscount,
    discountAmount: Math.round(maxDiscount * 100) / 100,
    itemDiscounts: bestItemDiscounts,
  };
}

function autoUpgradeMemberLevel(db: any, memberId: number, operatorId?: number, operatorName?: string): {
  upgraded: boolean;
  oldLevel: number;
  newLevel: number;
  upgradeType: string;
} {
  const levelsStmt = db.prepare('SELECT * FROM member_levels ORDER BY level ASC');
  const levels = levelsStmt.all() as any[];

  if (levels.length === 0) {
    return { upgraded: false, oldLevel: 0, newLevel: 0, upgradeType: '' };
  }

  const memberStmt = db.prepare('SELECT * FROM members WHERE id = ?');
  const member = memberStmt.get(memberId) as any;

  if (!member) {
    return { upgraded: false, oldLevel: 0, newLevel: 0, upgradeType: '' };
  }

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

  if (newLevel === member.level) {
    return { upgraded: false, oldLevel: member.level, newLevel: member.level, upgradeType: '' };
  }

  const getLevelName = (levelValue: number) => {
    const level = levels.find((l: any) => l.level === levelValue);
    return level ? level.name : '未知等级';
  };

  const oldLevelName = getLevelName(member.level);
  const newLevelName = getLevelName(newLevel);
  const upgradeType = newLevel > member.level ? 'upgrade' : 'downgrade';

  const updateMemberStmt = db.prepare('UPDATE members SET level = ? WHERE id = ?');
  const insertLogStmt = db.prepare(`
    INSERT INTO member_upgrade_logs 
    (member_id, member_name, member_no, old_level, new_level, old_level_name, new_level_name, total_consumption, upgrade_type, operator_id, operator_name, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  updateMemberStmt.run(newLevel, memberId);
  insertLogStmt.run(
    memberId,
    member.name,
    member.member_no,
    member.level,
    newLevel,
    oldLevelName,
    newLevelName,
    totalConsumption,
    upgradeType,
    operatorId || null,
    operatorName || null,
    `消费达标自动${upgradeType === 'upgrade' ? '升级' : '降级'}`
  );

  return {
    upgraded: true,
    oldLevel: member.level,
    newLevel: newLevel,
    upgradeType: upgradeType,
  };
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const pageSize = parseInt(req.query.pageSize as string) || 10;
  const type = req.query.type as string;
  const status = req.query.status as string;
  const dateRange = req.query.dateRange as string;
  const offset = (page - 1) * pageSize;

  const whereClauses: string[] = [];
  const params: any[] = [];

  if (type) {
    whereClauses.push('o.type = ?');
    params.push(type);
  }
  if (status) {
    whereClauses.push('o.status = ?');
    params.push(status);
  }
  if (dateRange) {
    const [startDate, endDate] = dateRange.split(',');
    if (startDate) {
      whereClauses.push('o.created_at >= ?');
      params.push(startDate + ' 00:00:00');
    }
    if (endDate) {
      whereClauses.push('o.created_at <= ?');
      params.push(endDate + ' 23:59:59');
    }
  }

  const whereClause = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM orders o ${whereClause}`);
  const total = (countStmt.get(...params) as any).count;

  const stmt = db.prepare(`
    SELECT o.*, m.name as member_name, u.name as cashier_name
    FROM orders o
    LEFT JOIN members m ON o.member_id = m.id
    LEFT JOIN users u ON o.cashier_id = u.id
    ${whereClause}
    ORDER BY o.created_at DESC
    LIMIT ? OFFSET ?
  `);
  const rows = stmt.all(...params, pageSize, offset) as any[];

  const list = rows.map(formatOrder);

  const result: PaginatedResponse<Order> = {
    list,
    total,
    page,
    pageSize,
  };

  res.json({ success: true, data: result } as ApiResponse<PaginatedResponse<Order>>);
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);

  const orderStmt = db.prepare(`
    SELECT o.*, m.name as member_name, u.name as cashier_name
    FROM orders o
    LEFT JOIN members m ON o.member_id = m.id
    LEFT JOIN users u ON o.cashier_id = u.id
    WHERE o.id = ?
  `);
  const orderRow = orderStmt.get(id) as any;

  if (!orderRow) {
    res.status(404).json({ success: false, error: '订单不存在' } as ApiResponse);
    return;
  }

  const order = formatOrder(orderRow);

  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  const itemRows = itemsStmt.all(id) as any[];
  order.items = itemRows.map(formatOrderItem);

  res.json({ success: true, data: order } as ApiResponse<Order>);
});

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const {
    type = 'offline',
    memberId,
    memberCouponId,
    items,
    totalAmount,
    discountAmount = 0,
    payAmount,
    payMethod,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ success: false, error: '购物车不能为空' } as ApiResponse);
    return;
  }

  if (payAmount === undefined || payAmount < 0) {
    res.status(400).json({ success: false, error: '支付金额无效' } as ApiResponse);
    return;
  }

  const cashierId = req.user?.id;
  if (!cashierId) {
    res.status(401).json({ success: false, error: '未登录' } as ApiResponse);
    return;
  }

  const orderNo = generateOrderNo();

  const insertOrderStmt = db.prepare(`
    INSERT INTO orders (order_no, type, status, member_id, coupon_id, promotion_id, cashier_id, total_amount, coupon_discount, activity_discount, discount_amount, pay_amount, pay_method)
    VALUES (?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertOrderItemStmt = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, price, quantity, weight, discount_amount, subtotal)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const getInventoryStmt = db.prepare('SELECT id, quantity, expiry_date FROM inventory WHERE product_id = ? AND quantity > 0 ORDER BY expiry_date ASC, id ASC');
  const updateInventoryStmt = db.prepare('UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?');
  const insertInventoryLogStmt = db.prepare(`
    INSERT INTO inventory_logs (type, product_id, quantity, operator_id, remark)
    VALUES ('out', ?, ?, ?, '订单出库')
  `);

  const getProductStmt = db.prepare('SELECT name, price, cost FROM products WHERE id = ?');
  const updateMemberStmt = db.prepare('UPDATE members SET points = points + ?, total_consumption = total_consumption + ? WHERE id = ?');
  const getMemberCouponStmt = db.prepare('SELECT * FROM member_coupons WHERE id = ? AND member_id = ? AND status = ?');
  const updateMemberCouponStmt = db.prepare('UPDATE member_coupons SET status = ?, used_at = CURRENT_TIMESTAMP WHERE id = ?');

  const transaction = db.transaction((data: {
    items: CartItem[];
    orderNo: string;
    type: string;
    memberId?: number;
    memberCouponId?: number;
    cashierId: number;
    totalAmount: number;
    couponDiscountAmount: number;
    activityDiscountAmount: number;
    discountAmount: number;
    payAmount: number;
    payMethod?: string;
    activityDiscount?: {
      bestPromotion: ActivityDiscount | null;
      discountAmount: number;
      itemDiscounts: number[];
    };
  }) => {
    let couponId: number | undefined;
    let promotionId: number | undefined;

    if (data.memberCouponId && data.memberId) {
      const memberCoupon = getMemberCouponStmt.get(data.memberCouponId, data.memberId, 'unused');
      if (!memberCoupon) {
        throw new Error('优惠券无效或已使用');
      }
      couponId = (memberCoupon as any).coupon_id;
    }

    if (data.activityDiscount?.bestPromotion) {
      promotionId = data.activityDiscount.bestPromotion.promotionId;
    }

    const orderResult = insertOrderStmt.run(
      data.orderNo,
      data.type,
      data.memberId || null,
      couponId || null,
      promotionId || null,
      data.cashierId,
      data.totalAmount,
      data.couponDiscountAmount || 0,
      data.activityDiscountAmount || 0,
      data.discountAmount,
      data.payAmount,
      data.payMethod || null
    );

    const orderId = orderResult.lastInsertRowid as number;

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const itemDiscount = data.activityDiscount?.itemDiscounts?.[i] || 0;

      const product = getProductStmt.get(item.productId);
      if (!product) {
        throw new Error(`商品不存在: ${item.productId}`);
      }

      insertOrderItemStmt.run(
        orderId,
        item.productId,
        item.productName,
        item.price,
        item.quantity,
        item.weight || null,
        itemDiscount,
        item.subtotal
      );

      let remainingQty = item.quantity;
      const inventoryBatches = getInventoryStmt.all(item.productId) as any[];
      const totalAvailable = inventoryBatches.reduce((sum: number, b: any) => sum + b.quantity, 0);

      if (totalAvailable < remainingQty) {
        throw new Error(`库存不足: ${item.productName}，当前库存${totalAvailable}，需要${remainingQty}`);
      }

      for (const batch of inventoryBatches) {
        if (remainingQty <= 0) break;

        const deductQty = Math.min(remainingQty, batch.quantity);
        const result = updateInventoryStmt.run(deductQty, batch.id, deductQty);
        if (result.changes === 0) {
          throw new Error(`库存扣减失败: ${item.productName}，可能存在并发操作，请重试`);
        }
        remainingQty -= deductQty;
      }

      insertInventoryLogStmt.run(item.productId, item.quantity, data.cashierId);
    }

    if (data.memberCouponId && data.memberId) {
      updateMemberCouponStmt.run('used', data.memberCouponId);
    }

    if (data.memberId) {
      const pointsEarned = Math.floor(data.payAmount);
      updateMemberStmt.run(pointsEarned, data.payAmount, data.memberId);
    }

    return orderId;
  });

  try {
    const activityDiscount = calculateActivityDiscount(db, items, totalAmount);
    const activityDiscountAmount = activityDiscount.discountAmount;
    const couponDiscountAmount = discountAmount - activityDiscountAmount > 0 ? discountAmount - activityDiscountAmount : 0;
    const totalDiscountAmount = activityDiscountAmount + couponDiscountAmount;
    const finalPayAmount = totalAmount - totalDiscountAmount;

    const orderId = transaction({
      items,
      orderNo,
      type,
      memberId,
      memberCouponId,
      cashierId,
      totalAmount,
      couponDiscountAmount,
      activityDiscountAmount,
      discountAmount: totalDiscountAmount,
      payAmount: finalPayAmount,
      payMethod,
      activityDiscount,
    });

    let upgradeResult = null;
    if (memberId) {
      upgradeResult = autoUpgradeMemberLevel(db, memberId, cashierId, req.user?.name);
    }

    res.json({
      success: true,
      data: { 
        orderId, 
        orderNo,
        activityDiscount: activityDiscount.bestPromotion,
        activityDiscountAmount,
        upgradeResult,
      },
      message: upgradeResult?.upgraded 
        ? `订单创建成功，会员已${upgradeResult.upgradeType === 'upgrade' ? '升级' : '降级'}为${upgradeResult.newLevel}级`
        : '订单创建成功',
    } as ApiResponse);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || '订单创建失败',
    } as ApiResponse);
  }
});

router.put('/:id/status', async (req: AuthRequest, res: Response): Promise<void> => {
  const db = getDb();
  const id = parseInt(req.params.id);
  const { status } = req.body;

  if (!status) {
    res.status(400).json({ success: false, error: '状态不能为空' } as ApiResponse);
    return;
  }

  const validStatuses = ['pending', 'paid', 'shipped', 'completed', 'refunded'];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ success: false, error: '无效的订单状态' } as ApiResponse);
    return;
  }

  const checkStmt = db.prepare('SELECT id FROM orders WHERE id = ?');
  const existing = checkStmt.get(id);
  if (!existing) {
    res.status(404).json({ success: false, error: '订单不存在' } as ApiResponse);
    return;
  }

  const stmt = db.prepare('UPDATE orders SET status = ? WHERE id = ?');
  stmt.run(status, id);

  const selectStmt = db.prepare(`
    SELECT o.*, m.name as member_name, u.name as cashier_name
    FROM orders o
    LEFT JOIN members m ON o.member_id = m.id
    LEFT JOIN users u ON o.cashier_id = u.id
    WHERE o.id = ?
  `);
  const orderRow = selectStmt.get(id) as any;
  const order = formatOrder(orderRow);

  res.json({
    success: true,
    data: order,
    message: '订单状态更新成功',
  } as ApiResponse<Order>);
});

export default router;
