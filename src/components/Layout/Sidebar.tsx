import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  Package,
  ShoppingCart,
  Warehouse,
  ClipboardCheck,
  AlertTriangle,
  Users,
  Ticket,
  FileText,
  BarChart3,
  Boxes,
  Settings,
  ChevronLeft,
  ChevronRight,
  Store,
  UserCog,
} from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { cn } from '@/lib/utils';

interface MenuItem {
  path: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
}

const menuItems: MenuItem[] = [
  { path: '/', label: '仪表盘', icon: LayoutDashboard, roles: ['admin', 'cashier', 'warehouse'] },
  { path: '/cashier', label: '收银台', icon: Calculator, roles: ['admin', 'cashier'] },
  { path: '/products', label: '商品管理', icon: Package, roles: ['admin'] },
  { path: '/purchase', label: '采购管理', icon: ShoppingCart, roles: ['admin', 'warehouse'] },
  { path: '/purchase/stock-in', label: '入库验收', icon: Warehouse, roles: ['admin', 'warehouse'] },
  { path: '/inventory', label: '库存查询', icon: Boxes, roles: ['admin', 'warehouse'] },
  { path: '/inventory/check', label: '库存盘点', icon: ClipboardCheck, roles: ['admin', 'warehouse'] },
  { path: '/inventory/expiring', label: '临期预警', icon: AlertTriangle, roles: ['admin', 'warehouse'] },
  { path: '/members', label: '会员管理', icon: Users, roles: ['admin', 'cashier'] },
  { path: '/marketing/coupons', label: '优惠券管理', icon: Ticket, roles: ['admin'] },
  { path: '/marketing/promotions', label: '营销活动', icon: Store, roles: ['admin'] },
  { path: '/orders', label: '订单管理', icon: FileText, roles: ['admin', 'cashier', 'warehouse'] },
  { path: '/reports/sales', label: '销售报表', icon: BarChart3, roles: ['admin'] },
  { path: '/reports/inventory', label: '库存报表', icon: Boxes, roles: ['admin'] },
  { path: '/reports/finance', label: '财务报表', icon: BarChart3, roles: ['admin'] },
  { path: '/reports/products', label: '商品分析', icon: BarChart3, roles: ['admin'] },
  { path: '/settings/users', label: '用户管理', icon: UserCog, roles: ['admin'] },
  { path: '/settings/levels', label: '等级配置', icon: Settings, roles: ['admin'] },
];

const roleLabels: Record<string, string> = {
  admin: '管理员',
  cashier: '收银员',
  warehouse: '仓库管理员',
};

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const user = useUserStore((state) => state.user);

  const filteredMenuItems = menuItems.filter((item) =>
    user ? item.roles.includes(user.role) : false
  );

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div
      className={cn(
        'flex flex-col h-screen bg-slate-900 text-white transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      <div className="flex items-center h-16 px-4 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Store className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-lg">生鲜门店</span>
              <span className="text-xs text-slate-400">管理系统</span>
            </div>
          )}
        </div>
      </div>

      {user && !collapsed && (
        <div className="px-4 py-3 border-b border-slate-700">
          <div className="text-sm text-slate-400">当前角色</div>
          <div className="font-medium text-green-400">
            {roleLabels[user.role] || user.role}
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto py-4">
        <div className="px-3 space-y-1">
          {filteredMenuItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group',
                  active
                    ? 'bg-green-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
              >
                <Icon className={cn('w-5 h-5 flex-shrink-0', active ? 'text-white' : 'text-slate-400 group-hover:text-white')} />
                {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
              </NavLink>
            );
          })}
        </div>
      </nav>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-center h-12 border-t border-slate-700 hover:bg-slate-800 transition-colors"
      >
        {collapsed ? (
          <ChevronRight className="w-5 h-5" />
        ) : (
          <ChevronLeft className="w-5 h-5" />
        )}
      </button>
    </div>
  );
}
