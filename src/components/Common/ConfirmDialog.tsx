import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';
import { cn } from '@/lib/utils';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmLoading?: boolean;
  type?: 'warning' | 'danger' | 'info';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText = '确认',
  cancelText = '取消',
  confirmLoading = false,
  type = 'warning',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const iconConfig = {
    warning: {
      icon: AlertTriangle,
      bgColor: 'bg-amber-100',
      iconColor: 'text-amber-600',
      btnColor: 'bg-amber-500 hover:bg-amber-600',
    },
    danger: {
      icon: AlertTriangle,
      bgColor: 'bg-red-100',
      iconColor: 'text-red-600',
      btnColor: 'bg-red-500 hover:bg-red-600',
    },
    info: {
      icon: AlertTriangle,
      bgColor: 'bg-blue-100',
      iconColor: 'text-blue-600',
      btnColor: 'bg-blue-500 hover:bg-blue-600',
    },
  };

  const config = iconConfig[type];
  const Icon = config.icon;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      width={440}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={confirmLoading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmLoading}
            className={cn(
              'px-4 py-2 text-sm font-medium text-white rounded-lg',
              'disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
              'flex items-center gap-2',
              config.btnColor
            )}
          >
            {confirmLoading && (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            {confirmText}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <div className={cn('flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center', config.bgColor)}>
          <Icon className={cn('w-6 h-6', config.iconColor)} />
        </div>
        <div className="flex-1">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">{title}</h4>
          <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
        </div>
      </div>
    </Modal>
  );
}
