import React from 'react';
import { TONES } from './tones';
import type { Tone } from './tones';

/** A message that stays inside the page. Same four kinds, colours and icons as the toasts. */
export const Notice: React.FC<{
  tone: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  /** One `.btn` that solves it. */
  action?: React.ReactNode;
  /** Edge to edge under a toolbar instead of a rounded box. */
  bar?: boolean;
  className?: string;
  'data-testid'?: string;
}> = ({ tone, title, children, action, bar = false, className = '', 'data-testid': testId }) => {
  const { Icon, box, icon } = TONES[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} data-notice={tone} data-testid={testId}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-800 ${box} ${bar ? 'border-b px-4 py-2 sm:px-6' : 'rounded-lg border px-3 py-2.5'} ${className}`}>
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-2">
        <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${icon}`} />
        <div className="min-w-0 flex-1 break-words">
          {title && <span className="font-semibold text-slate-900">{title}{children ? ' ' : ''}</span>}
          {children}
        </div>
      </div>
      {action}
    </div>
  );
};
