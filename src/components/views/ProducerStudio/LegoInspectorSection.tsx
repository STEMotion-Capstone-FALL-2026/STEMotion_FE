import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  RotateCcw,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ComposedBlock,
  ComposedEmphasis,
  ComposedMotion,
  LegoComponentLayout,
  LegoMotionPreset,
  SceneData,
} from '../../../types/stem';
import {
  getSceneLegoPieces,
  createLegoBlockPreset,
  LEGO_BLOCK_PRESET_CATALOG,
  type LegoBlockPresetId,
  type LegoPieceDescriptor,
} from '../../../remotion/lego/catalog';
import { LegoColorPicker } from '../../canva/LegoColorPicker';
import { formatSeconds } from '../../../lib/format';
import { Chevron } from '../../ui/Chevron';
import { Notice } from '../../ui/Notice';
import { Select } from '../../ui/Select';

interface LegoInspectorSectionProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
}

const MAX_STAGE_ICONS = 6;
const MAX_COMPOSED_BLOCKS = 12;

export const LegoInspectorSection: React.FC<LegoInspectorSectionProps> = ({
  selectedScene,
  updateSceneProperty,
  activeLegoPieceId,
  onSelectLegoPiece,
}) => {
  const [isAddingBlock, setIsAddingBlock] = useState(false);
  const pieces = useMemo(() => getSceneLegoPieces(selectedScene), [selectedScene]);

  const isPieceHidden = (piece: LegoPieceDescriptor): boolean => {
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      return Boolean(selectedScene.blocks[piece.blockIndex!]?.hidden);
    }
    if (piece.isExtraBlock) {
      return Boolean(selectedScene.extraBlocks?.[piece.blockIndex!]?.hidden);
    }
    return Boolean(selectedScene.componentLayouts?.[piece.id]?.hidden);
  };

  const getPieceLayout = (piece: LegoPieceDescriptor): LegoComponentLayout => {
    const savedLayout = selectedScene.componentLayouts?.[piece.id] || {};
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      const b = selectedScene.blocks[piece.blockIndex!];
      return {
        ...savedLayout,
        dx: b?.x ?? piece.defaultRect.x,
        dy: b?.y ?? piece.defaultRect.y,
        scale: b?.scale ?? savedLayout.scale ?? 1,
        fontSize: b?.fontSize ?? savedLayout.fontSize,
        hidden: b?.hidden ?? savedLayout.hidden,
      };
    }
    if (piece.isExtraBlock) {
      const b = selectedScene.extraBlocks?.[piece.blockIndex!];
      return {
        ...savedLayout,
        dx: b?.x ?? piece.defaultRect.x,
        dy: b?.y ?? piece.defaultRect.y,
        scale: b?.scale ?? savedLayout.scale ?? 1,
        fontSize: b?.fontSize ?? savedLayout.fontSize,
        hidden: b?.hidden ?? savedLayout.hidden,
      };
    }
    return savedLayout;
  };

  const applyLayoutPatch = (
    layouts: Record<string, LegoComponentLayout> | undefined,
    pieceId: string,
    patch: Partial<LegoComponentLayout>
  ): Record<string, LegoComponentLayout> => {
    const current = { ...(layouts?.[pieceId] || {}), ...patch };
    if ('theme' in patch && !patch.theme) {
      delete current.theme;
    }
    if ('textColor' in patch && !patch.textColor) {
      delete current.textColor;
    }
    if ('frameColor' in patch && !patch.frameColor) {
      delete current.frameColor;
    }
    if ('enterDelaySec' in patch && (!patch.enterDelaySec || patch.enterDelaySec <= 0)) {
      delete current.enterDelaySec;
    }
    if ('motionPreset' in patch && (!patch.motionPreset || patch.motionPreset === 'default')) {
      delete current.motionPreset;
    }
    return {
      ...(layouts || {}),
      [pieceId]: current,
    };
  };

  const updatePieceLayout = (
    piece: LegoPieceDescriptor,
    patch: Partial<LegoComponentLayout> & { w?: number; h?: number }
  ) => {
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        const nextBlocks = [...s.blocks];
        const cur = nextBlocks[idx];
        if (cur) {
          nextBlocks[idx] = {
            ...cur,
            ...(patch.dx !== undefined ? { x: patch.dx } : {}),
            ...(patch.dy !== undefined ? { y: patch.dy } : {}),
            ...(patch.w !== undefined ? { w: patch.w } : {}),
            ...(patch.h !== undefined ? { h: patch.h } : {}),
            ...(patch.scale !== undefined ? { scale: patch.scale } : {}),
            ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
            ...(patch.hidden !== undefined ? { hidden: patch.hidden } : {}),
          };
        }
        const nextLayouts =
          'theme' in patch || 'textColor' in patch || 'frameColor' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, piece.id, {
                ...('theme' in patch ? { theme: patch.theme } : {}),
                ...('textColor' in patch ? { textColor: patch.textColor } : {}),
                ...('frameColor' in patch ? { frameColor: patch.frameColor } : {}),
                ...(patch.zIndex !== undefined ? { zIndex: patch.zIndex } : {}),
              })
            : s.componentLayouts;
        return { ...s, blocks: nextBlocks, ...(nextLayouts ? { componentLayouts: nextLayouts } : {}) };
      });
      return;
    }

    if (piece.isExtraBlock) {
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        const nextExtra = [...(s.extraBlocks || [])];
        const cur = nextExtra[idx];
        if (cur) {
          nextExtra[idx] = {
            ...cur,
            ...(patch.dx !== undefined ? { x: patch.dx } : {}),
            ...(patch.dy !== undefined ? { y: patch.dy } : {}),
            ...(patch.w !== undefined ? { w: patch.w } : {}),
            ...(patch.h !== undefined ? { h: patch.h } : {}),
            ...(patch.scale !== undefined ? { scale: patch.scale } : {}),
            ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
            ...(patch.hidden !== undefined ? { hidden: patch.hidden } : {}),
          };
        }
        const nextLayouts =
          'theme' in patch || 'textColor' in patch || 'frameColor' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, piece.id, {
                ...('theme' in patch ? { theme: patch.theme } : {}),
                ...('textColor' in patch ? { textColor: patch.textColor } : {}),
                ...('frameColor' in patch ? { frameColor: patch.frameColor } : {}),
                ...(patch.zIndex !== undefined ? { zIndex: patch.zIndex } : {}),
              })
            : s.componentLayouts;
        return { ...s, extraBlocks: nextExtra, ...(nextLayouts ? { componentLayouts: nextLayouts } : {}) };
      });
      return;
    }

    updateSceneProperty((s: SceneData) => ({
      ...s,
      componentLayouts: applyLayoutPatch(s.componentLayouts, piece.id, patch),
    }));
  };

  const clearPieceLayouts = (
    layouts: Record<string, LegoComponentLayout> | undefined,
    pieceId: string
  ): Record<string, LegoComponentLayout> => {
    const next = { ...(layouts || {}) };
    delete next[pieceId];
    const prefix = `${pieceId}__`;
    Object.keys(next).forEach((k) => {
      if (k.startsWith(prefix)) delete next[k];
    });
    return next;
  };

  const resetPiece = (piece: LegoPieceDescriptor) => {
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        const nextBlocks = [...s.blocks];
        if (nextBlocks[idx]) {
          const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextBlocks[idx];
          nextBlocks[idx] = rest as ComposedBlock;
        }
        return { ...s, blocks: nextBlocks, componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id) };
      });
      return;
    }
    if (piece.isExtraBlock) {
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        const nextExtra = [...(s.extraBlocks || [])];
        if (nextExtra[idx]) {
          const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextExtra[idx];
          nextExtra[idx] = rest as ComposedBlock;
        }
        return { ...s, extraBlocks: nextExtra, componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id) };
      });
      return;
    }
    updateSceneProperty((s: SceneData) => ({
      ...s,
      componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id),
    }));
  };

  const stageIconCount = selectedScene.type === 'ILLUSTRATED_EXPLAINER' ? (selectedScene.icons?.length || 0) : 0;
  const isStageIconsFull = selectedScene.type === 'ILLUSTRATED_EXPLAINER' && stageIconCount >= MAX_STAGE_ICONS;
  const minStageIcons =
    selectedScene.type === 'ILLUSTRATED_EXPLAINER' &&
    (selectedScene.layout === 'exchange' || selectedScene.layout === 'zoom')
      ? 2
      : 1;
  const composedBlockCount =
    selectedScene.type === 'COMPOSED'
      ? (selectedScene.blocks?.length || 0)
      : (selectedScene.extraBlocks?.length || 0);
  const isComposedFull = composedBlockCount >= MAX_COMPOSED_BLOCKS;

  const canDeletePiece = (piece: LegoPieceDescriptor) => {
    if (piece.buildDeletePatch) return true;
    if (piece.isExtraBlock) return true;
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED' && selectedScene.blocks.length > 1) {
      return true;
    }
    if (
      selectedScene.type === 'ILLUSTRATED_EXPLAINER' &&
      piece.id.startsWith('icon-') &&
      (selectedScene.icons?.length || 0) > minStageIcons
    ) {
      return true;
    }
    return false;
  };

  const deletePiece = (piece: LegoPieceDescriptor) => {
    if (piece.buildDeletePatch) {
      const patch = piece.buildDeletePatch();
      updateSceneProperty((s: SceneData) => ({
        ...s,
        ...patch,
        componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id),
      }));
      if (activeLegoPieceId === piece.id) onSelectLegoPiece?.(null);
      return;
    }
    if (
      selectedScene.type === 'ILLUSTRATED_EXPLAINER' &&
      piece.id.startsWith('icon-') &&
      (selectedScene.icons?.length || 0) > minStageIcons
    ) {
      const iconIdx = Number(piece.id.replace('icon-', ''));
      if (Number.isFinite(iconIdx)) {
        updateSceneProperty((s: SceneData) => {
          if (s.type !== 'ILLUSTRATED_EXPLAINER') return s;
          if ((s.icons?.length || 0) <= minStageIcons) return s;
          return {
            ...s,
            icons: (s.icons || []).filter((_, i) => i !== iconIdx),
          };
        });
        if (activeLegoPieceId === piece.id) onSelectLegoPiece?.(null);
        return;
      }
    }
    if (piece.isExtraBlock) {
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => ({
        ...s,
        extraBlocks: (s.extraBlocks || []).filter((_, i) => i !== idx),
      }));
      if (activeLegoPieceId === piece.id) onSelectLegoPiece?.(null);
      return;
    }
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      if (selectedScene.blocks.length <= 1) return;
      const idx = piece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        return {
          ...s,
          blocks: s.blocks.filter((_, i) => i !== idx),
        };
      });
      if (activeLegoPieceId === piece.id) onSelectLegoPiece?.(null);
    }
  };

  const handleAddPreset = (preset: LegoBlockPresetId) => {
    if (isComposedFull) return;
    const seed = composedBlockCount + 1;
    const block = createLegoBlockPreset(preset, seed);
    updateSceneProperty((s: SceneData) => {
      if (s.type === 'COMPOSED') {
        if ((s.blocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
        return { ...s, blocks: [...(s.blocks || []), block] };
      }
      if ((s.extraBlocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
      return { ...s, extraBlocks: [...(s.extraBlocks || []), block] };
    });
    setIsAddingBlock(false);
    onSelectLegoPiece?.(block.id);
  };

  const getFreeformBlock = (piece: LegoPieceDescriptor): ComposedBlock | undefined => {
    if (piece.isComposedBlock && selectedScene.type === 'COMPOSED') {
      return selectedScene.blocks?.[piece.blockIndex!];
    }
    if (piece.isExtraBlock) {
      return selectedScene.extraBlocks?.[piece.blockIndex!];
    }
    return undefined;
  };

  const patchFreeformBlock = (
    piece: LegoPieceDescriptor,
    updater: (blk: ComposedBlock) => ComposedBlock
  ) => {
    updateSceneProperty((s: SceneData) => {
      if (piece.isComposedBlock && s.type === 'COMPOSED') {
        const next = [...(s.blocks || [])];
        const cur = next[piece.blockIndex!];
        if (cur) next[piece.blockIndex!] = updater(cur);
        return { ...s, blocks: next };
      }
      if (piece.isExtraBlock) {
        const next = [...(s.extraBlocks || [])];
        const cur = next[piece.blockIndex!];
        if (cur) next[piece.blockIndex!] = updater(cur);
        return { ...s, extraBlocks: next };
      }
      return s;
    });
  };

  return (
    <div className="space-y-2.5 border-t border-slate-200 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="field-label !mb-0">Các khối trong cảnh ({pieces.length})</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsAddingBlock((v) => !v)}
            aria-expanded={isAddingBlock}
            className="btn btn-secondary btn-sm"
            title="Thêm một khối vào cảnh này"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm khối</span>
          </button>
        </div>
      </div>

      {/* Add Block Preset Drawer */}
      {isAddingBlock && (
        <div className="panel !p-2 space-y-2">
          <div className="flex items-center justify-between text-[13px] font-bold text-slate-600">
            <span>Chọn khối cần thêm</span>
            <span className={isComposedFull ? 'text-amber-800' : 'text-slate-600'}>
              {composedBlockCount}/{MAX_COMPOSED_BLOCKS}
            </span>
          </div>
          {selectedScene.type === 'ILLUSTRATED_EXPLAINER' && (
            <button
              type="button"
              disabled={isStageIconsFull}
              title={
                isStageIconsFull
                  ? `Mỗi cảnh minh họa có tối đa ${MAX_STAGE_ICONS} biểu tượng phụ`
                  : `Thêm biểu tượng phụ (${stageIconCount}/${MAX_STAGE_ICONS})`
              }
              onClick={() => {
                if (isStageIconsFull) return;
                const nextIdx = selectedScene.icons?.length || 0;
                const defaultIcons = ['atom', 'lightning', 'dna', 'flask', 'rocket', 'magnet'];
                updateSceneProperty((s: SceneData) => {
                  if (s.type !== 'ILLUSTRATED_EXPLAINER') return s;
                  if ((s.icons?.length || 0) >= MAX_STAGE_ICONS) return s;
                  return {
                    ...s,
                    icons: [
                      ...(s.icons || []),
                      {
                        name: defaultIcons[nextIdx % defaultIcons.length],
                        label: `Khái niệm #${nextIdx + 1}`,
                      },
                    ],
                  };
                });
                setIsAddingBlock(false);
                onSelectLegoPiece?.(`icon-${nextIdx}`);
              }}
              className="choice w-full"
            >
              {isStageIconsFull
                ? `Đã đủ biểu tượng phụ (${stageIconCount}/${MAX_STAGE_ICONS})`
                : `Thêm biểu tượng phụ (${stageIconCount}/${MAX_STAGE_ICONS})`}
            </button>
          )}
          {isComposedFull && (
            <Notice tone="warn">Cảnh đã đủ {MAX_COMPOSED_BLOCKS} khối, không thêm được nữa.</Notice>
          )}
          <div className="grid grid-cols-2 gap-1">
            {LEGO_BLOCK_PRESET_CATALOG.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={isComposedFull}
                onClick={() => handleAddPreset(item.id)}
                className="choice !justify-start text-left"
                title={item.label}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* List of Lego Pieces in Current Scene */}
      <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-0.5 custom-scrollbar">
        {pieces.map((piece) => {
          const isSelected = activeLegoPieceId === piece.id;
          const hidden = isPieceHidden(piece);
          const layout = getPieceLayout(piece);
          const isFreeform = piece.isComposedBlock || piece.isExtraBlock;

          return (
            <div
              key={piece.id}
              className={`rounded-lg border transition-all ${
                isSelected
                  ? 'bg-white border-brand-500 ring-1 ring-brand-400/50'
                  : 'bg-white/80 border-slate-200 hover:border-brand-300'
              } ${hidden ? 'opacity-60' : ''}`}
            >
              {/* Piece Row Header */}
              <div className="flex items-center justify-between px-2 py-1.5 gap-1">
                <button
                  type="button"
                  onClick={() => onSelectLegoPiece?.(isSelected ? null : piece.id)}
                  aria-expanded={isSelected}
                  className="btn btn-ghost btn-sm min-w-0 flex-1 !justify-start !px-2 text-left"
                >
                  <Chevron open={isSelected} />
                  <span className="font-semibold text-[13px] text-slate-800 truncate">
                    {piece.label}
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updatePieceLayout(piece, { hidden: !hidden })}
                    className={`btn btn-ghost btn-sm btn-icon ${hidden ? '!text-amber-700' : ''}`}
                    aria-pressed={hidden}
                    title={hidden ? 'Hiện lại khối này' : 'Ẩn khối này khỏi video'}
                  >
                    {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => resetPiece(piece)}
                    className="btn btn-ghost btn-sm btn-icon"
                    title="Đặt lại vị trí và kích thước"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  {canDeletePiece(piece) && (
                    <button
                      type="button"
                      onClick={() => deletePiece(piece)}
                      className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                      title="Xóa khối này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded Fine Controls when Piece is Selected */}
              {isSelected && (
                <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-100 space-y-2 bg-slate-50/70 rounded-b-lg">
                  {/* Position X / Y */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="field-label field-label-sm">
                        <span>{isFreeform ? 'Vị trí ngang (px)' : 'Dịch ngang (px)'}</span>
                      </label>
                      <input
                        type="number"
                        step={10}
                        value={layout.dx ?? 0}
                        onChange={(e) =>
                          updatePieceLayout(piece, { dx: Number(e.target.value) || 0 })
                        }
                        className="field field-sm"
                      />
                    </div>
                    <div>
                      <label className="field-label field-label-sm">
                        <span>{isFreeform ? 'Vị trí dọc (px)' : 'Dịch dọc (px)'}</span>
                      </label>
                      <input
                        type="number"
                        step={10}
                        value={layout.dy ?? 0}
                        onChange={(e) =>
                          updatePieceLayout(piece, { dy: Number(e.target.value) || 0 })
                        }
                        className="field field-sm"
                      />
                    </div>
                  </div>

                  {/* Scale & FontSize */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="field-label field-label-sm">
                        <span>Tỉ lệ ({Math.round((layout.scale ?? 1) * 100)}%)</span>
                      </label>
                      <input
                        type="range"
                        min="0.5"
                        max="1.8"
                        step="0.05"
                        value={layout.scale ?? 1}
                        onChange={(e) =>
                          updatePieceLayout(piece, { scale: Number(e.target.value) })
                        }
                        className="w-full cursor-pointer accent-brand-600"
                      />
                    </div>
                    <div>
                      <label className="field-label field-label-sm">
                        <span>Cỡ chữ (px)</span>
                      </label>
                      <input
                        type="number"
                        min={12}
                        max={96}
                        step={2}
                        placeholder="Mặc định"
                        value={layout.fontSize ?? ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          updatePieceLayout(piece, {
                            fontSize: v === '' ? undefined : Number(v),
                          });
                        }}
                        className="field field-sm"
                      />
                    </div>
                  </div>

                  {/* Color Picker (16.7M text colors + 16.7M frame colors) */}
                  <LegoColorPicker
                    variant="inline"
                    textColor={layout.textColor}
                    frameColor={layout.frameColor}
                    theme={layout.theme}
                    onChange={(patch) => updatePieceLayout(piece, patch)}
                  />

                  {/* Cue / Beat Timing & Entrance Motion */}
                  {(() => {
                    const freeBlock = getFreeformBlock(piece);
                    const sceneSec = Math.max(2, Math.round((selectedScene.durationInFrames || 150) / 30));
                    if (freeBlock) {
                      const secMatch = freeBlock.at?.trim().match(/^@?\s*(\d+(?:\.\d+)?)\s*s$/i);
                      const sliderSec = secMatch ? Number.parseFloat(secMatch[1]) : 0;
                      return (
                        <div className="pt-1.5 border-t border-slate-200/70 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="field-label field-label-sm !mb-0">
                              <span>Lúc xuất hiện và chuyển động</span>
                            </span>
                            <span className="text-[13px] tabular-nums text-slate-700">
                              {freeBlock.at ? freeBlock.at : 'Tự động'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 items-center">
                            <input
                              type="range"
                              min={0}
                              max={Math.max(1, sceneSec - 1)}
                              step={0.5}
                              value={sliderSec}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                patchFreeformBlock(piece, (b) => {
                                  const next = { ...b };
                                  if (val <= 0) delete next.at;
                                  else next.at = `${val}s`;
                                  return next;
                                });
                              }}
                              className="w-full cursor-pointer accent-brand-600"
                              title="Kéo chọn giây xuất hiện trong cảnh"
                            />
                            <input
                              type="text"
                              placeholder="Từ khóa hoặc 2.5s"
                              value={freeBlock.at || ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                patchFreeformBlock(piece, (b) => {
                                  const next = { ...b };
                                  if (!raw.trim()) delete next.at;
                                  else next.at = raw;
                                  return next;
                                });
                              }}
                              className="field field-sm"
                              title="Gõ từ khóa trong lời thoại (ví dụ: bóng đèn) hoặc mốc giây (ví dụ: 2.5s)"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <Select size="sm"
                              aria-label="Hiệu ứng vào khối"
                              value={freeBlock.motion || 'pop'}
                              onChange={(e) =>
                                patchFreeformBlock(piece, (b) => ({
                                  ...b,
                                  motion: e.target.value as ComposedMotion,
                                }))
                              }
                             
                            >
                              <option value="pop">Bật nảy</option>
                              <option value="rise">Trồi lên</option>
                              <option value="slide">Trượt ngang</option>
                              <option value="draw">Vẽ nét</option>
                              <option value="type">Gõ chữ</option>
                              <option value="count">Đếm số</option>
                            </Select>
                            <Select size="sm"
                              aria-label="Hiệu ứng nhấn mạnh"
                              value={freeBlock.emphasis || 'none'}
                              onChange={(e) =>
                                patchFreeformBlock(piece, (b) => ({
                                  ...b,
                                  emphasis: e.target.value as ComposedEmphasis,
                                }))
                              }
                             
                            >
                              <option value="none">Không lặp</option>
                              <option value="pulse">Nhịp đập</option>
                              <option value="float">Lơ lửng</option>
                              <option value="shake">Rung nhấn</option>
                            </Select>
                          </div>
                        </div>
                      );
                    }

                    const delayVal = layout.enterDelaySec ?? 0;
                    return (
                      <div className="pt-1.5 border-t border-slate-200/70 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="field-label field-label-sm !mb-0">
                            <span>Lúc xuất hiện và hiệu ứng</span>
                          </span>
                          <span className="text-[13px] tabular-nums text-slate-700">
                            {delayVal > 0 ? `Sau ${formatSeconds(delayVal)}` : 'Ngay đầu cảnh'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 items-center">
                          <input
                            type="range"
                            min={0}
                            max={Math.max(1, sceneSec - 1)}
                            step={0.5}
                            value={delayVal}
                            onChange={(e) =>
                              updatePieceLayout(piece, {
                                enterDelaySec: Number(e.target.value) || undefined,
                              })
                            }
                            className="w-full cursor-pointer accent-brand-600"
                          />
                          <Select size="sm"
                            aria-label="Hiệu ứng khối mẫu"
                            value={layout.motionPreset || 'default'}
                            onChange={(e) =>
                              updatePieceLayout(piece, {
                                motionPreset: e.target.value as LegoMotionPreset,
                              })
                            }
                           
                          >
                            <option value="default">Mặc định mẫu</option>
                            <option value="pop">Bật nảy</option>
                            <option value="rise">Trồi lên</option>
                            <option value="slide">Trượt ngang</option>
                            <option value="pulse">Nhịp đập</option>
                            <option value="float">Lơ lửng</option>
                          </Select>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Quick Inline Text Edit */}
                  {piece.buildTextPatch && piece.textValue !== undefined && (
                    <div className="pt-1 border-t border-slate-200/70 space-y-1.5">
                      <div>
                        <label className="field-label field-label-sm">
                          {piece.id.startsWith('icon-') || piece.id.includes('__icon-')
                            ? 'Nhãn hiển thị'
                            : 'Nội dung khối'}
                        </label>
                        <input
                          type="text"
                          value={piece.textValue}
                          onChange={(e) => {
                            const patch = piece.buildTextPatch!(
                              e.target.value,
                              piece.subTextValue
                            );
                            updateSceneProperty((s: SceneData) => ({ ...s, ...patch }));
                          }}
                          className="field field-sm"
                        />
                      </div>

                      {piece.subTextValue !== undefined && (
                        <div>
                          <label className="field-label field-label-sm">
                            {piece.id.startsWith('icon-') || piece.id.includes('__icon-')
                              ? 'Tên biểu tượng (atom, lightning, dna, flask…)'
                              : 'Nội dung phụ hoặc công thức'}
                          </label>
                          <input
                            type="text"
                            value={piece.subTextValue}
                            onChange={(e) => {
                              const patch = piece.buildTextPatch!(
                                piece.textValue || '',
                                e.target.value
                              );
                              updateSceneProperty((s: SceneData) => ({ ...s, ...patch }));
                            }}
                            className="field field-sm"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
