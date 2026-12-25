import React from 'react';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Spinner } from '../components/ui/States';
import { TONES } from '../components/ui/tones';
import type { Tone } from '../components/ui/tones';
import { formatErrorForUser } from './errorMessages';

export type AppToastType = Tone;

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

/** How long each kind stays on screen (ms): longer when there is something to act on. */
const DURATION: Record<AppToastType, number> = { error: 6500, warn: 5500, success: 3400, info: 4000 };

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
  const { label, Icon, text, icon, bar } = TONES[type];
  const isAlert = type === 'error' || type === 'warn';

  return (
    <div
      role={isAlert ? 'alert' : 'status'}
      aria-atomic="true"
      data-stem-toast={type}
      className="pointer-events-auto relative flex w-[min(24.5rem,calc(100vw-2rem))] items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white font-ui shadow-lg"
    >
      <div className={`w-1 shrink-0 ${bar}`} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 items-start gap-2.5 px-3.5 py-3">
        <span className={`mt-px ${icon}`} aria-hidden="true">
          {loading ? <Spinner className="h-[18px] w-[18px]" /> : <Icon className="h-[18px] w-[18px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className={`text-[13px] font-bold leading-5 ${text}`}>{title || label}</div>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-snug text-slate-800">{message}</p>
          {action && (
            <button type="button" disabled={action.disabled} onClick={action.onClick} className="btn btn-secondary btn-sm mt-2">
              {action.label}
            </button>
          )}
        </div>
        <button type="button" onClick={() => toast.dismiss(toastId)} aria-label="Đóng thông báo" className="btn btn-ghost btn-sm btn-icon -mr-2 -mt-1.5">
          <X className="h-4 w-4" />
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
  const duration = options?.duration ?? (options?.loading ? Infinity : DURATION[type]);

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
  fallback = 'Không thực hiện được. Hãy thử lại.',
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
