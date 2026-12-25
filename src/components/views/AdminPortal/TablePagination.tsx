import { Pagination } from '../../ui/Pagination';
import { Select } from '../../ui/Select';

/** The shared pager with "how many rows" for the Admin tables. `currentPage` starts at 1. */
export function TablePagination({ currentPage, totalPages, totalItems, pageSize, onPageChange, onPageSizeChange, pageSizeOptions = [5, 10, 20, 50] }: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
}) {
  if (totalItems === 0) return null;
  const start = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const end = Math.min(currentPage * pageSize, totalItems);
  // Nothing to page through or resize: the table already shows everything.
  if (totalPages <= 1 && totalItems <= Math.min(...pageSizeOptions)) return null;

  return (
    <Pagination page={currentPage - 1} pages={totalPages} onPage={(page) => onPageChange(page + 1)} className="border-t border-slate-200 pt-3">
      <span>Hiển thị {start}–{end} trong {totalItems}</span>
      {onPageSizeChange && (
        <span className="flex items-center gap-2">
          Số dòng
          <Select size="sm" className="w-20" aria-label="Số dòng mỗi trang" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
            {pageSizeOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </Select>
        </span>
      )}
    </Pagination>
  );
}
