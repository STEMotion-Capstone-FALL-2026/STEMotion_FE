import React from 'react';

interface StemotionMarkProps {
  /** Rendered width and height in pixels. */
  size?: number;
  className?: string;
  /** Drop the speed lines; better legibility below ~24px. */
  simple?: boolean;
}

/**
 * STEMotion brand mark: an S drawn as a motion curve (math/physics wave)
 * ending in an amber particle. Keep in sync with public/logo.svg and public/favicon.svg.
 */
export function StemotionMark({ size = 32, className, simple = false }: StemotionMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="STEMotion"
    >
      <rect width="64" height="64" rx="15" fill="#2563EB" />
      <path
        d="M43 19 C40 13 21 13 21 23 C21 33 43 30 43 41 C43 51 24 52 20 45"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={simple ? 8 : 6.5}
        strokeLinecap="round"
      />
      <circle cx={simple ? 46 : 45.5} cy={simple ? 17 : 17.5} r={simple ? 5.5 : 4.6} fill="#FBBF24" />
      {!simple && (
        <path d="M9 44h6M11 50h5" stroke="#93C5FD" strokeWidth="3" strokeLinecap="round" />
      )}
    </svg>
  );
}
