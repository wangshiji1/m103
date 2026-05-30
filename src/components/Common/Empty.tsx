import { Inbox, Search, FileX, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

type EmptyType = 'default' | 'search' | 'error' | 'no-data';

interface EmptyProps {
  icon?: React.ElementType;
  type?: EmptyType;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

const iconMap: Record<EmptyType, React.ElementType> = {
  default: Inbox,
  search: Search,
  error: FileX,
  'no-data': Package,
};

const titleMap: Record<EmptyType, string> = {
  default: '暂无数据',
  search: '未找到相关结果',
  error: '加载失败',
  'no-data': '暂无数据',
};

const descriptionMap: Record<EmptyType, string> = {
  default: '这里还没有内容，快来添加吧',
  search: '请尝试其他搜索关键词',
  error: '请检查网络连接后重试',
  'no-data': '当前没有可用的数据',
};

export default function Empty({
  icon,
  type = 'default',
  title,
  description,
  action,
  className,
}: EmptyProps) {
  const Icon = icon || iconMap[type];
  const displayTitle = title || titleMap[type];
  const displayDescription = description || descriptionMap[type];

  return (
    <div className={cn('flex flex-col items-center justify-center py-12 px-4', className)}>
      <div className="w-20 h-20 mb-4 rounded-full bg-gray-100 flex items-center justify-center">
        <Icon className="w-10 h-10 text-gray-400" />
      </div>
      <h3 className="text-lg font-medium text-gray-800 mb-1">{displayTitle}</h3>
      <p className="text-sm text-gray-500 mb-4 text-center max-w-md">{displayDescription}</p>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}
