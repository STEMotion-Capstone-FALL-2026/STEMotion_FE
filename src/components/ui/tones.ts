import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type Tone = 'success' | 'error' | 'warn' | 'info';

/**
 * The four kinds of message, the same for toasts and for notices inside a page.
 * success: what the person just did is done (also deleting, reopening, undoing).
 * error:   what the person just did could not be done.
 * warn:    something is missing first, or only part of it was done.
 * info:    something is running, or the system reports on its own.
 */
export const TONES: Record<Tone, { label: string; Icon: LucideIcon; box: string; text: string; icon: string; bar: string }> = {
  success: { label: 'Hoàn tất', Icon: CheckCircle2, box: 'border-emerald-200 bg-emerald-50', text: 'text-emerald-800', icon: 'text-emerald-700', bar: 'bg-emerald-600' },
  error: { label: 'Lỗi', Icon: AlertCircle, box: 'border-rose-200 bg-rose-50', text: 'text-rose-800', icon: 'text-rose-700', bar: 'bg-rose-600' },
  warn: { label: 'Lưu ý', Icon: AlertTriangle, box: 'border-amber-200 bg-amber-50', text: 'text-amber-800', icon: 'text-amber-700', bar: 'bg-amber-500' },
  info: { label: 'Thông tin', Icon: Info, box: 'border-brand-200 bg-brand-50', text: 'text-brand-800', icon: 'text-brand-700', bar: 'bg-brand-600' },
};
