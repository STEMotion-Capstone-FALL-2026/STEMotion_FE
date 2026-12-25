import React from 'react';
import { Lock, Puzzle, Plus, RotateCcw } from 'lucide-react';
import type { SceneData } from '../../types/stem';
import { LEGO_BLOCK_PRESET_CATALOG, type LegoBlockPresetId } from '../../remotion/lego/catalog';
import { Chevron } from '../ui/Chevron';
import { Menu } from '../ui/Menu';
import { MAX_COMPOSED_BLOCKS, MAX_STAGE_ICONS } from './legoPatchHelpers';

interface LegoTopBarProps {
  scene: SceneData;
  visibleCount: number;
  disabled: boolean;
  hasToolbarHost: boolean;
  stageIconCount: number;
  isStageIconsFull: boolean;
  composedBlockCount: number;
  isComposedFull: boolean;
  canResetAll: boolean;
  onAddStageIcon: () => void;
  onAddLegoBlock: (preset: LegoBlockPresetId) => void;
  onResetAllLayouts: () => void;
}

export const LegoTopBar: React.FC<LegoTopBarProps> = ({
  scene,
  visibleCount,
  disabled,
  hasToolbarHost,
  stageIconCount,
  isStageIconsFull,
  composedBlockCount,
  isComposedFull,
  canResetAll,
  onAddStageIcon,
  onAddLegoBlock,
  onResetAllLayouts,
}) => {
  const extraCount = scene.type === 'COMPOSED' ? composedBlockCount : (scene.extraBlocks?.length || 0);
  const isBlocksFull = scene.type === 'COMPOSED' ? isComposedFull : extraCount >= MAX_COMPOSED_BLOCKS;

  const full = `Mỗi cảnh có tối đa ${MAX_COMPOSED_BLOCKS} khối`;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={`flex items-center justify-between gap-2 text-sm text-slate-200 ${hasToolbarHost ? 'w-full min-w-0' : 'absolute left-3 right-3 top-2 z-40 rounded-lg bg-slate-950/90 px-3 py-1'}`}
    >
      <span className="flex min-w-0 items-center gap-2" title={disabled ? undefined : 'Kéo để di chuyển (giữ Alt để không hút vào giữa), phím mũi tên để dịch từng chút, nhấp đúp để sửa chữ'}>
        {disabled ? <Lock aria-hidden="true" className="h-4 w-4 shrink-0" /> : <Puzzle aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-400" />}
        <span className="truncate">{disabled ? 'Chỉ xem được' : 'Kéo để di chuyển, nhấp đúp để sửa chữ'}</span>
      </span>
      {!disabled && (
        <span className="flex shrink-0 items-center gap-2">
          <Menu label="Thêm khối vào hình" triggerClassName="btn btn-dark btn-sm" trigger={(open) => <><Plus aria-hidden="true" className="h-4 w-4" /> Thêm khối <Chevron open={open} className="text-slate-300" /></>} items={[
            scene.type === 'ILLUSTRATED_EXPLAINER' && { label: 'Biểu tượng phụ', disabled: isStageIconsFull, hint: isStageIconsFull ? `Mỗi cảnh có tối đa ${MAX_STAGE_ICONS} biểu tượng phụ` : undefined, onSelect: onAddStageIcon },
            ...LEGO_BLOCK_PRESET_CATALOG.map((item) => ({ label: item.label, disabled: isBlocksFull, hint: isBlocksFull ? full : undefined, onSelect: () => onAddLegoBlock(item.id) })),
          ]} />
          {canResetAll && <button type="button" onClick={onResetAllLayouts} title="Đưa cảnh về đúng như trong kịch bản" className="btn btn-dark btn-sm"><RotateCcw aria-hidden="true" className="h-4 w-4" /> Đặt lại</button>}
        </span>
      )}
    </div>
  );
};
