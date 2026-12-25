import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search } from 'lucide-react';
import { Chevron } from './Chevron';
import { usePopover } from './usePopover';

interface Option {
  value: string;
  label: string;
  hint?: string;
  swatch?: string;
  disabled: boolean;
  group?: string;
}

export interface SelectChange {
  target: { value: string; name?: string };
}

export interface SelectProps {
  value: string | number | null | undefined;
  onChange?: (event: SelectChange) => void;
  /** `<option>` and `<optgroup>`, as in a browser select. An option may carry `data-hint` and `data-swatch`. */
  children?: React.ReactNode;
  size?: 'lg' | 'md' | 'sm';
  /** Layout only (width, margin): the look comes from the template. */
  className?: string;
  placeholder?: string;
  icon?: React.ReactNode;
  /** The search box shows by itself on a long list; switch it off for a list of numbers. */
  search?: boolean;
  id?: string;
  name?: string;
  title?: string;
  disabled?: boolean;
  required?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'data-testid'?: string;
}

/** Lists longer than this get a search box. */
const SEARCH_FROM = 9;

const textOf = (node: React.ReactNode): string => {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf((node.props as { children?: React.ReactNode }).children);
  return String(node);
};

const readOptions = (children: React.ReactNode, group?: string): Option[] => {
  const found: Option[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as Record<string, unknown> & { children?: React.ReactNode };
    if (child.type === React.Fragment) found.push(...readOptions(props.children, group));
    else if (child.type === 'optgroup') found.push(...readOptions(props.children, String(props.label ?? '')));
    else if (child.type === 'option' && !props.hidden) {
      const label = textOf(props.children).trim();
      found.push({
        value: String(props.value ?? label),
        label,
        hint: props['data-hint'] as string | undefined,
        swatch: props['data-swatch'] as string | undefined,
        disabled: Boolean(props.disabled),
        group,
      });
    }
  });
  return found;
};

/** "Yêu cầu" is found by typing "yeu cau". */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/**
 * The one dropdown of the app, modelled on the workspace switcher: white list, the arrow points down
 * while closed and up while open, the chosen item is teal with a check. Used in place of `<select>`.
 */
export const Select: React.FC<SelectProps> = ({
  value, onChange, children, size = 'md', className = '', placeholder = 'Chọn…', icon, search: withSearch = true, id, name, title, disabled,
  required, onClick, 'aria-label': ariaLabel, 'aria-describedby': describedBy, 'data-testid': testId,
}) => {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const options = useMemo(() => readOptions(children), [children]);
  const current = String(value ?? '');
  const chosen = options.find((o) => o.value === current);
  const searchable = withSearch && options.length >= SEARCH_FROM;
  const shown = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    if (!words.length) return options;
    return options.filter((o) => { const text = plain(`${o.label} ${o.hint ?? ''} ${o.group ?? ''}`); return words.every((w) => text.includes(w)); });
  }, [options, query]);

  const close = (refocus = false) => {
    setOpen(false);
    setQuery('');
    if (refocus) trigger.current?.focus();
  };
  const { popover, style } = usePopover(open, trigger, () => close());

  const show = () => {
    if (trigger.current?.matches(':disabled')) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setOpen(true);
  };
  const choose = (option: Option | undefined) => {
    if (!option || option.disabled) return;
    close(true);
    if (option.value !== current) onChange?.({ target: { value: option.value, name } });
  };

  useEffect(() => {
    if (open && searchable) search.current?.focus();
  }, [open, searchable]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open, listId]);

  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < shown.length; i += by) if (!shown[i].disabled) return i;
    return from;
  };
  const jumpTo = (letter: string) => {
    const now = Date.now();
    typed.current = { text: now - typed.current.at > 700 ? letter : typed.current.text + letter, at: now };
    const index = options.findIndex((o) => !o.disabled && plain(o.label).startsWith(plain(typed.current.text)));
    if (index >= 0) setActive(index);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const inSearch = event.target === search.current;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); show(); }
      return;
    }
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); close(true); }
    else if (event.key === 'Tab') close(true);
    else if (event.key === 'ArrowDown') { event.preventDefault(); setActive((i) => step(i, 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => step(i, -1)); }
    else if (event.key === 'Home' && !inSearch) { event.preventDefault(); setActive(step(-1, 1)); }
    else if (event.key === 'End' && !inSearch) { event.preventDefault(); setActive(step(shown.length, -1)); }
    else if (event.key === 'Enter' || (event.key === ' ' && !inSearch)) { event.preventDefault(); choose(shown[active]); }
    else if (!inSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) jumpTo(event.key);
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        id={id}
        name={name}
        value={current}
        title={title}
        disabled={disabled}
        data-testid={testId}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable ? `${listId}-${active}` : undefined}
        onClick={(event) => { onClick?.(event); if (open) close(); else show(); }}
        onKeyDown={onKeyDown}
        className={`field ${size === 'md' ? '' : `field-${size}`} inline-flex cursor-pointer items-center gap-2 text-left disabled:cursor-not-allowed ${open ? 'border-brand-500 ring-2 ring-brand-100' : ''} ${className}`}
      >
        {icon}
        {chosen?.swatch && <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border border-black/10" style={{ background: chosen.swatch }} />}
        <span className={`min-w-0 flex-1 truncate ${chosen && current !== '' ? '' : 'text-slate-600'}`}>{chosen?.label || placeholder}</span>
        <Chevron open={open} />
      </button>
      {open && createPortal(
        <div
          ref={popover}
          data-popover="open"
          style={style}
          className="menu z-[80] flex flex-col font-ui"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={onKeyDown}
        >
          {searchable && (
            <div className="relative mb-1 shrink-0">
              <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-500" />
              <input
                ref={search}
                type="text"
                role="searchbox"
                aria-label="Tìm trong danh sách"
                aria-controls={listId}
                aria-activedescendant={shown.length ? `${listId}-${active}` : undefined}
                placeholder="Tìm…"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActive(0); }}
                className="field field-sm pl-8"
              />
            </div>
          )}
          <div id={listId} role="listbox" aria-label={ariaLabel} className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {shown.length === 0 && <p className="px-2 py-2 text-slate-600">Không có mục phù hợp.</p>}
            {shown.map((option, index) => (
              <React.Fragment key={`${option.group ?? ''}|${option.value}`}>
                {option.group && option.group !== shown[index - 1]?.group && <div role="presentation" className="px-2 pb-0.5 pt-2 text-[13px] font-semibold text-slate-600">{option.group}</div>}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={option.value === current}
                  aria-disabled={option.disabled || undefined}
                  data-value={option.value}
                  data-active={index === active}
                  onMouseMove={() => { if (index !== active) setActive(index); }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  className="menu-item"
                >
                  {option.swatch && <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border border-black/10" style={{ background: option.swatch }} />}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{option.label}</span>
                    {option.hint && <span className="block text-[13px] font-normal text-slate-600">{option.hint}</span>}
                  </span>
                  {option.value === current && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />}
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};
