import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';

const GAP = 4;
const MARGIN = 8;
const MAX_HEIGHT = 360;

/**
 * Places a list next to its button, on top of everything (dialogs and tables cannot clip it), opens
 * upwards near the bottom edge, and closes on a click elsewhere. Used by Select and Menu.
 */
export function usePopover(open: boolean, trigger: RefObject<HTMLElement>, onClose: () => void, align: 'start' | 'end' = 'start', maxListHeight = MAX_HEIGHT) {
  const popover = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ position: 'fixed', visibility: 'hidden' });
  const close = useRef(onClose);
  close.current = onClose;

  const place = useCallback(() => {
    const anchor = trigger.current?.getBoundingClientRect();
    if (!anchor) return;
    const below = window.innerHeight - anchor.bottom - GAP - MARGIN;
    const above = anchor.top - GAP - MARGIN;
    const wanted = Math.min(maxListHeight, popover.current?.scrollHeight ?? maxListHeight);
    const up = below < wanted && above > below;
    const width = Math.max(anchor.width, popover.current?.offsetWidth ?? 0);
    const left = align === 'end' ? anchor.right - width : anchor.left;
    setStyle({
      position: 'fixed',
      left: Math.max(MARGIN, Math.min(left, window.innerWidth - MARGIN - width)),
      ...(up ? { bottom: window.innerHeight - anchor.top + GAP } : { top: anchor.bottom + GAP }),
      minWidth: anchor.width,
      maxWidth: Math.min(440, window.innerWidth - 2 * MARGIN),
      maxHeight: Math.max(140, Math.min(maxListHeight, up ? above : below)),
    });
  }, [align, maxListHeight, trigger]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent | MouseEvent) => {
      const target = event.target as Node;
      if (!popover.current?.contains(target) && !trigger.current?.contains(target)) close.current();
    };
    const follow = (event: Event) => {
      if (event.target instanceof Node && popover.current?.contains(event.target)) return;
      place();
    };
    document.addEventListener('mousedown', outside, true);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('mousedown', outside, true);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [open, place, trigger]);

  return { popover, style };
}
