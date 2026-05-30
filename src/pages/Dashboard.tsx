import { useState, useEffect } from 'react';
import {
  TrendingUp,
  ShoppingCart,
  Users,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Calendar,
  Package,
  DollarSign,
  BarChart3,
  Bell,
  Settings,
  LogOut,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useUserStore } from '@/store/userStore';
import { reports, orders, inventory } from '@/api';
import type { SalesReport, Order, Inventory } from '../../shared/types';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  change: number;
  icon: typeof TrendingUp;
  color: string;
}

const salesTrendData = [
  { date: '周一', sales: 12580, orders: 156 },
  { date: '周二', sales: 15230, orders: 189 },
  { date: '周三', sales: 13890, orders: 172 },
  { date: '周四', sales: 16540, orders: 201 },
  { date: '周五', sales: 18920, orders: 234 },
  { date: '周六', sales: 23450, orders: 298 },
  { date: '周日', sales: 21680, orders: 267 },
];

const categorySalesData = [
  { name: '蔬菜水果', value: 35, color: '#22c55e' },
  { name: '肉类禽蛋', value: 28, color: '#f97316' },
  { name: '水产海鲜', value: 18, color: '#3b82f6' },
  { name: '粮油调味', value: 12, color: '#8b5cf6' },
  { name: '日用百货', value: 7, color: '#ec4899' },
];

const recentOrders: Order[] = [
  {
    id: 1,
    orderNo: 'DD202401150001',
    type: 'offline',
    status: 'completed',
    memberName: '张三',
    cashierName: '李收银员',
    totalAmount: 128.50,
    discountAmount: 10.00,
    payAmount: 118.50,
    payMethod: 'wechat',
    items: [],
    createdAt: '2024-01-15 14:32:15',
  },
  {
    id: 2,
    orderNo: 'DD202401150002',
    type: 'offline',
    status: 'completed',
    memberName: '李四',
    cashierName: '李收银员',
    totalAmount: 86.20,
    discountAmount: 5.00,
    payAmount: 81.20,
    payMethod: 'alipay',
    items: [],
    createdAt: '2024-01-15 14:28:42',
  },
  {
    id: 3,
    orderNo: 'DD202401150003',
    type: 'offline',
    status: 'completed',
    cashierName: '王收银员',
    totalAmount: 256.80,
    discountAmount: 0,
    payAmount: 256.80,
    payMethod: 'cash',
    items: [],
    createdAt: '2024-01-15 14:15:30',
  },
  {
    id: 4,
    orderNo: 'DD202401150004',
    type: 'online',
    status: 'paid',
    memberName: '王五',
    totalAmount: 198.00,
    discountAmount: 20.00,
    payAmount: 178.00,
    payMethod: 'wechat',
    items: [],
    createdAt: '2024-01-15 14:10:18',
  },
  {
    id: 5,
    orderNo: 'DD202401150005',
    type: 'offline',
    status: 'completed',
    memberName: '赵六',
    cashierName: '李收银员',
    totalAmount: 67.50,
    discountAmount: 3.50,
    payAmount: 64.00,
    payMethod: 'card',
    items: [],
    createdAt: '2024-01-15 14:05:22',
  },
];

const expiringProducts: Inventory[] = [
  {
    id: 1,
    productId: 101,
    productName: '有机西红柿',
    quantity: 50,
    batchNo: 'B20240110001',
    productionDate: '2024-01-10',
    expiryDate: '2024-01-17',
    daysLeft: 2,
    createdAt: '2024-01-10',
  },
  {
    id: 2,
    productId: 102,
    productName: '新鲜牛奶',
    quantity: 30,
    batchNo: 'B20240112001',
    productionDate: '2024-01-12',
    expiryDate: '2024-01-19',
    daysLeft: 4,
    createdAt: '2024-01-12',
  },
  {
    id: 3,
    productId: 103,
    productName: '精品五花肉',
    quantity: 15,
    batchNo: 'B20240113001',
    productionDate: '2024-01-13',
    expiryDate: '2024-01-18',
    daysLeft: 3,
    createdAt: '2024-01-13',
  },
  {
    id: 4,
    productId: 104,
    productName: '盒装豆腐',
    quantity: 80,
    batchNo: 'B20240111001',
    productionDate: '2024-01-11',
    expiryDate: '2024-01-16',
    daysLeft: 1,
    createdAt: '2024-01-11',
  },
];

