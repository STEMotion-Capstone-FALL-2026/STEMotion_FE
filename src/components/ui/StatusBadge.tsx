import React from 'react';
import type { BadgeTone, Status } from '../../lib/status';

/** Whole class names, so Tailwind keeps them. */
const LOOK: Record<BadgeTone, string> = {
  neutral: 'badge badge-neutral', brand: 'badge badge-brand', success: 'badge badge-success', warn: 'badge badge-warn', danger: 'badge badge-danger',
};

/** The one status label. Names and colours come from lib/status. */
export const StatusBadge: React.FC<{ status: Status; title?: string; children?: React.ReactNode; className?: string }> = ({ status, title, children, className = '' }) => (
  <span className={`${LOOK[status.tone]} ${className}`} title={title}>{children ?? status.label}</span>
);
