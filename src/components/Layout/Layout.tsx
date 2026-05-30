import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

const pageTitles: Record<string, string> = {
  '/': '仪表盘',
  '/cashier': '收银台',
  '/products': '商品管理',
  '/products/categories': '商品分类',
  '/purchase': '采购管理',
  '/purchase/stock-in': '入库验收',
  '/inventory': '库存查询',
  '/inventory/check': '库存盘点',
  '/inventory/expiring': '临期预警',
  '/members': '会员管理',
  '/marketing/coupons': '优惠券管理',
  '/orders': '订单管理',
  '/orders/online': '线上订单',
  '/reports/sales': '销售报表',
  '/reports/inventory': '库存报表',
  '/reports/finance': '财务报表',
  '/settings/users': '用户管理',
  '/settings': '系统设置',
};

export default function Layout() {
  const location = useLocation();

  const getPageTitle = (path: string): string => {
    if (pageTitles[path]) {
      return pageTitles[path];
    }
    for (const [key, value] of Object.entries(pageTitles)) {
      if (path.startsWith(key) && key !== '/') {
        return value;
      }
    }
    return '生鲜门店管理系统';
  };

  useEffect(() => {
    const title = getPageTitle(location.pathname);
    document.title = `${title} - 生鲜门店管理系统`;
  }, [location.pathname]);

  const title = getPageTitle(location.pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header title={title} notificationCount={0} />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