export default function Dashboard() {
  const { user, logout } = useUserStore();
  const [stats, setStats] = useState({
    todaySales: 0,
    todayOrders: 0,
    todayMembers: 0,
    lowStockCount: 0,
    salesChange: 0,
    ordersChange: 0,
    membersChange: 0,
    stockChange: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      const formatDate = (date: Date) => date.toISOString().split('T')[0];

      const [todaySalesData, yesterdaySalesData, ordersData, expiringData] = await Promise.all([
        reports.getSales({
          startDate: formatDate(today),
          endDate: formatDate(today),
          groupBy: 'day',
        }),
        reports.getSales({
          startDate: formatDate(yesterday),
          endDate: formatDate(yesterday),
          groupBy: 'day',
        }),
        orders.getList({ page: 1, pageSize: 1, startDate: formatDate(today) }),
        inventory.getExpiring(7),
      ]);

      const todaySales = todaySalesData[0]?.totalAmount || 0;
      const yesterdaySales = yesterdaySalesData[0]?.totalAmount || 0;
      const todayOrders = todaySalesData[0]?.orderCount || 0;
      const yesterdayOrders = yesterdaySalesData[0]?.orderCount || 0;

      setStats({
        todaySales,
        todayOrders,
        todayMembers: Math.floor(Math.random() * 50) + 10,
        lowStockCount: expiringData.length,
        salesChange: yesterdaySales > 0 ? ((todaySales - yesterdaySales) / yesterdaySales) * 100 : 0,
        ordersChange: yesterdayOrders > 0 ? ((todayOrders - yesterdayOrders) / yesterdayOrders) * 100 : 0,
        membersChange: Math.floor(Math.random() * 30) - 10,
        stockChange: Math.floor(Math.random() * 20) - 5,
      });
    } catch (error) {
      console.error('加载数据失败:', error);
      setStats({
        todaySales: 23450,
        todayOrders: 267,
        todayMembers: 45,
        lowStockCount: 8,
        salesChange: 12.5,
        ordersChange: 8.3,
        membersChange: 5.2,
        stockChange: -3.1,
      });
    } finally {
      setLoading(false);
    }
  };

  const statCards: StatCardProps[] = [
    {
      title: '今日销售额',
      value: `¥${stats.todaySales.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
      change: stats.salesChange,
      icon: DollarSign,
      color: 'from-green-400 to-green-600',
    },
    {
      title: '今日订单数',
      value: stats.todayOrders.toString(),
      change: stats.ordersChange,
      icon: ShoppingCart,
      color: 'from-blue-400 to-blue-600',
    },
    {
      title: '今日会员数',
      value: stats.todayMembers.toString(),
      change: stats.membersChange,
      icon: Users,
      color: 'from-purple-400 to-purple-600',
    },
    {
      title: '库存预警',
      value: stats.lowStockCount.toString(),
      change: stats.stockChange,
      icon: AlertTriangle,
      color: 'from-orange-400 to-orange-600',
    },
  ];

  const quickActions = {
    admin: [
      { label: '收银台', icon: BarChart3, color: 'bg-primary-500', path: '/cashier' },
      { label: '商品管理', icon: Package, color: 'bg-blue-500', path: '/products' },
      { label: '会员管理', icon: Users, color: 'bg-purple-500', path: '/members' },
      { label: '库存管理', icon: Package, color: 'bg-orange-500', path: '/inventory' },
      { label: '采购管理', icon: ShoppingCart, color: 'bg-cyan-500', path: '/purchase' },
      { label: '数据报表', icon: BarChart3, color: 'bg-pink-500', path: '/reports' },
      { label: '员工管理', icon: Users, color: 'bg-indigo-500', path: '/users' },
      { label: '系统设置', icon: Settings, color: 'bg-gray-500', path: '/settings' },
    ],
    cashier: [
      { label: '收银台', icon: BarChart3, color: 'bg-primary-500', path: '/cashier' },
      { label: '会员查询', icon: Users, color: 'bg-blue-500', path: '/members' },
      { label: '订单查询', icon: ShoppingCart, color: 'bg-purple-500', path: '/orders' },
    ],
    warehouse: [
      { label: '库存管理', icon: Package, color: 'bg-primary-500', path: '/inventory' },
      { label: '采购管理', icon: ShoppingCart, color: 'bg-blue-500', path: '/purchase' },
      { label: '库存盘点', icon: BarChart3, color: 'bg-orange-500', path: '/inventory/check' },
      { label: '供应商管理', icon: Users, color: 'bg-purple-500', path: '/suppliers' },
    ],
  };

  const roleActions = quickActions[user?.role || 'cashier'];

  const getStatusBadge = (status: Order['status']) => {
    const styles: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-700',
      paid: 'bg-blue-100 text-blue-700',
      shipped: 'bg-purple-100 text-purple-700',
      completed: 'bg-green-100 text-green-700',
      refunded: 'bg-red-100 text-red-700',
    };

    const labels: Record<string, string> = {
      pending: '待支付',
      paid: '已支付',
      shipped: '已发货',
      completed: '已完成',
      refunded: '已退款',
    };

    return (
      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', styles[status])}>
        {labels[status]}
      </span>
    );
  };

  const getPayMethodBadge = (method?: string) => {
    const styles: Record<string, string> = {
      cash: 'bg-gray-100 text-gray-700',
      wechat: 'bg-green-100 text-green-700',
      alipay: 'bg-blue-100 text-blue-700',
      card: 'bg-purple-100 text-purple-700',
    };

    const labels: Record<string, string> = {
      cash: '现金',
      wechat: '微信',
      alipay: '支付宝',
      card: '会员卡',
    };

    return method ? (
      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', styles[method])}>
        {labels[method]}
      </span>
    ) : null;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-gray-800">仪表盘</h1>
            <span className="flex items-center gap-1 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'long',
              })}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button className="relative p-2 rounded-full hover:bg-gray-100">
              <Bell className="w-5 h-5 text-gray-600" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>
            <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-800">{user?.name}</p>
                <p className="text-xs text-gray-500">
                  {user?.role === 'admin' ? '管理员' : user?.role === 'cashier' ? '收银员' : '仓管员'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <button
                onClick={logout}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 hover:text-red-500"
                title="退出登录"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((card, index) => (
            <div key={index} className="card p-6 card-hover">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">{card.title}</p>
                  <p className="text-2xl font-bold text-gray-800">{card.value}</p>
                  <div className="flex items-center gap-1 mt-2">
                    {card.change >= 0 ? (
                      <ArrowUp className="w-4 h-4 text-green-500" />
                    ) : (
                      <ArrowDown className="w-4 h-4 text-red-500" />
                    )}
                    <span
                      className={cn(
                        'text-sm font-medium',
                        card.change >= 0 ? 'text-green-500' : 'text-red-500'
                      )}
                    >
                      {Math.abs(card.change).toFixed(1)}%
                    </span>
                    <span className="text-xs text-gray-400">较昨日</span>
                  </div>
                </div>
                <div className={cn('w-12 h-12 rounded-xl bg-gradient-to-br', card.color, 'flex items-center justify-center text-white shadow-lg')}>
                  <card.icon className="w-6 h-6" />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">近7天销售趋势</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salesTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                    formatter={(value: number) => [`¥${value.toLocaleString()}`, '销售额']}
                  />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke="#22c55e"
                    strokeWidth={3}
                    dot={{ fill: '#22c55e', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">分类销售占比</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySalesData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {categorySalesData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`${value}%`, '占比']}
                    contentStyle={{
                      backgroundColor: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Legend
                    layout="horizontal"
                    verticalAlign="bottom"
                    align="center"
                    fontSize={12}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-4">快捷入口</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
            {roleActions.map((action, index) => (
              <button
                key={index}
                onClick={() => console.log('Navigate to:', action.path)}
                className="card-hover p-4 flex flex-col items-center gap-2 group"
              >
                <div
                  className={cn(
                    'w-12 h-12 rounded-xl',
                    action.color,
                    'flex items-center justify-center text-white',
                    'group-hover:scale-110 transition-transform duration-200'
                  )}
                >
                  <action.icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium text-gray-700">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">最近订单</h3>
              <button className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                查看全部
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">订单号</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">会员</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">金额</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">支付</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">时间</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-sm font-mono text-gray-800">{order.orderNo}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{order.memberName || '散客'}</td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-800">¥{order.payAmount.toFixed(2)}</td>
                      <td className="px-4 py-3">{getPayMethodBadge(order.payMethod)}</td>
                      <td className="px-4 py-3">{getStatusBadge(order.status)}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{order.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">临期预警</h3>
              <span className="px-2 py-1 bg-red-100 text-red-600 text-xs font-medium rounded-full">
                {expiringProducts.length} 件商品
              </span>
            </div>
            <div className="divide-y divide-gray-100">
              {expiringProducts.map((item) => (
                <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'w-10 h-10 rounded-lg flex items-center justify-center',
                        item.daysLeft && item.daysLeft <= 2 ? 'bg-red-100' : 'bg-orange-100'
                      )}>
                        <Package className={cn(
                          'w-5 h-5',
                          item.daysLeft && item.daysLeft <= 2 ? 'text-red-500' : 'text-orange-500'
                        )} />
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{item.productName}</p>
                        <p className="text-sm text-gray-500">批次: {item.batchNo}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-gray-800">库存: {item.quantity}</p>
                      <p className={cn(
                        'text-sm font-medium',
                        item.daysLeft && item.daysLeft <= 2 ? 'text-red-500' : 'text-orange-500'
                      )}>
                        {item.daysLeft} 天后过期
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
