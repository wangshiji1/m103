## 1. 架构设计

```mermaid
flowchart TD
    subgraph "前端层 (React + TypeScript)"
        A1["登录页面"]
        A2["收银台页面"]
        A3["商品管理页面"]
        A4["采购管理页面"]
        A5["库存管理页面"]
        A6["会员管理页面"]
        A7["营销管理页面"]
        A8["订单管理页面"]
        A9["报表中心页面"]
        A10["系统设置页面"]
    end

    subgraph "状态管理层 (Zustand)"
        B1["用户状态Store"]
        B2["购物车Store"]
        B3["商品Store"]
        B4["订单Store"]
        B5["会员Store"]
    end

    subgraph "后端服务层 (Express + TypeScript)"
        C1["认证中间件"]
        C2["权限中间件"]
        C3["用户控制器"]
        C4["商品控制器"]
        C5["采购控制器"]
        C6["库存控制器"]
        C7["会员控制器"]
        C8["营销控制器"]
        C9["订单控制器"]
        C10["报表控制器"]
    end

    subgraph "数据层 (SQLite + Mock数据)"
        D1["用户表"]
        D2["商品表"]
        D3["分类表"]
        D4["供应商表"]
        D5["采购单表"]
        D6["库存表"]
        D7["库存流水表"]
        D8["会员表"]
        D9["优惠券表"]
        D10["订单表"]
        D11["订单明细表"]
        D12["盘点单表"]
    end

    A1 --> C3
    A2 --> C9
    A3 --> C4
    A4 --> C5
    A5 --> C6
    A6 --> C7
    A7 --> C8
    A8 --> C9
    A9 --> C10
    A10 --> C3

    B1 --> A1
    B2 --> A2
    B3 --> A3
    B4 --> A8
    B5 --> A6

    C1 --> C3
    C2 --> C4
    C2 --> C5
    C2 --> C6
    C2 --> C7
    C2 --> C8
    C2 --> C9
    C2 --> C10

    C3 --> D1
    C4 --> D2
    C4 --> D3
    C5 --> D4
    C5 --> D5
    C6 --> D6
    C6 --> D7
    C6 --> D12
    C7 --> D8
    C8 --> D9
    C9 --> D10
    C9 --> D11
    C10 --> D10
    C10 --> D7
```

## 2. 技术描述

- **前端框架**：React@18 + TypeScript@5 + Vite@5
- **状态管理**：Zustand@4
- **路由管理**：react-router-dom@6
- **UI框架**：Tailwind CSS@3
- **图标库**：lucide-react@0.344
- **图表库**：recharts@2
- **Excel导出**：xlsx@0.18
- **HTTP客户端**：axios@1
- **后端框架**：Express@4 + TypeScript@5
- **数据库**：SQLite3（内置mock数据，无需额外安装）
- **初始化工具**：vite-init
- **项目模板**：react-express-ts（React + Express + TypeScript）

## 3. 路由定义

| 路由路径 | 页面名称 | 权限角色 | 说明 |
|----------|----------|----------|------|
| /login | 登录页 | 公开 | 用户登录入口，角色选择 |
| / | 首页仪表盘 | 全部角色 | 数据概览，快捷入口 |
| /cashier | 收银台 | 收银员、管理员 | 扫码收银、称重计价、结算 |
| /products | 商品列表 | 管理员 | 商品信息CRUD、分类管理 |
| /products/categories | 商品分类 | 管理员 | 分类管理 |
| /purchase | 采购订单 | 仓管员、管理员 | 采购单创建、审核 |
| /purchase/stock-in | 入库验收 | 仓管员、管理员 | 采购入库、扫码验收 |
| /inventory | 库存查询 | 仓管员、管理员 | 实时库存查询 |
| /inventory/check | 库存盘点 | 仓管员、管理员 | 盘点单创建、录入 |
| /inventory/expiring | 临期预警 | 仓管员、管理员 | 临期商品列表、处理 |
| /members | 会员列表 | 收银员、管理员 | 会员信息管理 |
| /marketing/coupons | 优惠券管理 | 管理员 | 优惠券创建、发放 |
| /orders | 订单列表 | 全部角色 | 订单查询、状态管理 |
| /orders/online | 线上订单 | 收银员、管理员 | 线上订单接单处理 |
| /reports/sales | 销售报表 | 管理员 | 销售数据统计分析 |
| /reports/inventory | 库存报表 | 管理员 | 库存台账、出入库流水 |
| /reports/finance | 营收报表 | 管理员 | 财务分析、数据导出 |
| /settings/users | 用户管理 | 管理员 | 系统用户、角色分配 |
| /settings/system | 系统设置 | 管理员 | 系统参数配置 |

