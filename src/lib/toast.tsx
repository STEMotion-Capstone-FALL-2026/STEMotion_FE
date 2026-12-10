import React from 'react';
import { toast } from 'sonner';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { formatErrorForUser } from './errorMessages';

export type AppToastType = 'error' | 'warn' | 'success' | 'info';

export interface AppToastAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface AppToastOptions {
  /** Optional custom title shown above the message. */
  title?: string;
  /** Override auto-dismiss duration (ms). */
  duration?: number;
  /** Explicit deduplication ID (defaults to type + message). */
  id?: string | number;
  /** Show a spinning loader icon instead of the static severity icon. */
  loading?: boolean;
  /** Optional action button rendered inside the toast card (e.g. Retry / Reload). */
  action?: AppToastAction;
}

const TOAST_META: Record<
  AppToastType,
  {
    label: string;
    duration: number;
    accentBar: string;
    border: string;
    iconWrap: string;
    titleColor: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  error: {
    label: 'Thông báo lỗi',
    duration: 6500,
    accentBar: 'bg-rose-600',
    border: 'border-rose-200/90',
    iconWrap: 'bg-rose-50 text-rose-600 border-rose-200/80',
    titleColor: 'text-rose-700',
    Icon: AlertCircle,
  },
  warn: {
    label: 'Lưu ý',
    duration: 5500,
    accentBar: 'bg-amber-500',
    border: 'border-amber-200/90',
    iconWrap: 'bg-amber-50 text-amber-600 border-amber-200/80',
    titleColor: 'text-amber-700',
    Icon: AlertTriangle,
  },
  success: {
    label: 'Hoàn tất',
    duration: 3400,
    accentBar: 'bg-emerald-600',
    border: 'border-emerald-200/90',
    iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
    titleColor: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  info: {
    label: 'Thông tin',
    duration: 4000,
    accentBar: 'bg-blue-600',
    border: 'border-blue-200/90',
    iconWrap: 'bg-blue-50 text-blue-600 border-blue-200/80',
    titleColor: 'text-blue-700',
    Icon: Info,
  },
};

interface StemToastCardProps {
  toastId: string | number;
  type: AppToastType;
  title?: string;
  message: string;
  loading?: boolean;
  action?: AppToastAction;
}

const StemToastCard: React.FC<StemToastCardProps> = ({
  toastId,
  type,
  title,
  message,
  loading = false,
  action,
}) => {
  const meta = TOAST_META[type];
  const Icon = meta.Icon;
  const isAlert = type === 'error' || type === 'warn';

  return (
    <div
      role={isAlert ? 'alert' : 'status'}
      aria-atomic="true"
      data-stem-toast={type}
      className={`relative w-[min(24.5rem,calc(100vw-2rem))] overflow-hidden rounded-xl bg-white border ${meta.border} shadow-[0_12px_30px_-8px_rgba(15,23,42,0.18)] flex items-stretch pointer-events-auto font-sans`}
    >
      {/* 4px STEM severity accent stripe */}
      <div className={`w-1 shrink-0 ${meta.accentBar}`} aria-hidden="true" />

      <div className="flex items-start gap-3 px-3.5 py-3 flex-1 min-w-0">
        <div
          className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${meta.iconWrap}`}
          aria-hidden="true"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className={`text-[11px] font-extrabold uppercase tracking-wider leading-none ${meta.titleColor}`}>
            {title || meta.label}
          </div>
          <p className="text-[12.5px] font-medium text-slate-800 leading-snug break-words whitespace-pre-wrap">
            {message}
          </p>
          {action && (
            <div className="pt-1">
              <button
                type="button"
                disabled={action.disabled}
                onClick={action.onClick}
                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  type === 'error'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : type === 'warn'
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {action.label}
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => toast.dismiss(toastId)}
          aria-label="Đóng thông báo"
          className="p-1 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

/**
 * Hiển thị toast thống nhất ở góc dưới bên phải qua `sonner`.
 * Tự động chống trùng lặp theo `type + message` để tránh spam nhiều thông báo giống hệt nhau.
 */
export function showAppToast(
  message: string,
  type: AppToastType = 'info',
  options?: AppToastOptions
): string | number {
  const cleanMessage = (message || '').trim();
  if (!cleanMessage) return '';
  const dedupeId = options?.id ?? `${type}:${cleanMessage}`;
  const duration = options?.duration ?? (options?.loading ? Infinity : TOAST_META[type].duration);

  return toast.custom(
    (toastId) => (
      <StemToastCard
        toastId={toastId}
        type={type}
        title={options?.title}
        message={cleanMessage}
        loading={options?.loading}
        action={options?.action}
      />
    ),
    {
      id: dedupeId,
      duration,
    }
  );
}

/** Hiển thị thông báo lỗi (đã tự động chuẩn hóa sang tiếng Việt chuẩn) dưới dạng toast góc dưới phải. */
export function notifyError(
  errorOrMessage: unknown,
  fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.',
  options?: AppToastOptions
): string {
  const friendly = formatErrorForUser(errorOrMessage, fallback);
  showAppToast(friendly, 'error', options);
  return friendly;
}

export function notifyWarn(message: string, options?: AppToastOptions): string | number {
  return showAppToast(message, 'warn', options);
}

export function notifySuccess(message: string, options?: AppToastOptions): string | number {
  return showAppToast(message, 'success', options);
}

export function notifyInfo(message: string, options?: AppToastOptions): string | number {
  return showAppToast(message, 'info', options);
}

export function dismissAppToast(id?: string | number): void {
  toast.dismiss(id);
}
