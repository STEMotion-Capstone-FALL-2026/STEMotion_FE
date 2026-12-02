import React from 'react';
import { Lock, Puzzle, Plus, RotateCcw } from 'lucide-react';
import type { SceneData } from '../../types/stem';
import { MAX_COMPOSED_BLOCKS, MAX_STAGE_ICONS } from './legoPatchHelpers';

interface LegoTopBarProps {
  scene: SceneData;
  visibleCount: number;
  disabled: boolean;
  hasToolbarHost: boolean;
  showAddMenu: boolean;
  setShowAddMenu: React.Dispatch<React.SetStateAction<boolean>>;
  stageIconCount: number;
  isStageIconsFull: boolean;
  composedBlockCount: number;
  isComposedFull: boolean;
  canResetAll: boolean;
  onAddStageIcon: () => void;
  onAddLegoBlock: (preset: 'text' | 'formula' | 'number' | 'icon' | 'list' | 'guide') => void;
  onResetAllLayouts: () => void;
}

const LEGO_BLOCK_PRESETS = [
  { id: 'text', label: '📝 Thẻ Ghi chú / Giải thích' },
  { id: 'formula', label: '∑ Công thức Toán / KaTeX' },
  { id: 'number', label: '🔢 Chỉ số Khoa học Nổi bật' },
  { id: 'icon', label: '⚛️ Biểu tượng STEM Tự do' },
  { id: 'list', label: '📋 Danh sách Ý chính' },
  { id: 'guide', label: '🦉 Trợ giảng Cú Mèo (Guide)' },
] as const;

export const LegoTopBar: React.FC<LegoTopBarProps> = ({
  scene,
  visibleCount,
  disabled,
  hasToolbarHost,
  showAddMenu,
  setShowAddMenu,
  stageIconCount,
  isStageIconsFull,
  composedBlockCount,
  isComposedFull,
  canResetAll,
  onAddStageIcon,
  onAddLegoBlock,
  onResetAllLayouts,
}) => {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={
        hasToolbarHost
          ? 'flex flex-nowrap items-center justify-between gap-2 w-full min-w-0'
          : 'absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-40'
      }
    >
      <div
        className={`flex items-center gap-1.5 min-w-0 overflow-hidden pointer-events-auto rounded-lg px-2 py-0.5 ${
          hasToolbarHost
            ? disabled
              ? 'bg-amber-950/50 border border-amber-500/40 text-amber-200'
              : 'bg-slate-900/90 border border-blue-500/35'
            : disabled
            ? 'bg-slate-950/90 border border-amber-500/40 text-amber-200 px-2.5 py-1 rounded-xl backdrop-blur-md shadow-xl'
            : 'bg-slate-950/90 border border-blue-500/40 px-2.5 py-1 rounded-xl backdrop-blur-md shadow-xl'
        }`}
      >
        {disabled ? (
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        ) : (
          <Puzzle className="w-3.5 h-3.5 text-blue-400 shrink-0" />
        )}
        <span className="text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0">
          {disabled ? `Chỉ đọc (${visibleCount} khối)` : `Lego Mode (${visibleCount} khối độc lập)`}
        </span>
        <span className="text-[10px] text-slate-400 hidden lg:inline truncate min-w-0">
          {disabled ? '' : '• Kéo từng khối để di chuyển, kéo góc co giãn, đúp chuột sửa nội dung'}
        </span>
      </div>

      {!disabled && (
        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          {/* Add Freeform Lego Block Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-md border border-emerald-400/40 cursor-pointer transition-all whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Khối Lego</span>
            </button>

            {showAddMenu && (
              <div className="absolute right-0 mt-1.5 w-60 max-h-[min(16rem,55vh)] overflow-y-auto bg-slate-950/95 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 backdrop-blur-md space-y-1">
                <div className="px-2 py-1 text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800 flex items-center justify-between">
                  <span>Chọn loại khối Lego mới</span>
                  {scene.type === 'COMPOSED' && (
                    <span className={isComposedFull ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                      {composedBlockCount}/{MAX_COMPOSED_BLOCKS}
                    </span>
                  )}
                </div>
                {scene.type === 'ILLUSTRATED_EXPLAINER' && (
                  <button
                    type="button"
                    disabled={isStageIconsFull}
                    title={
                      isStageIconsFull
                        ? `Mỗi cảnh Minh họa hỗ trợ tối đa ${MAX_STAGE_ICONS} Icon Vệ tinh trên sân khấu`
                        : `Thêm Icon Vệ tinh vào sân khấu (${stageIconCount}/${MAX_STAGE_ICONS})`
                    }
                    onClick={onAddStageIcon}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      isStageIconsFull
                        ? 'text-slate-500 bg-slate-900/60 border-slate-800 cursor-not-allowed'
                        : 'text-emerald-300 bg-emerald-950/50 hover:bg-emerald-600/40 hover:text-white border-emerald-500/30 cursor-pointer'
                    }`}
                  >
                    {isStageIconsFull
                      ? `✨ Icon Vệ tinh đã tối đa (${stageIconCount}/${MAX_STAGE_ICONS})`
                      : `✨ Thêm Icon Vệ tinh (${stageIconCount}/${MAX_STAGE_ICONS})`}
                  </button>
                )}
                {isComposedFull && (
                  <div className="px-2 py-1 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 text-[10px]">
                    Đã đạt tối đa {MAX_COMPOSED_BLOCKS}/{MAX_COMPOSED_BLOCKS} khối trong cảnh COMPOSED.
                  </div>
                )}
                {LEGO_BLOCK_PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isComposedFull}
                    onClick={() => onAddLegoBlock(item.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      isComposedFull
                        ? 'text-slate-500 cursor-not-allowed'
                        : 'text-slate-200 hover:bg-blue-600/30 hover:text-white cursor-pointer'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reset All Layouts */}
          {canResetAll && (
            <button
              type="button"
              onClick={onResetAllLayouts}
              className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 text-[11px] font-medium flex items-center gap-1 border border-slate-700 cursor-pointer whitespace-nowrap"
              title="Đặt lại toàn bộ cảnh về đúng trạng thái gốc từ kịch bản"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