## 4. API 定义

### 4.1 类型定义

```typescript
// 用户相关
interface User {
  id: number;
  username: string;
  name: string;
  role: 'admin' | 'cashier' | 'warehouse';
  status: 'active' | 'disabled';
  createdAt: string;
}

interface LoginRequest {
  username: string;
  password: string;
  role: string;
}

interface LoginResponse {
  token: string;
  user: User;
}

// 商品相关
interface Product {
  id: number;
  barcode: string;
  name: string;
  categoryId: number;
  price: number;
  cost: number;
  unit: string;
  isWeighed: boolean;
  shelfLife: number;
  createdAt: string;
}

interface Category {
  id: number;
  name: string;
  sort: number;
}

// 库存相关
interface Inventory {
  id: number;
  productId: number;
  quantity: number;
  batchNo: string;
  productionDate: string;
  expiryDate: string;
  createdAt: string;
}

interface InventoryLog {
  id: number;
  type: 'in' | 'out' | 'adjust' | 'check';
  productId: number;
  quantity: number;
  operatorId: number;
  remark: string;
  createdAt: string;
}

// 采购相关
interface PurchaseOrder {
  id: number;
  orderNo: string;
  supplierId: number;
  status: 'draft' | 'approved' | 'received' | 'completed';
  items: PurchaseItem[];
  createdAt: string;
}

interface PurchaseItem {
  id: number;
  productId: number;
  quantity: number;
  price: number;
  receivedQty: number;
}

// 会员相关
interface Member {
  id: number;
  memberNo: string;
  name: string;
  phone: string;
  level: number;
  points: number;
  totalConsumption: number;
  createdAt: string;
}

// 优惠券相关
interface Coupon {
  id: number;
  code: string;
  type: 'discount' | 'fixed' | 'gift';
  value: number;
  minAmount: number;
  startTime: string;
  endTime: string;
  totalCount: number;
  usedCount: number;
}

// 订单相关
interface Order {
  id: number;
  orderNo: string;
  type: 'online' | 'offline';
  status: 'pending' | 'paid' | 'shipped' | 'completed' | 'refunded';
  memberId?: number;
  couponId?: number;
  totalAmount: number;
  discountAmount: number;
  payAmount: number;
  payMethod?: string;
  items: OrderItem[];
  createdAt: string;
}

interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  price: number;
  quantity: number;
  weight?: number;
  subtotal: number;
}

// 报表相关
interface SalesReport {
  date: string;
  orderCount: number;
  totalAmount: number;
  memberAmount: number;
  discountAmount: number;
}
```

### 4.2 API 接口列表

