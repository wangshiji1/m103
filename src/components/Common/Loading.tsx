import { cn } from '@/lib/utils';

interface LoadingProps {
  fullscreen?: boolean;
  text?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 'w-6 h-6 border-2',
  md: 'w-10 h-10 border-3',
  lg: 'w-14 h-10 border-4',
};

const textSizeMap = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

export default function Loading({
  fullscreen = false,
  text = '加载中...',
  size = 'md',
  className,
}: LoadingProps) {
  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
        <div
          className={cn(
            'border-green-500 border-t-transparent rounded-full animate-spin',
            sizeMap[size]
          )}
        />
        {text && <p className={cn('mt-3 text-gray-500', textSizeMap[size])}>{text}</p>}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col items-center justify-center py-8', className)}>
      <div
        className={cn(
          'border-green-500 border-t-transparent rounded-full animate-spin',
          sizeMap[size]
        )}
      />
      {text && <p className={cn('mt-2 text-gray-500', textSizeMap[size])}>{text}</p>}
    </div>
  );
}

export function Spinner({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <div
      className={cn(
        'border-green-500 border-t-transparent rounded-full animate-spin',
        sizeMap[size],
        className
      )}
    />
  );
}
