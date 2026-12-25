import React, { useState } from 'react';
import { Chevron } from './Chevron';

/** A part that opens and closes in place, with the same arrow as the dropdowns. */
export const Disclosure: React.FC<{
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  summaryClassName?: string;
  'data-testid'?: string;
}> = ({ summary, children, defaultOpen = false, className = '', summaryClassName = 'text-sm font-semibold text-slate-800', 'data-testid': testId }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className={className} data-testid={testId}>
      <summary className={`flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden ${summaryClassName}`}>
        <span className="min-w-0 flex-1">{summary}</span>
        <Chevron open={open} />
      </summary>
      {children}
    </details>
  );
};