| 方法 | 路径 | 说明 | 请求参数 | 响应 |
|------|------|------|----------|------|
| POST | /api/auth/login | 用户登录 | {username, password, role} | {token, user} |
| GET | /api/auth/profile | 获取当前用户信息 | - | User |
| GET | /api/products | 获取商品列表 | page, pageSize, keyword, categoryId | {list, total} |
| POST | /api/products | 创建商品 | Product | Product |
| PUT | /api/products/:id | 更新商品 | Product | Product |
| DELETE | /api/products/:id | 删除商品 | - | {success} |
| GET | /api/products/barcode/:barcode | 根据条码查询商品 | barcode | Product |
| GET | /api/categories | 获取分类列表 | - | Category[] |
| POST | /api/categories | 创建分类 | Category | Category |
| GET | /api/purchase | 获取采购单列表 | page, pageSize, status | {list, total} |
| POST | /api/purchase | 创建采购单 | PurchaseOrder | PurchaseOrder |
| PUT | /api/purchase/:id/approve | 审核采购单 | {status} | PurchaseOrder |
| POST | /api/purchase/:id/receive | 采购入库 | {items: [{id, quantity, productionDate, expiryDate}]} | {success} |
| GET | /api/inventory | 获取库存列表 | page, pageSize, keyword, categoryId | {list, total} |
| GET | /api/inventory/expiring | 获取临期商品 | days | Inventory[] |
| POST | /api/inventory/check | 创建盘点单 | {productIds: []} | CheckOrder |
| POST | /api/inventory/check/:id | 录入盘点数据 | {items: [{productId, actualQty}]} | CheckOrder |
| GET | /api/members | 获取会员列表 | page, pageSize, keyword | {list, total} |
| POST | /api/members | 创建会员 | Member | Member |
| GET | /api/members/phone/:phone | 根据手机号查会员 | phone | Member |
| GET | /api/members/:id/coupons | 获取会员优惠券 | - | Coupon[] |
| GET | /api/coupons | 获取优惠券列表 | - | Coupon[] |
| POST | /api/coupons | 创建优惠券 | Coupon | Coupon |
| POST | /api/coupons/:id/issue | 发放优惠券 | {memberIds: []} | {success} |
| GET | /api/orders | 获取订单列表 | page, pageSize, type, status, dateRange | {list, total} |
| POST | /api/orders | 创建订单（收银结算） | {items, memberId, couponId, payMethod, amount} | Order |
| PUT | /api/orders/:id/status | 更新订单状态 | {status} | Order |
| GET | /api/reports/sales | 销售报表 | dateRange, groupBy | SalesReport[] |
| GET | /api/reports/inventory | 库存台账 | dateRange, productId | InventoryLog[] |
| GET | /api/reports/export | 导出报表 | type, dateRange | 文件流 |
| GET | /api/users | 获取用户列表 | - | User[] |
| POST | /api/users | 创建用户 | {username, password, name, role} | User |
| PUT | /api/users/:id | 更新用户 | User | User |
| PUT | /api/users/:id/password | 重置密码 | {password} | {success} |

## 5. 服务器架构图

```mermaid
flowchart TD
    subgraph "客户端"
        Client["浏览器 / POS终端"]
    end

    subgraph "HTTP 服务器 (Express)"
        subgraph "中间件层"
            MW1["CORS 中间件"]
            MW2["JSON 解析中间件"]
            MW3["Token 认证中间件"]
            MW4["角色权限中间件"]
            MW5["请求日志中间件"]
        end

        subgraph "控制器层 (Controllers)"
            CTRL1["AuthController"]
            CTRL2["ProductController"]
            CTRL3["PurchaseController"]
            CTRL4["InventoryController"]
            CTRL5["MemberController"]
            CTRL6["CouponController"]
            CTRL7["OrderController"]
            CTRL8["ReportController"]
            CTRL9["UserController"]
        end

        subgraph "服务层 (Services)"
            SVC1["AuthService"]
            SVC2["ProductService"]
            SVC3["PurchaseService"]
            SVC4["InventoryService"]
            SVC5["MemberService"]
            SVC6["CouponService"]
            SVC7["OrderService"]
            SVC8["ReportService"]
            SVC9["UserService"]
        end

        subgraph "数据访问层 (Repositories)"
            REPO1["UserRepository"]
            REPO2["ProductRepository"]
            REPO3["PurchaseRepository"]
            REPO4["InventoryRepository"]
            REPO5["MemberRepository"]
            REPO6["CouponRepository"]
            REPO7["OrderRepository"]
            REPO8["ReportRepository"]
        end
    end

    subgraph "数据库 (SQLite)"
        DB["SQLite Database"]
    end

    Client --> MW1
    MW1 --> MW2
    MW2 --> MW3
    MW3 --> MW4
    MW4 --> MW5
    MW5 --> CTRL1
    MW5 --> CTRL2
    MW5 --> CTRL3
    MW5 --> CTRL4
    MW5 --> CTRL5
    MW5 --> CTRL6
    MW5 --> CTRL7
    MW5 --> CTRL8
    MW5 --> CTRL9

    CTRL1 --> SVC1
    CTRL2 --> SVC2
    CTRL3 --> SVC3
    CTRL4 --> SVC4
    CTRL5 --> SVC5
    CTRL6 --> SVC6
    CTRL7 --> SVC7
    CTRL8 --> SVC8
    CTRL9 --> SVC9

    SVC1 --> REPO1
    SVC2 --> REPO2
    SVC3 --> REPO3
    SVC4 --> REPO4
    SVC5 --> REPO5
    SVC6 --> REPO6
    SVC7 --> REPO7
    SVC8 --> REPO8
    SVC9 --> REPO1

    REPO1 --> DB
    REPO2 --> DB
    REPO3 --> DB
    REPO4 --> DB
    REPO5 --> DB
    REPO6 --> DB
    REPO7 --> DB
    REPO8 --> DB
```

