import request from '@/utils/request';
import type {
  User,
  LoginRequest,
  LoginResponse,
  Category,
  Product,
  Supplier,
  Inventory,
  InventoryLog,
  PurchaseOrder,
  PurchaseItem,
  Member,
  MemberCoupon,
  Coupon,
  Order,
  CheckOrder,
  CheckItem,
  SalesReport,
  PaginatedResponse,
  Promotion,
  ProductAnalysis,
  MemberLevel,
  MemberUpgradeLog,
  ActivityDiscount,
} from '../../shared/types';

export const auth = {
  login: (data: LoginRequest): Promise<LoginResponse> => {
    return request.post('/auth/login', data);
  },
  getProfile: (): Promise<User> => {
    return request.get('/auth/profile');
  },
};

export const users = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
  }): Promise<PaginatedResponse<User>> => {
    return request.get('/users', { params });
  },
  create: (data: Omit<User, 'id' | 'createdAt'> & { password?: string }): Promise<User> => {
    return request.post('/users', data);
  },
  update: (id: number, data: Partial<Omit<User, 'id' | 'createdAt'> & { password?: string }>): Promise<User> => {
    return request.put(`/users/${id}`, data);
  },
  remove: (id: number): Promise<void> => {
    return request.delete(`/users/${id}`);
  },
  resetPassword: (id: number, password: string): Promise<void> => {
    return request.post(`/users/${id}/reset-password`, { password });
  },
  disable: (id: number): Promise<void> => {
    return request.post(`/users/${id}/disable`);
  },
  enable: (id: number): Promise<void> => {
    return request.post(`/users/${id}/enable`);
  },
};

export const products = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    categoryId?: number;
    keyword?: string;
  }): Promise<PaginatedResponse<Product>> => {
    return request.get('/products', { params });
  },
  getById: (id: number): Promise<Product> => {
    return request.get(`/products/${id}`);
  },
  getByBarcode: (barcode: string): Promise<Product> => {
    return request.get(`/products/barcode/${barcode}`);
  },
  create: (data: Omit<Product, 'id' | 'createdAt'>): Promise<Product> => {
    return request.post('/products', data);
  },
  update: (id: number, data: Partial<Omit<Product, 'id' | 'createdAt'>>): Promise<Product> => {
    return request.put(`/products/${id}`, data);
  },
  remove: (id: number): Promise<void> => {
    return request.delete(`/products/${id}`);
  },
};

export const categories = {
  getList: (): Promise<Category[]> => {
    return request.get('/categories');
  },
  create: (data: Omit<Category, 'id' | 'createdAt'>): Promise<Category> => {
    return request.post('/categories', data);
  },
  update: (id: number, data: Partial<Omit<Category, 'id' | 'createdAt'>>): Promise<Category> => {
    return request.put(`/categories/${id}`, data);
  },
  remove: (id: number): Promise<void> => {
    return request.delete(`/categories/${id}`);
  },
};

export const suppliers = {
  getList: (): Promise<Supplier[]> => {
    return request.get('/suppliers');
  },
  create: (data: Omit<Supplier, 'id' | 'createdAt'>): Promise<Supplier> => {
    return request.post('/suppliers', data);
  },
  update: (id: number, data: Partial<Omit<Supplier, 'id' | 'createdAt'>>): Promise<Supplier> => {
    return request.put(`/suppliers/${id}`, data);
  },
  remove: (id: number): Promise<void> => {
    return request.delete(`/suppliers/${id}`);
  },
};

export const purchase = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
  }): Promise<PaginatedResponse<PurchaseOrder>> => {
    return request.get('/purchase', { params });
  },
  getById: (id: number): Promise<PurchaseOrder> => {
    return request.get(`/purchase/${id}`);
  },
  create: (data: {
    supplierId: number;
    items: Omit<PurchaseItem, 'id' | 'orderId' | 'receivedQty' | 'createdAt'>[];
  }): Promise<PurchaseOrder> => {
    return request.post('/purchase', data);
  },
  approve: (id: number, status: 'approved' | 'rejected'): Promise<void> => {
    return request.post(`/purchase/${id}/approve`, { status });
  },
  receive: (id: number, data: {
    items: { id: number; productId: number; receivedQty: number }[];
    batchNo: string;
    productionDate: string;
    expiryDate: string;
  }): Promise<void> => {
    return request.post(`/purchase/${id}/receive`, data);
  },
};

export const inventory = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    productId?: number;
  }): Promise<PaginatedResponse<Inventory>> => {
    return request.get('/inventory', { params });
  },
  getExpiring: (days: number): Promise<Inventory[]> => {
    return request.get('/inventory/expiring', { params: { days } });
  },
  getLogs: (params?: {
    page?: number;
    pageSize?: number;
    productId?: number;
    type?: string;
  }): Promise<PaginatedResponse<InventoryLog>> => {
    return request.get('/inventory/logs', { params });
  },
  createCheck: (): Promise<CheckOrder> => {
    return request.post('/inventory/check');
  },
  updateCheck: (id: number, items: Omit<CheckItem, 'id' | 'checkId' | 'createdAt'>[]): Promise<void> => {
    return request.put(`/inventory/check/${id}`, { items });
  },
  completeCheck: (id: number): Promise<void> => {
    return request.post(`/inventory/check/${id}/complete`);
  },
};

