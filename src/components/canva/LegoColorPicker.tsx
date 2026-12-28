import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import { Palette, RotateCcw } from 'lucide-react';
import type { LegoComponentLayout, LegoTheme } from '../../types/stem';
import { Chevron } from '../ui/Chevron';
import { usePopover } from '../ui/usePopover';

export const LEGACY_THEME_HEX: Partial<Record<LegoTheme, string>> = {
  cyan: '#06B6D4',
  purple: '#9333EA',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#F43F5E',
  slate: '#475569',
};

/** Curated 24-color STEM palette covering neutrals, vivid brights, and deep classroom tones. */
export const STEM_COLOR_SWATCHES: { hex: string; label: string }[] = [
  // Row 1: Neutrals & Classroom inks
  { hex: '#FFFFFF', label: 'Trắng tinh' },
  { hex: '#E2E8F0', label: 'Xám sáng' },
  { hex: '#94A3B8', label: 'Xám trung' },
  { hex: '#475569', label: 'Xám đậm' },
  { hex: '#1E293B', label: 'Xanh than' },
  { hex: '#0F172A', label: 'Đen mực' },
  // Row 2: Bright accents (vivid & readable on dark themes)
  { hex: '#FDE047', label: 'Vàng rực' },
  { hex: '#FB923C', label: 'Cam sáng' },
  { hex: '#FB7185', label: 'Hồng san hô' },
  { hex: '#F472B6', label: 'Hồng cánh sen' },
  { hex: '#C084FC', label: 'Tím oải hương' },
  { hex: '#38BDF8', label: 'Xanh da trời' },
  // Row 3: Vivid STEM primaries
  { hex: '#22D3EE', label: 'Xanh lơ' },
  { hex: '#34D399', label: 'Xanh ngọc sáng' },
  { hex: '#A3E635', label: 'Xanh chanh' },
  { hex: '#FBBF24', label: 'Vàng hổ phách' },
  { hex: '#EF4444', label: 'Đỏ chuẩn' },
  { hex: '#3B82F6', label: 'Xanh dương chuẩn' },
  // Row 4: Deep rich shades
  { hex: '#B91C1C', label: 'Đỏ đậm' },
  { hex: '#C2410C', label: 'Cam đất' },
  { hex: '#B45309', label: 'Vàng nâu' },
  { hex: '#047857', label: 'Xanh lá đậm' },
  { hex: '#1D4ED8', label: 'Xanh dương đậm' },
  { hex: '#7C3AED', label: 'Tím đậm' },
];

export const STEM_TEXT_SWATCHES = STEM_COLOR_SWATCHES;

export interface LegoColorPickerProps {
  textColor?: string;
  frameColor?: string;
  theme?: LegoTheme;
  onChange: (patch: Partial<LegoComponentLayout>) => void;
  /** 'popover-up' renders solid dark popover above floating canvas bar; 'inline' expands cleanly inside right sidebar. */
  variant: 'popover-up' | 'inline';
  disabled?: boolean;
}

/** Tall enough for the whole palette, so it only scrolls on a very low window. */
const PALETTE_MAX_HEIGHT = 440;

const normalizeHex = (raw?: string, fallback = '#7C3AED'): string => {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
};