## 6. 数据模型

### 6.1 实体关系图 (ER Diagram)

```mermaid
erDiagram
    USER ||--o{ PURCHASE_ORDER : "创建"
    USER ||--o{ INVENTORY_LOG : "操作"
    USER ||--o{ ORDER : "收银"
    CATEGORY ||--o{ PRODUCT : "包含"
    PRODUCT ||--o{ INVENTORY : "库存"
    PRODUCT ||--o{ PURCHASE_ITEM : "采购"
    PRODUCT ||--o{ ORDER_ITEM : "销售"
    SUPPLIER ||--o{ PURCHASE_ORDER : "供货"
    PURCHASE_ORDER ||--o{ PURCHASE_ITEM : "包含"
    INVENTORY ||--o{ INVENTORY_LOG : "关联"
    MEMBER ||--o{ ORDER : "消费"
    MEMBER ||--o{ MEMBER_COUPON : "持有"
    COUPON ||--o{ MEMBER_COUPON : "关联"
    COUPON ||--o{ ORDER : "使用"
    ORDER ||--o{ ORDER_ITEM : "包含"
    CHECK_ORDER ||--o{ CHECK_ITEM : "包含"
    PRODUCT ||--o{ CHECK_ITEM : "盘点"

    USER {
        int id PK
        string username
        string password_hash
        string name
        string role
        string status
        datetime created_at
    }

    CATEGORY {
        int id PK
        string name
        int sort
        datetime created_at
    }

    PRODUCT {
        int id PK
        string barcode
        string name
        int category_id FK
        decimal price
        decimal cost
        string unit
        boolean is_weighed
        int shelf_life
        datetime created_at
    }

    SUPPLIER {
        int id PK
        string name
        string contact
        string phone
        string address
        datetime created_at
    }

    PURCHASE_ORDER {
        int id PK
        string order_no
        int supplier_id FK
        int operator_id FK
        string status
        datetime created_at
    }

    PURCHASE_ITEM {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        decimal price
        int received_qty
        datetime created_at
    }

    INVENTORY {
        int id PK
        int product_id FK
        decimal quantity
        string batch_no
        date production_date
        date expiry_date
        datetime created_at
    }

    INVENTORY_LOG {
        int id PK
        string type
        int product_id FK
        decimal quantity
        int operator_id FK
        string remark
        datetime created_at
    }

    MEMBER {
        int id PK
        string member_no
        string name
        string phone
        int level
        int points
        decimal total_consumption
        datetime created_at
    }

    COUPON {
        int id PK
        string code
        string name
        string type
        decimal value
        decimal min_amount
        date start_time
        date end_time
        int total_count
        int used_count
        datetime created_at
    }

    MEMBER_COUPON {
        int id PK
        int member_id FK
        int coupon_id FK
        string status
        datetime used_at
        datetime created_at
    }

    ORDER {
        int id PK
        string order_no
        string type
        string status
        int member_id FK
        int coupon_id FK
        int cashier_id FK
        decimal total_amount
        decimal discount_amount
        decimal pay_amount
        string pay_method
        datetime created_at
    }

    ORDER_ITEM {
        int id PK
        int order_id FK
        int product_id FK
        string product_name
        decimal price
        decimal quantity
        decimal weight
        decimal subtotal
        datetime created_at
    }

    CHECK_ORDER {
        int id PK
        string check_no
        int operator_id FK
        string status
        datetime created_at
    }

    CHECK_ITEM {
        int id PK
        int check_id FK
        int product_id FK
        decimal system_qty
        decimal actual_qty
        decimal diff_qty
        datetime created_at
    }
```

