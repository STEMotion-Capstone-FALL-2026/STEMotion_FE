import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, MoreHorizontal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { usePopover } from './usePopover';

export interface MenuItem {
  /** Needed when two entries may share a label, e.g. two workspaces of the same name. */
  id?: string;
  label: string;
  onSelect: () => void;
  icon?: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  /** Shown under the label; required in practice when the item is disabled. */
  hint?: string;
  /** The one in use, for a menu that switches between places. */
  current?: boolean;
  /** For an entry that changes the list itself. */
  keepOpen?: boolean;
}

/** Splits a long menu into named groups. */
export interface MenuHeading { heading: string }

interface MenuProps {
  label: string;
  items: (MenuItem | MenuHeading | false | null | undefined)[];
  /** Button content in place of "⋯". */
  trigger?: React.ReactNode | ((open: boolean) => React.ReactNode);
  triggerClassName?: string;
  /** Facts above the items, e.g. who is signed in. */
  header?: React.ReactNode;
  align?: 'start' | 'end';
  className?: string;
  disabled?: boolean;
}

/** A button that opens a list of actions. Without `trigger` it is the "⋯" for the actions that are not the next step. */
export const Menu: React.FC<MenuProps> = ({ label, items, trigger: content, triggerClassName = 'btn btn-ghost btn-sm btn-icon', header, align = 'end', className = '', disabled }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { popover, style } = usePopover(open, trigger, () => setOpen(false), align);
  const shown = items.filter(Boolean) as (MenuItem | MenuHeading)[];

  // The list is hidden until it has been placed, and a hidden entry cannot take the focus.
  const placed = open && style.visibility !== 'hidden';
  useEffect(() => {
    if (placed) popover.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
  }, [placed, popover]);

  // On the document, before anything behind the menu: the focus may have stayed on the button or left it.
  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('keydown', onEscape, true);
    return () => document.removeEventListener('keydown', onEscape, true);
  }, [open]);

  if (!shown.length) return null;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return;
    event.stopPropagation();
    if (event.key === 'Tab') { setOpen(false); trigger.current?.focus(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const rows = Array.from(popover.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const at = rows.indexOf(document.activeElement as HTMLElement);
    rows[(at + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length]?.focus();
  };

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} disabled={disabled}
        onClick={(event) => { event.stopPropagation(); setOpen((v) => !v); }}
        className={`${triggerClassName} ${open && !content ? 'bg-slate-100' : ''} ${className}`}>
        {typeof content === 'function' ? content(open) : content ?? <MoreHorizontal aria-hidden="true" className="h-4 w-4" />}
      </button>
      {open && createPortal(
        <div ref={popover} role="menu" aria-label={label} data-popover="open" style={{ ...style, minWidth: 200 }} onKeyDown={onKeyDown}
          onClick={(event) => event.stopPropagation()} className="menu z-[80] space-y-0.5 overflow-y-auto font-ui">
          {header && <div className="mb-1 border-b border-slate-200 px-2 pb-2 pt-1">{header}</div>}
          {shown.map((item) => {
            if ('heading' in item) return <p key={`heading:${item.heading}`} className="menu-title [&:not(:first-child)]:mt-1 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-slate-200 [&:not(:first-child)]:pt-2">{item.heading}</p>;
            const Icon = item.icon;
            return (
              <button key={item.id ?? item.label} type="button" role="menuitem" aria-disabled={item.disabled || undefined} aria-current={item.current || undefined}
                onClick={() => { if (item.disabled) return; if (!item.keepOpen) { setOpen(false); trigger.current?.focus(); } item.onSelect(); }}
                className={`menu-item focus:bg-slate-100 focus:outline-none ${item.danger && !item.disabled ? '!text-rose-700' : ''}`}>
                {Icon && <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{item.label}</span>
                  {item.hint && <span className="block text-[13px] text-slate-600">{item.hint}</span>}
                </span>
                {item.current && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
};
