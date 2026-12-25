import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

/** A column heading that sorts the table. */
export const SortHeader: React.FC<{ active: boolean; order: 'asc' | 'desc'; onSort: () => void; className?: string; children: React.ReactNode }> = ({ active, order, onSort, className = '', children }) => {
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th aria-sort={!active ? 'none' : order === 'asc' ? 'ascending' : 'descending'} className={className}>
      <button type="button" onClick={onSort} className={`inline-flex cursor-pointer items-center gap-1 font-semibold hover:text-slate-900 ${active ? 'text-slate-900' : ''}`}>
        {children} <Icon aria-hidden="true" className={`h-3.5 w-3.5 ${active ? 'text-brand-600' : 'text-slate-400'}`} />
      </button>
    </th>
  );
};
