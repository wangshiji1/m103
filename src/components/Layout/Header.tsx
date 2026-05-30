import { Bell, LogOut, User } from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { cn } from '@/lib/utils';

interface HeaderProps {
  title: string;
  notificationCount?: number;
}

const roleLabels: Record<string, string> = {
  admin: '管理员',
  cashier: '收银员',
  warehouse: '仓库管理员',
};

export default function Header({ title, notificationCount = 0 }: HeaderProps) {
  const user = useUserStore((state) => state.user);
  const logout = useUserStore((state) => state.logout);

  const handleLogout = () => {
    if (window.confirm('确定要退出登录吗？')) {
      logout();
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-semibold text-gray-800">{title}</h1>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Bell className="w-5 h-5" />
          {notificationCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-medium rounded-full flex items-center justify-center">
              {notificationCount > 99 ? '99+' : notificationCount}
            </span>
          )}
        </button>

        <div className="h-8 w-px bg-gray-200" />

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-green-500 rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-medium text-gray-800">
                {user?.name || user?.username || '用户'}
              </div>
              <div className="text-xs text-gray-500">
                {user?.role ? roleLabels[user.role] || user.role : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex items-center gap-2 px-3 py-2 text-sm',
              'text-gray-600 hover:text-red-600 hover:bg-red-50',
              'rounded-lg transition-colors'
            )}
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">退出</span>
          </button>
        </div>
      </div>
    </header>
  );
}