export const LegoColorPicker: React.FC<LegoColorPickerProps> = ({
  textColor,
  frameColor,
  theme,
  onChange,
  variant,
  disabled = false,
}) => {
  const isDark = variant === 'popover-up';
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'text' | 'frame'>('text');
  const triggerRef = useRef<HTMLButtonElement>(null);
  // On top of the page: inside the player the palette was cut off by the player's edge.
  const { popover, style } = usePopover(open && isDark, triggerRef, () => setOpen(false), 'start', PALETTE_MAX_HEIGHT);

  const effectiveFrameHex = frameColor || (theme ? LEGACY_THEME_HEX[theme] : undefined);
  const hasCustom = Boolean(textColor || frameColor || theme);

  const activeColorValue = activeTab === 'text' ? textColor : effectiveFrameHex;
  const pickerHex = normalizeHex(activeColorValue, activeTab === 'text' ? '#38BDF8' : '#7C3AED');

  const applyActiveColor = (hex?: string) => {
    if (activeTab === 'text') {
      onChange({ textColor: hex ? hex.toUpperCase() : undefined });
    } else {
      // Custom hex frame color replaces legacy theme presets so color always matches 100%
      onChange({ frameColor: hex ? hex.toUpperCase() : undefined, theme: undefined });
    }
  };

  useEffect(() => {
    if (!open || variant !== 'popover-up') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, variant]);

  const summaryLabel = textColor ? textColor.toUpperCase() : effectiveFrameHex ? effectiveFrameHex.toUpperCase() : 'Mặc định';
  const part = activeTab === 'text' ? 'màu chữ' : 'màu khung';
  const dot = (color: string, title?: string) => <span title={title} className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-400" style={{ backgroundColor: color }} />;

  const panelBody = (
    <div className={`space-y-2.5 ${isDark ? 'text-slate-100' : 'panel mt-2 !p-3'}`}>
      <div className={`tabs ${isDark ? 'tabs-dark' : ''}`} role="tablist" aria-label="Chọn phần cần đổi màu">
        {([['text', 'Màu chữ', textColor], ['frame', 'Màu khung', effectiveFrameHex]] as const).map(([id, label, color]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)} className="tab flex-1">{label} {color && dot(color)}</button>
        ))}
      </div>

      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={`Bảng ${part} gợi ý`}>
        {STEM_COLOR_SWATCHES.map((sw) => {
          const selected = activeColorValue?.toUpperCase() === sw.hex;
          return (
            <button key={sw.hex} type="button" title={`${sw.label} (${sw.hex})`} aria-label={`Chọn ${part} ${sw.label}`} aria-pressed={selected} onClick={() => applyActiveColor(selected ? undefined : sw.hex)}
              className={`h-7 w-full cursor-pointer rounded-md border ${selected ? `ring-2 ${isDark ? 'border-white ring-white' : 'border-brand-700 ring-brand-600'}` : isDark ? 'border-white/25' : 'border-slate-300'}`} style={{ backgroundColor: sw.hex }} />
          );
        })}
      </div>

      <div className="stem-color-picker"><HexColorPicker color={pickerHex} onChange={(hex) => applyActiveColor(hex)} /></div>

      <div className="flex items-center gap-2">
        <HexColorInput prefixed aria-label={activeTab === 'text' ? 'Mã màu HEX của chữ' : 'Mã màu HEX của khung'} color={activeColorValue || ''} onChange={(hex) => applyActiveColor(hex)} placeholder="Mặc định"
          className={`field field-sm min-w-0 flex-1 font-mono uppercase ${isDark ? '!border-slate-600 !bg-slate-800 !text-slate-100' : ''}`} />
        <button type="button" onClick={() => applyActiveColor(undefined)} disabled={!activeColorValue} title={`Trả ${part} về mặc định`} className={`btn btn-sm ${isDark ? 'btn-dark' : 'btn-secondary'}`}>Mặc định</button>
      </div>
    </div>
  );

  const trigger = (
    <>
      <button ref={triggerRef} type="button" disabled={disabled} aria-label="Mở bảng màu chữ và khung" aria-expanded={open} onClick={() => setOpen((v) => !v)} title="Đổi màu chữ hoặc màu khung" className={`btn btn-sm ${isDark ? 'btn-dark' : 'btn-secondary'}`}>
        {hasCustom ? <>{textColor && dot(textColor, `Màu chữ: ${textColor}`)}{effectiveFrameHex && dot(effectiveFrameHex, `Màu khung: ${effectiveFrameHex}`)}</> : <Palette aria-hidden="true" className="h-4 w-4" />}
        <span className="font-medium">{summaryLabel}</span> <Chevron open={open} />
      </button>
      {hasCustom && !disabled && (
        <button type="button" aria-label="Đặt lại màu mặc định" title="Trả cả màu chữ và màu khung về mặc định" onClick={() => onChange({ textColor: undefined, frameColor: undefined, theme: undefined })} className={`btn btn-sm btn-icon ${isDark ? 'btn-dark' : 'btn-ghost'}`}>
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </>
  );

  if (isDark) {
    return (
      <div className="flex items-center gap-1 border-r border-slate-700 pr-2">
        {trigger}
        {open && createPortal(
          <div ref={popover} role="dialog" aria-label="Bảng chọn màu" data-popover="open" style={style} onPointerDown={(e) => e.stopPropagation()}
            className="custom-scrollbar-dark z-[80] w-[272px] overflow-y-auto rounded-xl border border-slate-600 bg-slate-900 p-3 font-ui text-sm shadow-lg">
            {panelBody}
          </div>,
          document.body,
        )}
      </div>
    );
  }

  return (
    <div>
      <span className="field-label field-label-sm">Màu chữ và khung</span>
      <div className="flex flex-wrap items-center gap-1">{trigger}</div>
      {open && panelBody}
    </div>
  );
};
