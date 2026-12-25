import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** The one pager. `page` starts at 0. Without `pages` (the server does not count) only the current page shows. */
export const Pagination: React.FC<{
  page: number;
  pages?: number;
  hasNext?: boolean;
  disabled?: boolean;
  onPage: (page: number) => void;
  /** What is on this page, e.g. "Hiển thị 1–5 trong 12 người dùng". */
  children?: React.ReactNode;
  className?: string;
}> = ({ page, pages, hasNext, disabled = false, onPage, children, className = '' }) => {
  const next = pages != null ? page + 1 < pages : Boolean(hasNext);
  const numbers = pages == null ? [page] : Array.from({ length: Math.max(1, pages) }, (_, i) => i).filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1);
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
      <nav aria-label="Phân trang" className="flex items-center gap-1">
        <button type="button" className="btn btn-ghost btn-sm" title="Trang trước" aria-label="Trang trước" disabled={disabled || page <= 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Trước
        </button>
        {numbers.map((i, at) => (
          <React.Fragment key={i}>
            {at > 0 && i - numbers[at - 1] > 1 && <span aria-hidden="true" className="px-1">…</span>}
            <button type="button" className="tab h-8 min-w-8 px-2 tabular-nums" aria-current={i === page ? 'page' : undefined} disabled={disabled} onClick={() => i !== page && onPage(i)}>{i + 1}</button>
          </React.Fragment>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" title="Trang sau" aria-label="Trang sau" disabled={disabled || !next} onClick={() => onPage(page + 1)}>
          Sau <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
};