### 6.2 数据定义语言 (DDL)

```sql
-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(50) NOT NULL,
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 商品分类表
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(50) NOT NULL,
    sort INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 商品表
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode VARCHAR(50) UNIQUE,
    name VARCHAR(100) NOT NULL,
    category_id INTEGER,
    price DECIMAL(10,2) NOT NULL,
    cost DECIMAL(10,2) NOT NULL,
    unit VARCHAR(20) DEFAULT '个',
    is_weighed BOOLEAN DEFAULT 0,
    shelf_life INTEGER DEFAULT 30,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- 供应商表
CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    contact VARCHAR(50),
    phone VARCHAR(20),
    address VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 采购单表
CREATE TABLE IF NOT EXISTS purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no VARCHAR(50) UNIQUE NOT NULL,
    supplier_id INTEGER,
    operator_id INTEGER,
    status VARCHAR(20) DEFAULT 'draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (operator_id) REFERENCES users(id)
);

-- 采购明细表
CREATE TABLE IF NOT EXISTS purchase_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    received_qty INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES purchase_orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 库存表
CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    batch_no VARCHAR(50),
    production_date DATE,
    expiry_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 库存流水表
CREATE TABLE IF NOT EXISTS inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type VARCHAR(20) NOT NULL,
    product_id INTEGER NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    operator_id INTEGER,
    remark VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (operator_id) REFERENCES users(id)
);

-- 会员表
CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_no VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(50),
    phone VARCHAR(20) UNIQUE,
    level INTEGER DEFAULT 1,
    points INTEGER DEFAULT 0,
    total_consumption DECIMAL(10,2) DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 优惠券表
CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL,
    value DECIMAL(10,2) NOT NULL,
    min_amount DECIMAL(10,2) DEFAULT 0,
    start_time DATE,
    end_time DATE,
    total_count INTEGER DEFAULT 0,
    used_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 会员优惠券关联表
CREATE TABLE IF NOT EXISTS member_coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    coupon_id INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'unused',
    used_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (member_id) REFERENCES members(id),
    FOREIGN KEY (coupon_id) REFERENCES coupons(id)
);

-- 订单表
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no VARCHAR(50) UNIQUE NOT NULL,
    type VARCHAR(20) DEFAULT 'offline',
    status VARCHAR(20) DEFAULT 'pending',
    member_id INTEGER,
    coupon_id INTEGER,
    cashier_id INTEGER,
    total_amount DECIMAL(10,2) NOT NULL,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    pay_amount DECIMAL(10,2) NOT NULL,
    pay_method VARCHAR(20),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (member_id) REFERENCES members(id),
    FOREIGN KEY (coupon_id) REFERENCES coupons(id),
    FOREIGN KEY (cashier_id) REFERENCES users(id)
);

-- 订单明细表
CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    weight DECIMAL(10,2),
    subtotal DECIMAL(10,2) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 盘点单表
CREATE TABLE IF NOT EXISTS check_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_no VARCHAR(50) UNIQUE NOT NULL,
    operator_id INTEGER,
    status VARCHAR(20) DEFAULT 'draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (operator_id) REFERENCES users(id)
);

-- 盘点明细表
CREATE TABLE IF NOT EXISTS check_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    system_qty DECIMAL(10,2) NOT NULL,
    actual_qty DECIMAL(10,2) DEFAULT 0,
    diff_qty DECIMAL(10,2) DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (check_id) REFERENCES check_orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_expiry ON inventory(expiry_date);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_member ON orders(member_id);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_created ON inventory_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone);
```

### 6.3 初始化数据 (Mock Data)

