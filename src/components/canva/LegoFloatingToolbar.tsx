import React from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Layers,
  Lock,
  Edit3,
  Type,
  Maximize2,
  Palette,
  RotateCcw,
  EyeOff,
  Trash2,
  X,
} from 'lucide-react';
import type { LegoComponentLayout } from '../../types/stem';
import type { LegoPieceDescriptor } from '../../remotion/lego/catalog';
import { LEGO_THEMES } from './legoPatchHelpers';

interface LegoFloatingToolbarProps {
  selectedPiece: LegoPieceDescriptor;
  selectedLayout: LegoComponentLayout;
  curFontSize: number;
  curScale: number;
  disabled: boolean;
  canDelete: boolean;
  canDuplicate?: boolean;
  onOpenTextEdit: (piece: LegoPieceDescriptor) => void;
  onUpdateLayout: (patch: Partial<LegoComponentLayout>) => void;
  onAlignCenterH?: () => void;
  onAlignCenterV?: () => void;
  onDuplicatePiece?: () => void;
  onResetPiece: () => void;
  onHidePiece: () => void;
  onDeletePiece: () => void;
  onClose: () => void;
}

export const LegoFloatingToolbar: React.FC<LegoFloatingToolbarProps> = ({
  selectedPiece,
  selectedLayout,
  curFontSize,
  curScale,
  disabled,
  canDelete,
  canDuplicate = false,
  onOpenTextEdit,
  onUpdateLayout,
  onAlignCenterH,
  onAlignCenterV,
  onDuplicatePiece,
  onResetPiece,
  onHidePiece,
  onDeletePiece,
  onClose,
}) => {
  const curDelay = selectedLayout.enterDelaySec ?? 0;
  const curZ = selectedLayout.zIndex ?? 20;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[97%] bg-slate-950/95 border border-blue-500/60 rounded-2xl shadow-2xl px-3 py-2 flex flex-wrap items-center gap-2 text-xs text-white z-40 backdrop-blur-md"
    >
      {/* Piece Name */}
      <div className="flex items-center gap-1.5 pr-2 border-r border-slate-800">
        <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" />
        <span className="font-bold text-blue-300 text-[11px] max-w-[165px] truncate">{selectedPiece.label}</span>
      </div>

      {disabled ? (
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300 px-2 py-0.5">
          <Lock className="w-3.5 h-3.5 text-amber-400" />
          <span>Chỉ đọc (Bản dựng đang khóa)</span>
        </div>
      ) : (
        <>
          {/* Edit Text Button */}
          {selectedPiece.buildTextPatch && (
            <button
              type="button"
              onClick={() => onOpenTextEdit(selectedPiece)}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1 text-[11px] cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Sửa Nội Dung</span>
            </button>
          )}

          {/* Font Size Controls */}
          <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
            <Type className="w-3.5 h-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => onUpdateLayout({ fontSize: Math.max(12, curFontSize - 2) })}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Giảm cỡ chữ khối này (-2px)"
            >
              -
            </button>
            <span className="font-mono text-[11px] text-blue-300 px-1 min-w-[38px] text-center">{curFontSize}px</span>
            <button
              type="button"
              onClick={() => onUpdateLayout({ fontSize: Math.min(96, curFontSize + 2) })}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Tăng cỡ chữ khối này (+2px)"
            >
              +
            </button>
          </div>

          {/* Scale Controls */}
          <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
            <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
            <button
              type="button"
              onClick={() => onUpdateLayout({ scale: Number(Math.max(0.4, curScale - 0.08).toFixed(2)) })}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Thu nhỏ khối (-8%)"
            >
              -
            </button>
            <span className="font-mono text-[11px] text-indigo-300 px-1 min-w-[42px] text-center">
              {Math.round(curScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onUpdateLayout({ scale: Number(Math.min(2.2, curScale + 0.08).toFixed(2)) })}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Phóng to khối (+8%)"
            >
              +
            </button>
          </div>

          {/* Quick Align & Z-Index Layering */}
          <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
            {onAlignCenterH && (
              <button
                type="button"
                onClick={onAlignCenterH}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                title="Căn giữa theo chiều ngang màn hình (X = 960)"
              >
                <AlignCenterHorizontal className="w-3.5 h-3.5" />
              </button>
            )}
            {onAlignCenterV && (
              <button
                type="button"
                onClick={onAlignCenterV}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                title="Căn giữa theo chiều dọc màn hình (Y = 540)"
              >
                <AlignCenterVertical className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onUpdateLayout({ zIndex: Math.min(60, curZ + 2) })}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              title="Đưa khối lên lớp trên"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateLayout({ zIndex: Math.max(1, curZ - 2) })}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              title="Đưa khối xuống lớp dưới"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Entrance Delay (Cue Timing) for template pieces */}
          {!selectedPiece.isComposedBlock && !selectedPiece.isExtraBlock && (
            <div className="flex items-center gap-1 border-r border-slate-800 pr-2" title="Hẹn giờ xuất hiện trễ cho khối này">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <button
                type="button"
                onClick={() => onUpdateLayout({ enterDelaySec: Number(Math.max(0, curDelay - 0.5).toFixed(1)) })}
                className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              >
                -
              </button>
              <span className="font-mono text-[10px] text-emerald-300 min-w-[32px] text-center">{curDelay.toFixed(1)}s</span>
              <button
                type="button"
                onClick={() => onUpdateLayout({ enterDelaySec: Number(Math.min(15, curDelay + 0.5).toFixed(1)) })}
                className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              >
                +
              </button>
            </div>
          )}

          {/* Theme Color Dots */}
          <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
            <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
            <button
              type="button"
              onClick={() => onUpdateLayout({ theme: undefined })}
              title="Màu mặc định theo Style chung"
              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border cursor-pointer transition-colors ${
                !selectedLayout.theme
                  ? 'bg-indigo-600 text-white border-indigo-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              Mặc định
            </button>
            {LEGO_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  onUpdateLayout({
                    theme: selectedLayout.theme === t.id ? undefined : t.id,
                  })
                }
                title={`Đổi màu khung & nội dung: ${t.label} (bấm lần nữa để về Mặc định)`}
                className={`w-4 h-4 rounded-full ${t.colorClass} cursor-pointer transition-transform ${
                  selectedLayout.theme === t.id ? 'ring-2 ring-white scale-125' : 'opacity-70 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {/* Duplicate / Reset / Hide / Delete */}
          <div className="flex items-center gap-1">
            {canDuplicate && onDuplicatePiece && (
              <button
                type="button"
                onClick={onDuplicatePiece}
                className="px-2 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-600/50 text-emerald-300 hover:text-white border border-emerald-500/30 text-[11px] flex items-center gap-1 cursor-pointer"
                title="Nhân bản khối tự do này"
              >
                <Copy className="w-3 h-3" />
                <span>Nhân bản</span>
              </button>
            )}
            <button
              type="button"
              onClick={onResetPiece}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] flex items-center gap-1 cursor-pointer"
              title="Đặt lại khối này về vị trí & cỡ mặc định"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onHidePiece}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-600/30 text-slate-300 hover:text-amber-300 text-[11px] flex items-center gap-1 cursor-pointer"
              title="Ẩn khối này khỏi video"
            >
              <EyeOff className="w-3 h-3" />
              <span>Ẩn</span>
            </button>

            {canDelete && (
              <button
                type="button"
                onClick={onDeletePiece}
                className="px-2 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-600 text-rose-300 hover:text-white text-[11px] flex items-center gap-1 cursor-pointer"
                title="Xóa hẳn khối này khỏi cảnh"
              >
                <Trash2 className="w-3 h-3" />
                <span>Xóa</span>
              </button>
            )}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={onClose}
        className="ml-auto p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        title="Đóng thanh công cụ (Esc)"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
