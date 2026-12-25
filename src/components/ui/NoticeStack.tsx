import React, { useState } from 'react';
import { Chevron } from './Chevron';
import type { Tone } from './tones';

const WEIGHT: Record<Tone, number> = { error: 0, warn: 1, info: 2, success: 3 };
const weightOf = (notice: React.ReactElement) => WEIGHT[(notice.props as { tone?: Tone }).tone ?? 'info'];

/**
 * The notices of one screen share one row under its toolbar: the most serious one shows, the others open
 * under it. Children are `<Notice bar>` elements; falsy ones are skipped.
 */
export const NoticeStack: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [open, setOpen] = useState(false);
  const notices = (React.Children.toArray(children).filter((child) => React.isValidElement(child)) as React.ReactElement[])
    .sort((a, b) => weightOf(a) - weightOf(b));
  if (!notices.length) return null;
  const [first, ...rest] = notices;
  if (!rest.length) return <div className="shrink-0">{first}</div>;

  return (
    <div className="max-h-[40vh] shrink-0 overflow-y-auto">
      {React.cloneElement(first as React.ReactElement<{ action?: React.ReactNode }>, {
        action: <>
          {(first.props as { action?: React.ReactNode }).action}
          <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="btn btn-ghost btn-sm">
            {open ? 'Thu gọn' : `Xem thêm ${rest.length} thông báo`} <Chevron open={open} />
          </button>
        </>,
      })}
      {open && rest}
    </div>
  );
};
