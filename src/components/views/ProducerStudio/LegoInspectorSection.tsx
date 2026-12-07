import React, { useMemo, useState } from 'react';
import {
  Puzzle,
  Eye,
  EyeOff,
  RotateCcw,
  Plus,
  Sparkles,
  Trash2,
  Move,
  Maximize2,
  Type,
  Clock,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  ComposedBlock,
  ComposedEmphasis,
  ComposedMotion,
  LegoComponentLayout,
  LegoMotionPreset,
  LegoTheme,
  SceneData,
} from '../../../types/stem';
import {
  getSceneLegoPieces,
  createLegoBlockPreset,
  LEGO_BLOCK_PRESET_CATALOG,
  type LegoBlockPresetId,
  type LegoPieceDescriptor,
} from '../../../remotion/lego/catalog';

interface LegoInspectorSectionProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
}

const MAX_STAGE_ICONS = 6;
const MAX_COMPOSED_BLOCKS = 12;

const THEME_OPTIONS: { id: LegoTheme; label: string; dot: string }[] = [
  { id: 'cyan', label: 'Cyan', dot: 'bg-cyan-500' },
  { id: 'purple', label: 'Tím', dot: 'bg-purple-500' },
  { id: 'emerald', label: 'Lục', dot: 'bg-emerald-500' },
  { id: 'amber', label: 'Cam', dot: 'bg-amber-500' },
  { id: 'rose', label: 'Hồng', dot: 'bg-rose-500' },
  { id: 'slate', label: 'Xám', dot: 'bg-slate-500' },
];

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
          'theme' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, piece.id, {
                ...('theme' in patch ? { theme: patch.theme } : {}),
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
          'theme' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, piece.id, {
                ...('theme' in patch ? { theme: patch.theme } : {}),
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
    <div className="p-3 bg-gradient-to-br from-slate-50 to-blue-50/50 border border-blue-200 rounded-xl space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="font-bold text-slate-900 text-[11px] flex items-center gap-1.5">
          <Puzzle className="w-3.5 h-3.5 text-blue-600" />
          <span>Tách & Điều Chỉnh Khối Lego ({pieces.length})</span>
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsAddingBlock((v) => !v)}
            className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer shadow-2xs"
            title="Thêm một khối Lego tự do vào cảnh này"
          >
            <Plus className="w-3 h-3" />
            <span>Thêm Khối</span>
          </button>
        </div>
      </div>

      {/* Add Block Preset Drawer */}
      {isAddingBlock && (
        <div className="p-2 bg-white border border-emerald-200 rounded-lg space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
            <span>Chọn khối STEM muốn gắn thêm vào video:</span>
            <span className={isComposedFull ? 'text-amber-600' : 'text-slate-400'}>
              {composedBlockCount}/{MAX_COMPOSED_BLOCKS}
            </span>
          </div>
          {selectedScene.type === 'ILLUSTRATED_EXPLAINER' && (
            <button
              type="button"
              disabled={isStageIconsFull}
              title={
                isStageIconsFull
                  ? `Mỗi cảnh Minh họa hỗ trợ tối đa ${MAX_STAGE_ICONS} Icon Vệ tinh trên sân khấu`
                  : `Thêm Icon Vệ tinh vào sân khấu (${stageIconCount}/${MAX_STAGE_ICONS})`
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
              className={`w-full px-2 py-1.5 rounded border text-left text-[10px] font-bold transition-colors ${
                isStageIconsFull
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 cursor-pointer'
              }`}
            >
              {isStageIconsFull
                ? `✨ Icon Vệ tinh đã đạt tối đa (${stageIconCount}/${MAX_STAGE_ICONS})`
                : `✨ Thêm Icon Vệ tinh vào Sân khấu (${stageIconCount}/${MAX_STAGE_ICONS})`}
            </button>
          )}
          {isComposedFull && (
            <div className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
              Cảnh COMPOSED đã đạt tối đa {MAX_COMPOSED_BLOCKS}/{MAX_COMPOSED_BLOCKS} khối theo quy định máy chủ.
            </div>
          )}
          <div className="grid grid-cols-2 gap-1">
            {LEGO_BLOCK_PRESET_CATALOG.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={isComposedFull}
                onClick={() => handleAddPreset(item.id)}
                className={`px-2 py-1 rounded border text-left text-[10px] font-semibold transition-colors truncate ${
                  isComposedFull
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : 'bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 border-slate-200 cursor-pointer'
                }`}
                title={item.label}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* List of Lego Pieces in Current Scene */}
      <div className="space-y-1.5 max-h-80 overflow-y-auto pr-0.5 custom-scrollbar">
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
                  ? 'bg-white border-blue-500 shadow-sm ring-1 ring-blue-400/50'
                  : 'bg-white/80 border-slate-200 hover:border-blue-300'
              } ${hidden ? 'opacity-60' : ''}`}
            >
              {/* Piece Row Header */}
              <div className="flex items-center justify-between px-2 py-1.5 gap-1">
                <button
                  type="button"
                  onClick={() => onSelectLegoPiece?.(isSelected ? null : piece.id)}
                  className="flex-1 flex items-center gap-1.5 text-left min-w-0 cursor-pointer"
                >
                  {isSelected ? (
                    <ChevronDown className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="font-semibold text-[11px] text-slate-800 truncate">
                    {piece.label}
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updatePieceLayout(piece, { hidden: !hidden })}
                    className={`p-1 rounded transition-colors cursor-pointer ${
                      hidden
                        ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                    }`}
                    title={hidden ? 'Hiện lại khối này' : 'Ẩn khối này khỏi video'}
                  >
                    {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => resetPiece(piece)}
                    className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                    title="Đặt lại vị trí & kích thước mặc định"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>

                  {canDeletePiece(piece) && (
                    <button
                      type="button"
                      onClick={() => deletePiece(piece)}
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Xóa khối Lego này"
                    >
                      <Trash2 className="w-3 h-3" />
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
                      <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
                        <Move className="w-2.5 h-2.5 text-blue-500" />
                        <span>{isFreeform ? 'Tọa độ X (px):' : 'Dịch ngang ΔX (px):'}</span>
                      </label>
                      <input
                        type="number"
                        step={10}
                        value={layout.dx ?? 0}
                        onChange={(e) =>
                          updatePieceLayout(piece, { dx: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
                        <Move className="w-2.5 h-2.5 text-blue-500" />
                        <span>{isFreeform ? 'Tọa độ Y (px):' : 'Dịch dọc ΔY (px):'}</span>
                      </label>
                      <input
                        type="number"
                        step={10}
                        value={layout.dy ?? 0}
                        onChange={(e) =>
                          updatePieceLayout(piece, { dy: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-mono"
                      />
                    </div>
                  </div>

                  {/* Scale & FontSize */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
                        <Maximize2 className="w-2.5 h-2.5 text-indigo-500" />
                        <span>Tỉ lệ ({Math.round((layout.scale ?? 1) * 100)}%):</span>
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
                        className="w-full h-1.5 bg-indigo-200 rounded-lg accent-indigo-600 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 mb-0.5">
                        <Type className="w-2.5 h-2.5 text-blue-500" />
                        <span>Cỡ chữ riêng (px):</span>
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
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-mono"
                      />
                    </div>
                  </div>

                  {/* Theme Dots for All Lego Pieces (Frame + Inner Content) */}
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[10px] font-semibold text-slate-500">
                      Màu khung & nội dung:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePieceLayout(piece, { theme: undefined })}
                        title="Dùng màu mặc định theo Style chung của video"
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border cursor-pointer transition-colors ${
                          !layout.theme
                            ? 'bg-slate-800 text-white border-slate-800'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        Mặc định
                      </button>
                      {THEME_OPTIONS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            updatePieceLayout(piece, {
                              theme: layout.theme === t.id ? undefined : t.id,
                            })
                          }
                          title={`${t.label} (bấm lần nữa để về Mặc định)`}
                          className={`w-4 h-4 rounded-full ${t.dot} cursor-pointer transition-transform ${
                            layout.theme === t.id
                              ? 'ring-2 ring-slate-900 scale-125'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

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
                            <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-emerald-600" />
                              <span>Nhịp xuất hiện & Chuyển động:</span>
                            </span>
                            <span className="text-[10px] font-mono text-emerald-700 font-bold">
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
                              className="w-full h-1.5 bg-emerald-200 rounded-lg accent-emerald-600 cursor-pointer"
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
                              className="w-full px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono"
                              title="Gõ từ khóa trong lời thoại (VD: bóng đèn) hoặc mốc giây (VD: 2.5s)"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              aria-label="Hiệu ứng vào khối"
                              value={freeBlock.motion || 'pop'}
                              onChange={(e) =>
                                patchFreeformBlock(piece, (b) => ({
                                  ...b,
                                  motion: e.target.value as ComposedMotion,
                                }))
                              }
                              className="w-full p-1 bg-white border border-slate-200 rounded text-[10px] font-medium"
                            >
                              <option value="pop">Bật nảy (pop)</option>
                              <option value="rise">Trồi lên (rise)</option>
                              <option value="slide">Trượt ngang (slide)</option>
                              <option value="draw">Vẽ nét (draw)</option>
                              <option value="type">Gõ chữ (type)</option>
                              <option value="count">Đếm số (count)</option>
                            </select>
                            <select
                              aria-label="Hiệu ứng nhấn mạnh"
                              value={freeBlock.emphasis || 'none'}
                              onChange={(e) =>
                                patchFreeformBlock(piece, (b) => ({
                                  ...b,
                                  emphasis: e.target.value as ComposedEmphasis,
                                }))
                              }
                              className="w-full p-1 bg-white border border-slate-200 rounded text-[10px] font-medium"
                            >
                              <option value="none">Không lặp</option>
                              <option value="pulse">Nhịp đập (pulse)</option>
                              <option value="float">Lơ lửng (float)</option>
                              <option value="shake">Rung nhấn (shake)</option>
                            </select>
                          </div>
                        </div>
                      );
                    }

                    const delayVal = layout.enterDelaySec ?? 0;
                    return (
                      <div className="pt-1.5 border-t border-slate-200/70 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-600" />
                            <span>Hẹn giờ xuất hiện & Hiệu ứng:</span>
                          </span>
                          <span className="text-[10px] font-mono text-emerald-700 font-bold">
                            {delayVal > 0 ? `+${delayVal.toFixed(1)}s` : 'Ngay đầu cảnh'}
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
                            className="w-full h-1.5 bg-emerald-200 rounded-lg accent-emerald-600 cursor-pointer"
                          />
                          <select
                            aria-label="Hiệu ứng khối mẫu"
                            value={layout.motionPreset || 'default'}
                            onChange={(e) =>
                              updatePieceLayout(piece, {
                                motionPreset: e.target.value as LegoMotionPreset,
                              })
                            }
                            className="w-full p-1 bg-white border border-slate-200 rounded text-[10px] font-medium"
                          >
                            <option value="default">Mặc định mẫu</option>
                            <option value="pop">Bật nảy (Pop)</option>
                            <option value="rise">Trồi lên (Rise)</option>
                            <option value="slide">Trượt ngang (Slide)</option>
                            <option value="pulse">Nhịp đập (Pulse)</option>
                            <option value="float">Lơ lửng (Float)</option>
                          </select>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Quick Inline Text Edit */}
                  {piece.buildTextPatch && piece.textValue !== undefined && (
                    <div className="pt-1 border-t border-slate-200/70 space-y-1.5">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                          {piece.id.startsWith('icon-') || piece.id.includes('__icon-')
                            ? 'Nhãn hiển thị (VD: Electron, Nguyên tử):'
                            : 'Nội dung khối:'}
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
                          className="w-full px-2 py-1 bg-white border border-slate-200 focus:border-blue-500 rounded text-[11px] outline-hidden"
                        />
                      </div>

                      {piece.subTextValue !== undefined && (
                        <div>
                          <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                            {piece.id.startsWith('icon-') || piece.id.includes('__icon-')
                              ? 'Biểu tượng 3D (atom, lightning, dna, flask...):'
                              : 'Nội dung phụ / Công thức:'}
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
                            className="w-full px-2 py-1 bg-white border border-slate-200 focus:border-blue-500 rounded text-[11px] font-mono outline-hidden"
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
