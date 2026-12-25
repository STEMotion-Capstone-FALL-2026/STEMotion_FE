import React from 'react';
import { ChevronDown } from 'lucide-react';

/** The one open/close arrow: down while closed, up while open. */
export const Chevron: React.FC<{ open: boolean; className?: string }> = ({ open, className = '' }) => (
  <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${open ? 'rotate-180' : ''} ${className}`} />
);
