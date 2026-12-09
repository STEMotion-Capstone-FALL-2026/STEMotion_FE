import React, { useEffect, useRef, useState } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import { ChevronDown, Palette, RotateCcw, Type } from 'lucide-react';
import type { LegoComponentLayout, LegoTheme } from '../../types/stem';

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
  const rootRef = useRef<HTMLDivElement>(null);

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

  // Close popover-up on outside click or Escape
  useEffect(() => {
    if (!open || variant !== 'popover-up') return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, variant]);

  const summaryLabel = textColor
    ? textColor.toUpperCase()
    : effectiveFrameHex
    ? effectiveFrameHex.toUpperCase()
    : 'Mặc định';

  const panelBody = (
    <div
      className={
        isDark
          ? 'space-y-2.5 text-slate-100'
          : 'mt-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/95 space-y-2.5 text-slate-800'
      }
    >
      {/* 2 Identical Full-Spectrum Tabs: Text Color (16.7M) & Frame Color (16.7M) */}
      <div
        className={`grid grid-cols-2 gap-1 p-0.5 rounded-lg text-[10px] font-bold ${
          isDark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-200/80'
        }`}
        role="tablist"
        aria-label="Loại màu khối Lego"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'text'}
          onClick={() => setActiveTab('text')}
          className={`px-2 py-1 rounded-md flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            activeTab === 'text'
              ? isDark
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-indigo-700 shadow-2xs'
              : isDark
              ? 'text-slate-400 hover:text-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Type className="w-3 h-3" />
          <span>Màu chữ</span>
          {textColor && (
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
              style={{ backgroundColor: textColor }}
            />
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'frame'}
          onClick={() => setActiveTab('frame')}
          className={`px-2 py-1 rounded-md flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            activeTab === 'frame'
              ? isDark
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-indigo-700 shadow-2xs'
              : isDark
              ? 'text-slate-400 hover:text-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Palette className="w-3 h-3" />
          <span>Màu khung</span>
          {effectiveFrameHex && (
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
              style={{ backgroundColor: effectiveFrameHex }}
            />
          )}
        </button>
      </div>

      {/* Unified 24 Swatches + 2D 16.7M Color Spectrum + Hex Input + Reset */}
      <div className="space-y-2">
        <div
          className="grid grid-cols-6 gap-1.5"
          role="group"
          aria-label={activeTab === 'text' ? 'Bảng màu chữ gợi ý' : 'Bảng màu khung gợi ý'}
        >
          {STEM_COLOR_SWATCHES.map((sw) => {
            const selected = activeColorValue?.toUpperCase() === sw.hex;
            return (
              <button
                key={sw.hex}
                type="button"
                title={`${sw.label} (${sw.hex})`}
                aria-label={`Chọn ${activeTab === 'text' ? 'màu chữ' : 'màu khung'} ${sw.label}`}
                onClick={() => applyActiveColor(selected ? undefined : sw.hex)}
                className={`h-5 w-full rounded-md border cursor-pointer transition-transform ${
                  selected
                    ? isDark
                      ? 'ring-2 ring-white scale-110 border-white'
                      : 'ring-2 ring-indigo-600 scale-110 border-indigo-700'
                    : isDark
                    ? 'border-white/20 hover:scale-105'
                    : 'border-slate-300/90 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
        </div>

        <div className="stem-color-picker">
          <HexColorPicker color={pickerHex} onChange={(hex) => applyActiveColor(hex)} />
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`w-6 h-6 rounded-md border shrink-0 ${
              isDark ? 'border-slate-600' : 'border-slate-300'
            }`}
            style={{ backgroundColor: activeColorValue || 'transparent' }}
            title={
              activeColorValue
                ? `${activeTab === 'text' ? 'Màu chữ' : 'Màu khung'} hiện tại: ${activeColorValue}`
                : 'Đang dùng mặc định'
            }
          />
          <div
            className={`flex items-center flex-1 rounded-md border px-1.5 py-1 text-[11px] font-mono ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            <span className="text-slate-400 mr-0.5 select-none">#</span>
            <HexColorInput
              aria-label={activeTab === 'text' ? 'Mã màu HEX của chữ' : 'Mã màu HEX của khung'}
              color={activeColorValue || ''}
              onChange={(hex) => applyActiveColor(hex)}
              placeholder="Mặc định"
              className="w-full bg-transparent outline-none uppercase"
            />
          </div>
          <button
            type="button"
            onClick={() => applyActiveColor(undefined)}
            disabled={!activeColorValue}
            title={activeTab === 'text' ? 'Trả màu chữ về mặc định' : 'Trả màu khung về mặc định'}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mặc định
          </button>
        </div>
      </div>
    </div>
  );

  const renderSwatchPreview = (sizeClass: string) => {
    if (textColor && effectiveFrameHex) {
      return (
        <span className="flex items-center -space-x-1 shrink-0">
          <span
            className={`${sizeClass} rounded-full border border-white/70`}
            style={{ backgroundColor: textColor }}
            title={`Màu chữ: ${textColor}`}
          />
          <span
            className={`${sizeClass} rounded-full border border-white/70`}
            style={{ backgroundColor: effectiveFrameHex }}
            title={`Màu khung: ${effectiveFrameHex}`}
          />
        </span>
      );
    }
    const single = textColor || effectiveFrameHex;
    if (single) {
      return (
        <span
          className={`${sizeClass} rounded-full border ${isDark ? 'border-white/60' : 'border-slate-400/70'} shrink-0`}
          style={{ backgroundColor: single }}
        />
      );
    }
    return <Palette className={`${sizeClass} ${isDark ? 'text-sky-400' : 'text-indigo-500'} shrink-0`} />;
  };

  if (variant === 'popover-up') {
    return (
      <div ref={rootRef} className="relative flex items-center gap-1 border-r border-slate-800 pr-2">
        <button
          type="button"
          disabled={disabled}
          aria-label="Mở bảng màu chữ và khung"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          title="Đổi màu chữ hoặc màu khung khối Lego (16,7 triệu màu)"
          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            open || hasCustom
              ? 'bg-slate-800 border-indigo-400 text-white'
              : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
        >
          {renderSwatchPreview('w-3.5 h-3.5')}
          <span className="max-w-[74px] truncate font-mono text-[10px]">{summaryLabel}</span>
          <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {hasCustom && !disabled && (
          <button
            type="button"
            aria-label="Đặt lại màu mặc định"
            title="Đặt lại cả màu chữ & màu khung về mặc định"
            onClick={() => onChange({ textColor: undefined, frameColor: undefined, theme: undefined })}
            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}

        {open && (
          <div
            role="dialog"
            aria-label="Bảng chọn màu khối Lego"
            style={{ backgroundColor: '#0f172a' }}
            className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-[264px] max-h-[min(24rem,70vh)] overflow-y-auto custom-scrollbar-dark bg-slate-950 border border-slate-600 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.75)] p-2.5 z-50"
          >
            {panelBody}
          </div>
        )}
      </div>
    );
  }

  // Inline collapsible panel inside right-hand Producer Props Inspector
  return (
    <div ref={rootRef} className="pt-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
          Màu chữ & khung:
        </span>
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            disabled={disabled}
            aria-label="Mở bảng màu chữ và khung"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={`px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors max-w-[148px] ${
              open || hasCustom
                ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {renderSwatchPreview('w-3 h-3')}
            <span className="truncate font-mono">{summaryLabel}</span>
            <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {hasCustom && !disabled && (
            <button
              type="button"
              aria-label="Đặt lại màu mặc định"
              title="Đặt lại cả màu chữ & màu khung về mặc định"
              onClick={() => onChange({ textColor: undefined, frameColor: undefined, theme: undefined })}
              className="p-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {open && panelBody}
    </div>
  );
};
