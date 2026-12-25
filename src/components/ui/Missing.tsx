import React from 'react';

/** Next to a button that cannot be used yet: what is still missing. Falsy items are already there. */
export const Missing: React.FC<{ items: (string | false | null | undefined)[]; className?: string }> = ({ items, className = 'mr-auto' }) => {
  const missing = items.filter(Boolean);
  if (!missing.length) return null;
  return <p role="status" className={`text-[13px] text-slate-600 ${className}`}>Còn thiếu: {missing.join(', ')}.</p>;
};
