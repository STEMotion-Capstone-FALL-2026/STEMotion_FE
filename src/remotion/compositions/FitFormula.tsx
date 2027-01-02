import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { renderLatexToString } from '@/utils/latex';

/**
 * A KaTeX formula that always shows in full: one that is wider than its card is
 * scaled down to the card's width. A video cannot be scrolled, so a scrolling box
 * would cut the end of a long equation.
 */
export const FitFormula: React.FC<{
  latex: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ latex, className = '', style }) => {
  const ref = useRef<HTMLDivElement>(null);

  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.fontSize = '';
    const available = el.clientWidth;
    const needed = el.scrollWidth;
    // The 2% keeps the slant of the last italic letter inside the card.
    if (available > 0 && needed > available) el.style.fontSize = `${((available / needed) * 0.98).toFixed(4)}em`;
  };

  // No dependency list: the card's width and font size can change with any edit or frame.
  useLayoutEffect(fit);

  // The KaTeX fonts may arrive after the first measurement and have other widths.
  useEffect(() => {
    let mounted = true;
    void document.fonts?.ready.then(() => {
      if (mounted) fit();
    });
    return () => {
      mounted = false;
    };
  }, [latex]);

  return (
    <div className={`flow-root min-w-0 max-w-full ${className}`} style={style}>
      <div ref={ref} data-fit-formula="true" dangerouslySetInnerHTML={renderLatexToString(latex)} />
    </div>
  );
};