export const members = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
  }): Promise<PaginatedResponse<Member>> => {
    return request.get('/members', { params });
  },
  getById: (id: number): Promise<Member> => {
    return request.get(`/members/${id}`);
  },
  getByPhone: (phone: string): Promise<Member> => {
    return request.get(`/members/phone/${phone}`);
  },
  create: (data: Omit<Member, 'id' | 'createdAt'> & { createdAt?: string }): Promise<Member> => {
    return request.post('/members', data);
  },
  update: (id: number, data: Partial<Omit<Member, 'id' | 'createdAt'>>): Promise<Member> => {
    return request.put(`/members/${id}`, data);
  },
  getCoupons: (id: number): Promise<MemberCoupon[]> => {
    return request.get(`/members/${id}/coupons`);
  },
  getLevels: (): Promise<MemberLevel[]> => {
    return request.get('/members/levels');
  },
  saveLevel: (data: Partial<MemberLevel>): Promise<MemberLevel> => {
    return request.post('/members/levels', data);
  },
  deleteLevel: (id: number): Promise<void> => {
    return request.delete(`/members/levels/${id}`);
  },
  autoUpgrade: (): Promise<{ upgradeCount: number; downgradeCount: number; totalProcessed: number }> => {
    return request.post('/members/auto-upgrade');
  },
  getUpgradeLog: (params?: {
    page?: number;
    pageSize?: number;
    memberId?: number;
    upgradeType?: string;
  }): Promise<PaginatedResponse<MemberUpgradeLog>> => {
    return request.get('/members/upgrade-log', { params });
  },
};

export const coupons = {
  getList: (): Promise<Coupon[]> => {
    return request.get('/coupons');
  },
  getById: (id: number): Promise<Coupon> => {
    return request.get(`/coupons/${id}`);
  },
  create: (data: Omit<Coupon, 'id' | 'usedCount' | 'createdAt'>): Promise<Coupon> => {
    return request.post('/coupons', data);
  },
  issue: (id: number, memberIds: number[]): Promise<void> => {
    return request.post(`/coupons/${id}/issue`, { memberIds });
  },
};

export const promotions = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    type?: string;
  }): Promise<PaginatedResponse<Promotion>> => {
    return request.get('/promotions', { params });
  },
  getById: (id: number): Promise<Promotion> => {
    return request.get(`/promotions/${id}`);
  },
  create: (data: Omit<Promotion, 'id' | 'createdAt'>): Promise<Promotion> => {
    return request.post('/promotions', data);
  },
  update: (id: number, data: Partial<Omit<Promotion, 'id' | 'createdAt'>>): Promise<Promotion> => {
    return request.put(`/promotions/${id}`, data);
  },
  remove: (id: number): Promise<void> => {
    return request.delete(`/promotions/${id}`);
  },
  calculate: (data: {
    items: { productId: number; price: number; quantity: number; subtotal: number }[];
    totalAmount: number;
  }): Promise<{
    bestPromotion: ActivityDiscount | null;
    discountAmount: number;
    itemDiscounts: number[];
  }> => {
    return request.post('/promotions/calculate', data);
  },
};

export const orders = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PaginatedResponse<Order>> => {
    return request.get('/orders', { params });
  },
  getById: (id: number): Promise<Order> => {
    return request.get(`/orders/${id}`);
  },
  create: (data: {
    type: 'online' | 'offline';
    memberId?: number;
    memberCouponId?: number;
    payMethod?: string;
    items: {
      productId: number;
      productName: string;
      price: number;
      quantity: number;
      weight?: number;
      subtotal: number;
    }[];
    totalAmount: number;
    discountAmount: number;
    payAmount: number;
  }): Promise<{
    orderId: number;
    orderNo: string;
    activityDiscount?: ActivityDiscount;
    activityDiscountAmount?: number;
    upgradeResult?: {
      upgraded: boolean;
      oldLevel: number;
      newLevel: number;
      upgradeType: string;
    };
  }> => {
    return request.post('/orders', data);
  },
  updateStatus: (id: number, status: Order['status']): Promise<void> => {
    return request.put(`/orders/${id}/status`, { status });
  },
};

export const reports = {
  getSales: (params?: {
    startDate?: string;
    endDate?: string;
    groupBy?: 'day' | 'month' | 'year';
  }): Promise<SalesReport[]> => {
    return request.get('/reports/sales', { params });
  },
  getInventory: (params?: {
    categoryId?: number;
    lowStock?: boolean;
  }): Promise<Inventory[]> => {
    return request.get('/reports/inventory', { params });
  },
  getHotProducts: (params?: {
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<ProductAnalysis[]> => {
    return request.get('/reports/products/hot', { params });
  },
  getSlowProducts: (params?: {
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<ProductAnalysis[]> => {
    return request.get('/reports/products/slow', { params });
  },
  getProductAnalysis: (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<ProductAnalysis[]> => {
    return request.get('/reports/products/analysis', { params });
  },
  exportReport: (type: 'sales' | 'inventory' | 'orders', params?: Record<string, any>): Promise<Blob> => {
    return request.get(`/reports/export/${type}`, {
      params,
      responseType: 'blob',
    });
  },
};

export default {
  auth,
  users,
  products,
  categories,
  suppliers,
  purchase,
  inventory,
  members,
  coupons,
  promotions,
  orders,
  reports,
};
