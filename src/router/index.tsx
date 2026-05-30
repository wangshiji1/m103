import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Layout from '@/components/Layout/Layout';
import Loading from '@/components/Common/Loading';
import { useUserStore } from '@/store/userStore';
import { canAccess } from '@/utils/permission';

const Login = lazy(() => import('@/pages/Login'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Cashier = lazy(() => import('@/pages/Cashier'));
const ProductList = lazy(() => import('@/pages/products/ProductList'));
const CategoryList = lazy(() => import('@/pages/products/CategoryList'));
const PurchaseList = lazy(() => import('@/pages/purchase/PurchaseList'));
const StockInList = lazy(() => import('@/pages/purchase/StockInList'));
const InventoryList = lazy(() => import('@/pages/inventory/InventoryList'));
const InventoryCheck = lazy(() => import('@/pages/inventory/InventoryCheck'));
const ExpiringList = lazy(() => import('@/pages/inventory/ExpiringList'));
const MemberList = lazy(() => import('@/pages/members/MemberList'));
const CouponList = lazy(() => import('@/pages/marketing/CouponList'));
const PromotionList = lazy(() => import('@/pages/marketing/PromotionList'));
const ProductAnalysis = lazy(() => import('@/pages/reports/ProductAnalysis'));
const MemberLevelConfig = lazy(() => import('@/pages/settings/MemberLevelConfig'));
const OrderList = lazy(() => import('@/pages/orders/OrderList'));
const OnlineOrderList = lazy(() => import('@/pages/orders/OnlineOrderList'));
const SalesReport = lazy(() => import('@/pages/reports/SalesReport'));
const InventoryReport = lazy(() => import('@/pages/reports/InventoryReport'));
const FinanceReport = lazy(() => import('@/pages/reports/FinanceReport'));
const UserManagement = lazy(() => import('@/pages/settings/UserManagement'));

const routePermissions: Record<string, string[]> = {
  '/': ['admin', 'cashier', 'warehouse'],
  '/cashier': ['admin', 'cashier'],
  '/products': ['admin'],
  '/products/categories': ['admin'],
  '/purchase': ['admin', 'warehouse'],
  '/purchase/stock-in': ['admin', 'warehouse'],
  '/inventory': ['admin', 'warehouse'],
  '/inventory/check': ['admin', 'warehouse'],
  '/inventory/expiring': ['admin', 'warehouse'],
  '/members': ['admin', 'cashier'],
  '/marketing/coupons': ['admin'],
  '/marketing/promotions': ['admin'],
  '/orders': ['admin', 'cashier', 'warehouse'],
  '/orders/online': ['admin', 'cashier'],
  '/reports/sales': ['admin'],
  '/reports/inventory': ['admin'],
  '/reports/finance': ['admin'],
  '/reports/products': ['admin'],
  '/settings/users': ['admin'],
  '/settings/levels': ['admin'],
};

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <h1 className="text-6xl font-bold text-gray-200 mb-4">404</h1>
      <p className="text-lg text-gray-500 mb-6">页面不存在</p>
      <button
        type="button"
        onClick={() => window.history.back()}
        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
      >
        返回上一页
      </button>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <h1 className="text-6xl font-bold text-gray-200 mb-4">403</h1>
      <p className="text-lg text-gray-500 mb-6">权限不足，无法访问该页面</p>
      <button
        type="button"
        onClick={() => window.location.href = '/'}
        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
      >
        返回首页
      </button>
    </div>
  );
}

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  roles?: string[];
}

function ProtectedRoute({ children, requireAuth = true, roles }: ProtectedRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, loading } = useUserStore();

  useEffect(() => {
    if (!loading && requireAuth && !isAuthenticated) {
      navigate('/login', { replace: true, state: { from: location } });
    }
  }, [isAuthenticated, loading, requireAuth, navigate, location]);

  if (loading) {
    return <Loading fullscreen />;
  }

  if (requireAuth && !isAuthenticated) {
    return null;
  }

  if (roles && user && !roles.includes(user.role)) {
    return <Forbidden />;
  }

  if (roles && !user) {
    return <Forbidden />;
  }

  return <>{children}</>;
}

function RouteGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { isAuthenticated, user } = useUserStore();

  if (isAuthenticated && location.pathname === '/login') {
    return <Navigate to="/" replace />;
  }

  if (isAuthenticated && user) {
    const hasAccess = canAccess(location.pathname);
    if (!hasAccess && location.pathname !== '/') {
      return <Forbidden />;
    }
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Suspense fallback={<Loading fullscreen />}>
      <Routes>
        <Route
          path="/login"
          element={
            <RouteGuard>
              <Login />
            </RouteGuard>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <RouteGuard>
                <Layout />
              </RouteGuard>
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route
            path="cashier"
            element={
              <ProtectedRoute roles={['admin', 'cashier']}>
                <Cashier />
              </ProtectedRoute>
            }
          />
          <Route
            path="products"
            element={
              <ProtectedRoute roles={['admin']}>
                <ProductList />
              </ProtectedRoute>
            }
          />
          <Route
            path="products/categories"
            element={
              <ProtectedRoute roles={['admin']}>
                <CategoryList />
              </ProtectedRoute>
            }
          />
          <Route
            path="purchase"
            element={
              <ProtectedRoute roles={['admin', 'warehouse']}>
                <PurchaseList />
              </ProtectedRoute>
            }
          />
          <Route
            path="purchase/stock-in"
            element={
              <ProtectedRoute roles={['admin', 'warehouse']}>
                <StockInList />
              </ProtectedRoute>
            }
          />
          <Route
            path="inventory"
            element={
              <ProtectedRoute roles={['admin', 'warehouse']}>
                <InventoryList />
              </ProtectedRoute>
            }
          />
          <Route
            path="inventory/check"
            element={
              <ProtectedRoute roles={['admin', 'warehouse']}>
                <InventoryCheck />
              </ProtectedRoute>
            }
          />
          <Route
            path="inventory/expiring"
            element={
              <ProtectedRoute roles={['admin', 'warehouse']}>
                <ExpiringList />
              </ProtectedRoute>
            }
          />
          <Route
            path="members"
            element={
              <ProtectedRoute roles={['admin', 'cashier']}>
                <MemberList />
              </ProtectedRoute>
            }
          />
          <Route
            path="marketing/coupons"
            element={
              <ProtectedRoute roles={['admin']}>
                <CouponList />
              </ProtectedRoute>
            }
          />
          <Route
            path="marketing/promotions"
            element={
              <ProtectedRoute roles={['admin']}>
                <PromotionList />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports/products"
            element={
              <ProtectedRoute roles={['admin']}>
                <ProductAnalysis />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings/levels"
            element={
              <ProtectedRoute roles={['admin']}>
                <MemberLevelConfig />
              </ProtectedRoute>
            }
          />
          <Route
            path="orders"
            element={
              <ProtectedRoute roles={['admin', 'cashier', 'warehouse']}>
                <OrderList />
              </ProtectedRoute>
            }
          />
          <Route
            path="orders/online"
            element={
              <ProtectedRoute roles={['admin', 'cashier']}>
                <OnlineOrderList />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports/sales"
            element={
              <ProtectedRoute roles={['admin']}>
                <SalesReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports/inventory"
            element={
              <ProtectedRoute roles={['admin']}>
                <InventoryReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports/finance"
            element={
              <ProtectedRoute roles={['admin']}>
                <FinanceReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings/users"
            element={
              <ProtectedRoute roles={['admin']}>
                <UserManagement />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="/403" element={<Forbidden />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default function AppRouter() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}

export { routePermissions };
