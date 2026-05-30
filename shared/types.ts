export interface User {
  id: number;
  username: string;
  name: string;
  role: 'admin' | 'cashier' | 'warehouse';
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  role: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  sort: number;
  createdAt: string;
}

export interface Product {
  id: number;
  barcode: string;
  name: string;
  categoryId: number;
  categoryName?: string;
  price: number;
  cost: number;
  unit: string;
  isWeighed: boolean;
  shelfLife: number;
  createdAt: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact: string;
  phone: string;
  address: string;
  createdAt: string;
}

export interface Inventory {
  id: number;
  productId: number;
  productName?: string;
  quantity: number;
  batchNo: string;
  productionDate: string;
  expiryDate: string;
  daysLeft?: number;
  createdAt: string;
}

export interface InventoryLog {
  id: number;
  type: 'in' | 'out' | 'adjust' | 'check';
  productId: number;
  productName?: string;
  quantity: number;
  operatorId: number;
  operatorName?: string;
  remark: string;
  createdAt: string;
}

export interface PurchaseItem {
  id: number;
  orderId: number;
  productId: number;
  productName?: string;
  quantity: number;
  price: number;
  receivedQty: number;
  createdAt: string;
}

export interface PurchaseOrder {
  id: number;
  orderNo: string;
  supplierId: number;
  supplierName?: string;
  operatorId: number;
  operatorName?: string;
  status: 'draft' | 'approved' | 'received' | 'completed';
  items: PurchaseItem[];
  totalAmount?: number;
  createdAt: string;
}

export interface Member {
  id: number;
  memberNo: string;
  name: string;
  phone: string;
  level: number;
  points: number;
  totalConsumption: number;
  createdAt: string;
}

export interface Coupon {
  id: number;
  code: string;
  name: string;
  type: 'discount' | 'fixed' | 'gift';
  value: number;
  minAmount: number;
  startTime: string;
  endTime: string;
  totalCount: number;
  usedCount: number;
  createdAt: string;
}

export interface MemberCoupon {
  id: number;
  memberId: number;
  couponId: number;
  coupon?: Coupon;
  status: 'unused' | 'used' | 'expired';
  usedAt: string;
  createdAt: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  price: number;
  quantity: number;
  weight?: number;
  subtotal: number;
  createdAt: string;
}

export interface Order {
  id: number;
  orderNo: string;
  type: 'online' | 'offline';
  status: 'pending' | 'paid' | 'shipped' | 'completed' | 'refunded';
  memberId?: number;
  memberName?: string;
  couponId?: number;
  cashierId?: number;
  cashierName?: string;
  totalAmount: number;
  discountAmount: number;
  payAmount: number;
  payMethod?: string;
  items: OrderItem[];
  createdAt: string;
}

export interface CartItem {
  productId: number;
  productName: string;
  price: number;
  quantity: number;
  weight?: number;
  subtotal: number;
  isWeighed: boolean;
}

export interface CheckItem {
  id: number;
  checkId: number;
  productId: number;
  productName?: string;
  systemQty: number;
  actualQty: number;
  diffQty: number;
  createdAt: string;
}

export interface CheckOrder {
  id: number;
  checkNo: string;
  operatorId: number;
  operatorName?: string;
  status: 'draft' | 'completed';
  items: CheckItem[];
  createdAt: string;
}

export interface SalesReport {
  date: string;
  orderCount: number;
  totalAmount: number;
  memberAmount: number;
  discountAmount: number;
  profit?: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Promotion {
  id: number;
  name: string;
  type: 'discount' | 'fullcut';
  discountRate?: number;
  fullAmount?: number;
  cutAmount?: number;
  startTime: string;
  endTime: string;
  status: 'draft' | 'active' | 'expired';
  productIds?: number[];
  products?: Product[];
  createdAt: string;
}

export interface ProductAnalysis {
  id: number;
  productId: number;
  productName: string;
  categoryName?: string;
  totalQuantity: number;
  totalAmount: number;
  totalProfit: number;
  avgPrice: number;
  saleDays: number;
  rank?: number;
  inventoryQuantity?: number;
  turnoverRate?: number;
}

export interface MemberLevel {
  id: number;
  level: number;
  name: string;
  minPoints: number;
  maxPoints: number;
  discountRate: number;
  color: string;
  createdAt: string;
}

export interface MemberUpgradeLog {
  id: number;
  memberId: number;
  memberName?: string;
  memberNo?: string;
  oldLevel: number;
  newLevel: number;
  oldLevelName?: string;
  newLevelName?: string;
  totalConsumption: number;
  upgradeType: 'upgrade' | 'downgrade';
  operatorId?: number;
  operatorName?: string;
  remark?: string;
  createdAt: string;
}

export interface ActivityDiscount {
  promotionId: number;
  promotionName: string;
  promotionType: 'discount' | 'fullcut';
  discountAmount: number;
  productIds?: number[];
}
