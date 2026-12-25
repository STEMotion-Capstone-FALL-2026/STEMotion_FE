import React from 'react';
import { Loader2 } from 'lucide-react';

/** The one spinner. */
export const Spinner: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <Loader2 aria-hidden="true" className={`shrink-0 animate-spin ${className}`} />
);

/** `what` is the thing being loaded: "danh sách video" reads "Đang tải danh sách video…". */
export const Loading: React.FC<{ what?: string; className?: string }> = ({ what, className = 'py-6' }) => (
  <p role="status" className={`flex items-center justify-center gap-2 text-sm text-slate-600 ${className}`}>
    <Spinner className="h-4 w-4 text-brand-600" /> Đang tải{what ? ` ${what}` : ''}…
  </p>
);

/** Nothing here yet: say so in one sentence and offer the next step if the person may take it. */
export const Empty: React.FC<{ title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }> = ({ title, children, action, className = 'py-8' }) => (
  <div className={`flex flex-col items-center gap-1 px-4 text-center text-sm text-slate-600 ${className}`}>
    <p className="font-semibold text-slate-800">{title}</p>
    {children && <div className="max-w-md">{children}</div>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);