```sql
-- 初始化用户
INSERT INTO users (username, password_hash, name, role, status) VALUES 
('admin', '123456', '系统管理员', 'admin', 'active'),
('cashier', '123456', '收银员小张', 'cashier', 'active'),
('warehouse', '123456', '仓管员小李', 'warehouse', 'active');

-- 初始化商品分类
INSERT INTO categories (name, sort) VALUES 
('蔬菜类', 1),
('水果类', 2),
('肉类', 3),
('水产类', 4),
('蛋奶类', 5),
('熟食类', 6),
('粮油类', 7),
('饮料类', 8);

-- 初始化商品
INSERT INTO products (barcode, name, category_id, price, cost, unit, is_weighed, shelf_life) VALUES 
('6901001', '西红柿', 1, 5.99, 3.50, '斤', 1, 7),
('6901002', '黄瓜', 1, 4.50, 2.80, '斤', 1, 7),
('6901003', '土豆', 1, 3.20, 1.80, '斤', 1, 30),
('6901004', '胡萝卜', 1, 4.80, 2.50, '斤', 1, 15),
('6901005', '白菜', 1, 2.99, 1.20, '斤', 1, 10),
('6902001', '苹果', 2, 8.99, 5.00, '斤', 1, 20),
('6902002', '香蕉', 2, 6.50, 3.50, '斤', 1, 10),
('6902003', '西瓜', 2, 3.99, 2.00, '斤', 1, 15),
('6902004', '葡萄', 2, 12.80, 8.00, '斤', 1, 7),
('6903001', '猪肉', 3, 25.80, 18.00, '斤', 1, 3),
('6903002', '牛肉', 3, 45.00, 35.00, '斤', 1, 3),
('6903003', '鸡肉', 3, 15.90, 10.00, '斤', 1, 2),
('6904001', '鲫鱼', 4, 12.80, 8.00, '斤', 1, 2),
('6904002', '虾', 4, 35.00, 25.00, '斤', 1, 2),
('6905001', '鸡蛋', 5, 6.50, 4.50, '斤', 1, 30),
('6905002', '牛奶', 5, 3.50, 2.50, '盒', 0, 15),
('6906001', '烧鸡', 6, 38.00, 25.00, '只', 0, 3),
('6907001', '大米', 7, 2.80, 2.00, '斤', 1, 180),
('6907002', '食用油', 7, 69.90, 55.00, '桶', 0, 365),
('6908001', '可乐', 8, 3.50, 2.50, '瓶', 0, 180);

-- 初始化供应商
INSERT INTO suppliers (name, contact, phone, address) VALUES 
('新鲜蔬菜批发', '王老板', '13800138001', '蔬菜批发市场A区'),
('果品供应公司', '李经理', '13800138002', '水果批发市场B区'),
('肉联厂直销', '张总', '13800138003', '肉类加工区C栋'),
('水产养殖基地', '陈老板', '13800138004', '水产养殖区D区');

-- 初始化库存
INSERT INTO inventory (product_id, quantity, batch_no, production_date, expiry_date) VALUES 
(1, 100, 'B20260525001', '2026-05-25', '2026-06-01'),
(2, 80, 'B20260525002', '2026-05-25', '2026-06-01'),
(3, 200, 'B20260520001', '2026-05-20', '2026-06-19'),
(6, 150, 'B20260523001', '2026-05-23', '2026-06-12'),
(7, 100, 'B20260528001', '2026-05-28', '2026-06-06'),
(10, 50, 'B20260529001', '2026-05-29', '2026-06-01'),
(15, 200, 'B20260520002', '2026-05-20', '2026-06-19'),
(16, 100, 'B20260525003', '2026-05-25', '2026-06-09'),
(18, 500, 'B20260510001', '2026-05-10', '2026-11-06'),
(19, 50, 'B20260501001', '2026-05-01', '2027-05-01');

-- 初始化会员
INSERT INTO members (member_no, name, phone, level, points, total_consumption) VALUES 
('M001', '张阿姨', '13900139001', 2, 500, 2580.00),
('M002', '李叔叔', '13900139002', 1, 200, 1200.00),
('M003', '王女士', '13900139003', 3, 1500, 8500.00),
('M004', '赵先生', '13900139004', 1, 80, 450.00);

-- 初始化优惠券
INSERT INTO coupons (code, name, type, value, min_amount, start_time, end_time, total_count, used_count) VALUES 
('NEW10', '新人专享10元券', 'fixed', 10.00, 50.00, '2026-05-01', '2026-06-30', 100, 25),
('VIP10', '会员9折券', 'discount', 0.90, 0.00, '2026-05-01', '2026-12-31', 500, 120),
('SALE20', '满100减20', 'fixed', 20.00, 100.00, '2026-05-25', '2026-06-05', 200, 80);

-- 初始化会员优惠券
INSERT INTO member_coupons (member_id, coupon_id, status, created_at) VALUES 
(1, 2, 'unused', '2026-05-20 10:00:00'),
(1, 3, 'unused', '2026-05-25 09:00:00'),
(2, 1, 'unused', '2026-05-26 14:00:00'),
(3, 2, 'unused', '2026-05-27 11:00:00'),
(3, 3, 'used', '2026-05-28 16:00:00');

-- 初始化订单数据
INSERT INTO orders (order_no, type, status, member_id, coupon_id, cashier_id, total_amount, discount_amount, pay_amount, pay_method, created_at) VALUES 
('O20260528001', 'offline', 'completed', 1, 2, 2, 158.50, 15.85, 142.65, 'wechat', '2026-05-28 09:15:30'),
('O20260528002', 'offline', 'completed', NULL, NULL, 2, 68.00, 0.00, 68.00, 'cash', '2026-05-28 09:25:10'),
('O20260528003', 'online', 'completed', 3, 3, 2, 256.80, 20.00, 236.80, 'alipay', '2026-05-28 10:05:45'),
('O20260528004', 'offline', 'completed', 2, NULL, 2, 89.50, 0.00, 89.50, 'member', '2026-05-28 11:30:20'),
('O20260529001', 'offline', 'completed', NULL, NULL, 2, 45.00, 0.00, 45.00, 'cash', '2026-05-29 08:45:00'),
('O20260529002', 'online', 'pending', NULL, NULL, NULL, 128.00, 0.00, 128.00, NULL, '2026-05-30 09:00:00');

-- 初始化订单明细
INSERT INTO order_items (order_id, product_id, product_name, price, quantity, weight, subtotal, created_at) VALUES 
(1, 1, '西红柿', 5.99, 2.5, 2.5, 14.98, '2026-05-28 09:15:30'),
(1, 6, '苹果', 8.99, 3.0, 3.0, 26.97, '2026-05-28 09:15:30'),
(1, 10, '猪肉', 25.80, 1.5, 1.5, 38.70, '2026-05-28 09:15:30'),
(1, 15, '鸡蛋', 6.50, 5.0, 5.0, 32.50, '2026-05-28 09:15:30'),
(1, 16, '牛奶', 3.50, 4.0, NULL, 14.00, '2026-05-28 09:15:30'),
(1, 18, '大米', 2.80, 10.0, 10.0, 28.00, '2026-05-28 09:15:30'),
(2, 2, '黄瓜', 4.50, 2.0, 2.0, 9.00, '2026-05-28 09:25:10'),
(2, 7, '香蕉', 6.50, 3.0, 3.0, 19.50, '2026-05-28 09:25:10'),
(2, 20, '可乐', 3.50, 10.0, NULL, 35.00, '2026-05-28 09:25:10'),
(3, 3, '土豆', 3.20, 5.0, 5.0, 16.00, '2026-05-28 10:05:45'),
(3, 11, '牛肉', 45.00, 2.0, 2.0, 90.00, '2026-05-28 10:05:45'),
(3, 14, '虾', 35.00, 1.5, 1.5, 52.50, '2026-05-28 10:05:45'),
(3, 17, '烧鸡', 38.00, 1.0, NULL, 38.00, '2026-05-28 10:05:45'),
(3, 19, '食用油', 69.90, 1.0, NULL, 69.90, '2026-05-28 10:05:45');
```
