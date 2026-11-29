import React from 'react';
import { Type, Maximize2, Palette } from 'lucide-react';
import type { SceneBase } from '../../../types/stem';

type Appearance = Pick<SceneBase, 'customFontSize' | 'cardScale' | 'cardWidth' | 'cardTheme'>;

interface AppearanceProps {
  selectedScene: Appearance;
  onChange: (patch: Appearance) => void;
}

export function SceneAppearanceControls({ selectedScene, onChange }: AppearanceProps) {
  return (
    <>
      {/* BỘ ĐIỀU KHIỂN CỠ CHỮ TOÀN NĂNG CHO MỌI PHÂN CẢNH (FLUID SCALE SLIDER) */}
      <div className="p-3 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-brand-900 font-bold flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-brand-600" />
            <span>Cỡ Chữ Phân Cảnh (Fluid Scale):</span>
          </span>
          <span className="font-mono font-bold text-brand-700 text-xs bg-white border border-blue-300 px-2 py-0.5 rounded shadow-2xs">
            {selectedScene.customFontSize || 30}px
          </span>
        </div>

        {/* Slider kéo mượt mà + nút - / + */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const cur = selectedScene.customFontSize || 30;
              onChange({ customFontSize: Math.max(16, cur - 2) });
            }}
            className="w-6 h-6 rounded bg-white hover:bg-brand-600 hover:text-white text-slate-700 font-bold flex items-center justify-center text-xs transition-colors shadow-2xs border border-slate-200"
            title="Giảm 2px"
          >
            -
          </button>

          <input
            type="range"
            min="18"
            max="54"
            step="2"
            value={selectedScene.customFontSize || 30}
            onChange={(e) => {
              const val = Number(e.target.value);
              onChange({ customFontSize: val });
            }}
            className="flex-1 h-1.5 bg-blue-200 rounded-lg appearance-none cursor-pointer accent-brand-600"
          />

          <button
            type="button"
            onClick={() => {
              const cur = selectedScene.customFontSize || 30;
              onChange({ customFontSize: Math.min(60, cur + 2) });
            }}
            className="w-6 h-6 rounded bg-white hover:bg-brand-600 hover:text-white text-slate-700 font-bold flex items-center justify-center text-xs transition-colors shadow-2xs border border-slate-200"
            title="Tăng 2px"
          >
            +
          </button>
        </div>

        {/* 4 Nấc chọn nhanh */}
        <div className="grid grid-cols-4 gap-1 text-[10px]">
          {[
            { label: 'Nhỏ', size: 22 },
            { label: 'Chuẩn', size: 30 },
            { label: 'Lớn', size: 38 },
            { label: 'Cực Đại', size: 48 },
          ].map((item) => (
            <button
              key={item.size}
              type="button"
              onClick={() =>
                onChange({ customFontSize: item.size })
              }
              className={`py-1 rounded font-bold transition-all ${
                (selectedScene.customFontSize || 30) === item.size
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {item.label} ({item.size})
            </button>
          ))}
        </div>
      </div>

      {/* BỘ ĐIỀU KHIỂN KHUNG THẺ BÊN TRONG (INNER COMPONENT CARD CONTROLLER) */}
      <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-indigo-950 block text-[11px] flex items-center gap-1">
            <Maximize2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Cỡ Khung Thẻ Bên Trong:</span>
          </span>
          <span className="text-[11px] font-mono font-bold bg-white text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 shadow-2xs">
            {Math.round((selectedScene.cardScale || 1.0) * 100)}%
          </span>
        </div>

        {/* Slider Scale + Nút - / + */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const cur = selectedScene.cardScale || 1.0;
              onChange({ cardScale: Math.max(0.7, Number((cur - 0.05).toFixed(2))) });
            }}
            className="w-6 h-6 rounded bg-white hover:bg-indigo-600 hover:text-white text-slate-700 font-bold flex items-center justify-center text-xs transition-colors shadow-2xs border border-slate-200"
            title="Thu nhỏ khung 5%"
          >
            -
          </button>

          <input
            type="range"
            min="0.75"
            max="1.45"
            step="0.05"
            value={selectedScene.cardScale || 1.0}
            onChange={(e) => {
              const val = Number(e.target.value);
              onChange({ cardScale: val });
            }}
            className="flex-1 h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
          />

          <button
            type="button"
            onClick={() => {
              const cur = selectedScene.cardScale || 1.0;
              onChange({ cardScale: Math.min(1.5, Number((cur + 0.05).toFixed(2))) });
            }}
            className="w-6 h-6 rounded bg-white hover:bg-indigo-600 hover:text-white text-slate-700 font-bold flex items-center justify-center text-xs transition-colors shadow-2xs border border-slate-200"
            title="Phóng to khung 5%"
          >
            +
          </button>
        </div>

        {/* 4 Nấc chọn nhanh Scale */}
        <div className="grid grid-cols-4 gap-1 text-[10px]">
          {[
            { label: 'Gọn (85%)', scale: 0.85 },
            { label: 'Chuẩn', scale: 1.0 },
            { label: 'Lớn (115%)', scale: 1.15 },
            { label: 'Cực Đại', scale: 1.3 },
          ].map((item) => (
            <button
              key={item.scale}
              type="button"
              onClick={() =>
                onChange({ cardScale: item.scale })
              }
              className={`py-1 rounded font-bold transition-all text-center ${
                (selectedScene.cardScale || 1.0) === item.scale
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Màu nền & Độ tương phản của Thẻ bên trong ("cái màu nhạt hơn 1 xíu") */}
        <div className="pt-2 border-t border-indigo-100">
          <span className="text-[10px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
            <Palette className="w-3 h-3 text-indigo-500" />
            <span>Màu Nền / Tone Thẻ:</span>
          </span>
          <div className="grid grid-cols-4 gap-1 text-[10px]">
            {[
              { label: 'Mặc Định', theme: 'dark' as const },
              { label: 'Đậm Nét', theme: 'contrast' as const },
              { label: 'Kính Mờ', theme: 'glass' as const },
              { label: 'Sáng Nhẹ', theme: 'light' as const },
            ].map((th) => (
              <button
                key={th.theme}
                type="button"
                onClick={() =>
                  onChange({ cardTheme: th.theme })
                }
                className={`py-1 rounded font-bold transition-all text-center ${
                  (selectedScene.cardTheme || 'dark') === th.theme
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>

        {/* Độ Rộng Khung (Card Width) */}
        <div className="pt-2 border-t border-indigo-100">
          <span className="text-[10px] font-bold text-slate-700 block mb-1">Độ Phủ Màn Hình (Width):</span>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            {[
              { label: 'Tiêu Chuẩn', width: 'standard' as const },
              { label: 'Rộng (Wide)', width: 'wide' as const },
              { label: 'Tràn Viền', width: 'full' as const },
            ].map((w) => (
              <button
                key={w.width}
                type="button"
                onClick={() =>
                  onChange({ cardWidth: w.width })
                }
                className={`py-1 rounded font-bold transition-all text-center ${
                  (selectedScene.cardWidth || 'standard') === w.width
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
