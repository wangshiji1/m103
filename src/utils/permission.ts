import { useUserStore } from '@/store/userStore';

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
  '/orders': ['admin', 'cashier', 'warehouse'],
  '/orders/online': ['admin', 'cashier'],
  '/reports/sales': ['admin'],
  '/reports/inventory': ['admin'],
  '/reports/finance': ['admin'],
  '/settings/users': ['admin'],
};

export function hasRole(role: string): boolean {
  const user = useUserStore.getState().user;
  if (!user) return false;
  return user.role === role;
}

export function hasAnyRole(roles: string[]): boolean {
  const user = useUserStore.getState().user;
  if (!user) return false;
  return roles.includes(user.role);
}

export function canAccess(route: string): boolean {
  const user = useUserStore.getState().user;
  if (!user) return false;
  
  const permissions = routePermissions[route];
  if (!permissions) return true;
  
  return permissions.includes(user.role);
}

export function getRoutePermissions(): Record<string, string[]> {
  return routePermissions;
}
