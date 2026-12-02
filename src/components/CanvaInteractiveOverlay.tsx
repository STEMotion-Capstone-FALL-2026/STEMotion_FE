import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { ComposedBlock, LegoComponentLayout, LegoTheme, SceneData } from '../types/stem';
import {
  getSceneLegoPieces,
  createLegoBlockPreset,
  type LegoPieceDescriptor,
} from '../remotion/lego/catalog';
import {
  Edit3,
  Plus,
  Check,
  X,
  Sparkles,
  Type,
  Maximize2,
  Move,
  RotateCcw,
  EyeOff,
  Trash2,
  Layers,
  Puzzle,
  Palette,
  Lock,
} from 'lucide-react';

interface CanvaInteractiveOverlayProps {
  scene: SceneData;
  /** Original scene from the approved script so Reset restores the exact script-rendered state. */
  originalScene?: SceneData;
  updateSceneProperty?: (updater: (s: any) => any) => void;
  isPlaying: boolean;
  onPauseVideo: () => void;
  currentFrame?: number;
  stageContainerRef?: React.RefObject<HTMLDivElement | null>;
  /** Optional external header container above the video stage so the Lego toolbar never covers scene headlines. */
  toolbarHost?: HTMLDivElement | null;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
  disabled?: boolean;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragInteractionState {
  mode: 'move' | 'resize';
  piece: LegoPieceDescriptor;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  overlayWidth: number;
  overlayHeight: number;
  initialLayout: LegoComponentLayout;
  initialRect: { x: number; y: number; w: number; h: number };
  hasMoved: boolean;
}

const MAX_STAGE_ICONS = 6;
const MAX_COMPOSED_BLOCKS = 12;

const LEGO_THEMES: { id: LegoTheme; label: string; colorClass: string }[] = [
  { id: 'cyan', label: 'Cyan', colorClass: 'bg-cyan-500' },
  { id: 'purple', label: 'Tím', colorClass: 'bg-purple-500' },
  { id: 'emerald', label: 'Xanh lá', colorClass: 'bg-emerald-500' },
  { id: 'amber', label: 'Vàng cam', colorClass: 'bg-amber-500' },
  { id: 'rose', label: 'Hồng đỏ', colorClass: 'bg-rose-500' },
  { id: 'slate', label: 'Xám', colorClass: 'bg-slate-500' },
];

export const CanvaInteractiveOverlay: React.FC<CanvaInteractiveOverlayProps> = ({
  scene,
  originalScene,
  updateSceneProperty,
  isPlaying,
  onPauseVideo,
  currentFrame = 0,
  stageContainerRef,
  toolbarHost,
  activeLegoPieceId,
  onSelectLegoPiece,
  disabled = false,
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedId = activeLegoPieceId !== undefined ? activeLegoPieceId : internalSelectedId;

  const setSelectedId = useCallback(
    (id: string | null) => {
      setInternalSelectedId(id);
      onSelectLegoPiece?.(id);
    },
    [onSelectLegoPiece]
  );

  const [isEditingText, setIsEditingText] = useState(false);
  const [editPrimary, setEditPrimary] = useState('');
  const [editSecondary, setEditSecondary] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [measuredRects, setMeasuredRects] = useState<
    Record<string, { x: number; y: number; w: number; h: number }>
  >({});
  const [discoveredDomPieces, setDiscoveredDomPieces] = useState<
    Record<string, { label: string; kind: LegoPieceDescriptor['kind'] }>
  >({});
  const [dragState, setDragState] = useState<DragInteractionState | null>(null);

  const catalogPieces = useMemo(
    () => getSceneLegoPieces(scene, { currentFrame }),
    [scene, currentFrame]
  );

  // Merge catalog pieces with any dynamically rendered [data-lego-id] DOM nodes
  const pieces = useMemo(() => {
    const knownIds = new Set(catalogPieces.map((p) => p.id));
    const extras: LegoPieceDescriptor[] = [];
    for (const [id, meta] of Object.entries(discoveredDomPieces)) {
      if (!knownIds.has(id) && measuredRects[id]) {
        extras.push({
          id,
          label: meta.label || `Khối Lego (${id})`,
          kind: meta.kind || 'card',
          defaultRect: measuredRects[id],
        });
      }
    }
    return [...catalogPieces, ...extras];
  }, [catalogPieces, discoveredDomPieces, measuredRects]);

  const visiblePieces = useMemo(
    () =>
      pieces.filter((p) => {
        if (p.isComposedBlock && scene.type === 'COMPOSED') {
          return !scene.blocks[p.blockIndex!]?.hidden;
        }
        if (p.isExtraBlock) {
          return !scene.extraBlocks?.[p.blockIndex!]?.hidden;
        }
        return !scene.componentLayouts?.[p.id]?.hidden;
      }),
    [pieces, scene]
  );

  const selectedPiece = useMemo(
    () => visiblePieces.find((p) => p.id === selectedId) || null,
    [visiblePieces, selectedId]
  );

  // Measure real DOM bounding boxes of [data-lego-id] elements inside the Remotion Player
  const measureDomBoxes = useCallback(() => {
    const overlayEl = overlayRef.current;
    const rootEl = stageContainerRef?.current || overlayEl?.parentElement;
    if (!overlayEl || !rootEl) return;

    const overlayBox = overlayEl.getBoundingClientRect();
    if (overlayBox.width <= 0 || overlayBox.height <= 0) return;

    const scaleX = 1920 / overlayBox.width;
    const scaleY = 1080 / overlayBox.height;

    const nodes = rootEl.querySelectorAll<HTMLElement>('[data-lego-id]');
    const nextRects: Record<string, { x: number; y: number; w: number; h: number }> = {};
    const nextDiscovered: Record<string, { label: string; kind: LegoPieceDescriptor['kind'] }> = {};

    nodes.forEach((node) => {
      const id = node.getAttribute('data-lego-id');
      if (!id) return;
      const r = node.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      const x = (r.left - overlayBox.left) * scaleX;
      const y = (r.top - overlayBox.top) * scaleY;
      const w = r.width * scaleX;
      const h = r.height * scaleY;
      nextRects[id] = {
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(w),
        h: Math.round(h),
      };
      nextDiscovered[id] = {
        label: node.getAttribute('data-lego-label') || id,
        kind: (node.getAttribute('data-lego-kind') as LegoPieceDescriptor['kind']) || 'card',
      };
    });

    setMeasuredRects(nextRects);
    setDiscoveredDomPieces(nextDiscovered);
  }, [stageContainerRef]);

  useEffect(() => {
    if (isPlaying) return;
    const raf = requestAnimationFrame(measureDomBoxes);
    const timer = setTimeout(measureDomBoxes, 80);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [isPlaying, scene, currentFrame, measureDomBoxes]);

  useEffect(() => {
    window.addEventListener('resize', measureDomBoxes);
    return () => window.removeEventListener('resize', measureDomBoxes);
  }, [measureDomBoxes]);

  // Compute effective 1920x1080 rect for a Lego piece
  const getEffectiveRect = useCallback(
    (piece: LegoPieceDescriptor): { x: number; y: number; w: number; h: number } => {
      if (piece.isComposedBlock && scene.type === 'COMPOSED') {
        const block = scene.blocks[piece.blockIndex!];
        if (
          block &&
          typeof block.x === 'number' &&
          typeof block.y === 'number' &&
          typeof block.w === 'number' &&
          typeof block.h === 'number'
        ) {
          return { x: block.x, y: block.y, w: block.w, h: block.h };
        }
      }
      if (piece.isExtraBlock && scene.extraBlocks?.[piece.blockIndex!]) {
        const block = scene.extraBlocks[piece.blockIndex!];
        if (
          typeof block.x === 'number' &&
          typeof block.y === 'number' &&
          typeof block.w === 'number' &&
          typeof block.h === 'number'
        ) {
          return { x: block.x, y: block.y, w: block.w, h: block.h };
        }
      }

      const domRect = measuredRects[piece.id];
      if (domRect) {
        return domRect;
      }

      const layout = scene.componentLayouts?.[piece.id];
      const base = piece.defaultRect;
      if (!layout) return base;

      const scale = layout.scale ?? 1;
      const sx = (layout.scaleX ?? 1) * scale;
      const sy = (layout.scaleY ?? 1) * scale;
      const w = base.w * sx;
      const h = base.h * sy;
      const x = base.x + (layout.dx ?? 0) - (w - base.w) / 2;
      const y = base.y + (layout.dy ?? 0) - (h - base.h) / 2;
      return {
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(w),
        h: Math.round(h),
      };
    },
    [measuredRects, scene]
  );

  // Sort pieces by area descending so smaller inner pieces (icons, bullet points, options)
  // render on top of larger outer container cards and are always clickable first.
  const layeredVisiblePieces = useMemo(() => {
    return [...visiblePieces].sort((a, b) => {
      const ra = getEffectiveRect(a);
      const rb = getEffectiveRect(b);
      const areaA = ra.w * ra.h;
      const areaB = rb.w * rb.h;
      return areaB - areaA;
    });
  }, [visiblePieces, getEffectiveRect]);

  // Pointer drag / resize lifecycle
  useEffect(() => {
    if (!dragState || !updateSceneProperty) return;
    if (disabled) {
      setDragState(null);
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      const deltaScreenX = e.clientX - dragState.startClientX;
      const deltaScreenY = e.clientY - dragState.startClientY;
      if (Math.abs(deltaScreenX) < 2 && Math.abs(deltaScreenY) < 2 && !dragState.hasMoved) {
        return;
      }
      dragState.hasMoved = true;

      const dxCanvas = Math.round((deltaScreenX / dragState.overlayWidth) * 1920);
      const dyCanvas = Math.round((deltaScreenY / dragState.overlayHeight) * 1080);

      const { piece, mode, handle, initialLayout, initialRect } = dragState;

      // Case 1: Native COMPOSED block or Extra freeform block -> update x, y, w, h directly
      if (piece.isComposedBlock || piece.isExtraBlock) {
        let nextX = initialRect.x;
        let nextY = initialRect.y;
        let nextW = initialRect.w;
        let nextH = initialRect.h;

        if (mode === 'move') {
          nextX = Math.max(0, Math.min(1840, initialRect.x + dxCanvas));
          nextY = Math.max(0, Math.min(1020, initialRect.y + dyCanvas));
        } else if (mode === 'resize' && handle) {
          if (handle.includes('e')) nextW = Math.max(140, initialRect.w + dxCanvas);
          if (handle.includes('s')) nextH = Math.max(70, initialRect.h + dyCanvas);
          if (handle.includes('w')) {
            const proposedW = Math.max(140, initialRect.w - dxCanvas);
            nextX = initialRect.x + (initialRect.w - proposedW);
            nextW = proposedW;
          }
          if (handle.includes('n')) {
            const proposedH = Math.max(70, initialRect.h - dyCanvas);
            nextY = initialRect.y + (initialRect.h - proposedH);
            nextH = proposedH;
          }
        }

        updateSceneProperty((s: SceneData) => {
          if (piece.isComposedBlock && s.type === 'COMPOSED') {
            const nextBlocks = [...s.blocks];
            const idx = piece.blockIndex!;
            if (nextBlocks[idx]) {
              nextBlocks[idx] = {
                ...nextBlocks[idx],
                x: Math.round(nextX),
                y: Math.round(nextY),
                w: Math.round(nextW),
                h: Math.round(nextH),
              };
            }
            return { ...s, blocks: nextBlocks };
          }
          if (piece.isExtraBlock && s.extraBlocks) {
            const nextExtra = [...s.extraBlocks];
            const idx = piece.blockIndex!;
            if (nextExtra[idx]) {
              nextExtra[idx] = {
                ...nextExtra[idx],
                x: Math.round(nextX),
                y: Math.round(nextY),
                w: Math.round(nextW),
                h: Math.round(nextH),
              };
            }
            return { ...s, extraBlocks: nextExtra };
          }
          return s;
        });
        return;
      }

      // Case 2: Template sub-component -> update componentLayouts[piece.id]
      if (mode === 'move') {
        const nextDx = (initialLayout.dx ?? 0) + dxCanvas;
        const nextDy = (initialLayout.dy ?? 0) + dyCanvas;
        updateSceneProperty((s: SceneData) => ({
          ...s,
          componentLayouts: {
            ...(s.componentLayouts || {}),
            [piece.id]: {
              ...(s.componentLayouts?.[piece.id] || {}),
              dx: nextDx,
              dy: nextDy,
            },
          },
        }));
      } else if (mode === 'resize' && handle) {
        const baseW = Math.max(80, initialRect.w);
        const baseH = Math.max(50, initialRect.h);
        const startSx = initialLayout.scaleX ?? 1;
        const startSy = initialLayout.scaleY ?? 1;
        let factorX = 1;
        let factorY = 1;
        let shiftX = 0;
        let shiftY = 0;

        if (handle.includes('e')) {
          factorX = Math.max(0.35, Math.min(2.5, (baseW + dxCanvas) / baseW));
          shiftX = dxCanvas / 2;
        }
        if (handle.includes('w')) {
          factorX = Math.max(0.35, Math.min(2.5, (baseW - dxCanvas) / baseW));
          shiftX = dxCanvas / 2;
        }
        if (handle.includes('s')) {
          factorY = Math.max(0.35, Math.min(2.5, (baseH + dyCanvas) / baseH));
          shiftY = dyCanvas / 2;
        }
        if (handle.includes('n')) {
          factorY = Math.max(0.35, Math.min(2.5, (baseH - dyCanvas) / baseH));
          shiftY = dyCanvas / 2;
        }

        const nextScaleX = Number((startSx * factorX).toFixed(2));
        const nextScaleY = Number((startSy * factorY).toFixed(2));
        const nextDx = Math.round((initialLayout.dx ?? 0) + shiftX);
        const nextDy = Math.round((initialLayout.dy ?? 0) + shiftY);

        updateSceneProperty((s: SceneData) => ({
          ...s,
          componentLayouts: {
            ...(s.componentLayouts || {}),
            [piece.id]: {
              ...(s.componentLayouts?.[piece.id] || {}),
              dx: nextDx,
              dy: nextDy,
              scaleX: nextScaleX,
              scaleY: nextScaleY,
            },
          },
        }));
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
      setTimeout(measureDomBoxes, 40);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handlePointerUp);
    };
  }, [dragState, disabled, updateSceneProperty, measureDomBoxes]);

  // Every hook runs before the early return below: a hook after it would change the hook
  // count when playback starts and crash React (error #300, blank page).
  const canDeleteSelectedPiece = useMemo(() => {
    if (!selectedPiece) return false;
    if (selectedPiece.buildDeletePatch) return true;
    if (selectedPiece.isExtraBlock) return true;
    if (selectedPiece.isComposedBlock && scene.type === 'COMPOSED' && scene.blocks.length > 1) {
      return true;
    }
    if (
      scene.type === 'ILLUSTRATED_EXPLAINER' &&
      selectedPiece.id.startsWith('icon-') &&
      (scene.icons?.length || 0) > (scene.layout === 'exchange' || scene.layout === 'zoom' ? 2 : 1)
    ) {
      return true;
    }
    return false;
  }, [selectedPiece, scene]);

  const differsFromOriginalScript = useMemo(() => {
    if (!originalScene || originalScene.id !== scene.id || originalScene.type !== scene.type) {
      return false;
    }
    const stripTiming = (s: SceneData): Record<string, unknown> => {
      const { durationInFrames: _d, captionWords: _c, narrationAudioUrl: _a, ...rest } = s as any;
      if (rest.componentLayouts && Object.keys(rest.componentLayouts).length === 0) {
        delete rest.componentLayouts;
      }
      if (Array.isArray(rest.extraBlocks) && rest.extraBlocks.length === 0) {
        delete rest.extraBlocks;
      }
      return rest;
    };
    try {
      return JSON.stringify(stripTiming(scene)) !== JSON.stringify(stripTiming(originalScene));
    } catch {
      return false;
    }
  }, [scene, originalScene]);

  if (isPlaying || !updateSceneProperty) {
    return null;
  }

  const startDrag = (
    e: React.PointerEvent,
    piece: LegoPieceDescriptor,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ) => {
    if (disabled) return;
    e.stopPropagation();
    e.preventDefault();
    onPauseVideo();
    setSelectedId(piece.id);
    setShowAddMenu(false);

    const overlayEl = overlayRef.current;
    if (!overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();

    const currentLayout: LegoComponentLayout =
      scene.componentLayouts?.[piece.id] || { dx: 0, dy: 0, scale: 1, scaleX: 1, scaleY: 1 };

    setDragState({
      mode,
      piece,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      overlayWidth: rect.width || 1920,
      overlayHeight: rect.height || 1080,
      initialLayout: { ...currentLayout },
      initialRect: getEffectiveRect(piece),
      hasMoved: false,
    });
  };

  const handleOpenTextEdit = (piece: LegoPieceDescriptor) => {
    setEditPrimary(piece.textValue ?? '');
    setEditSecondary(piece.subTextValue ?? '');
    setIsEditingText(true);
  };

  const handleSaveTextEdit = () => {
    if (!selectedPiece?.buildTextPatch) {
      setIsEditingText(false);
      return;
    }
    const patch = selectedPiece.buildTextPatch(
      editPrimary,
      selectedPiece.subTextValue !== undefined ? editSecondary : undefined
    );
    updateSceneProperty((s: SceneData) => ({ ...s, ...patch }));
    setIsEditingText(false);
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
    return {
      ...(layouts || {}),
      [pieceId]: current,
    };
  };

  const updateSelectedPieceLayout = (patch: Partial<LegoComponentLayout>) => {
    if (!selectedPiece) return;

    if (selectedPiece.isComposedBlock && scene.type === 'COMPOSED') {
      const idx = selectedPiece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        const nextBlocks = [...s.blocks];
        if (nextBlocks[idx]) {
          nextBlocks[idx] = {
            ...nextBlocks[idx],
            ...(patch.scale !== undefined ? { scale: patch.scale } : {}),
            ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
            ...(patch.hidden !== undefined ? { hidden: patch.hidden } : {}),
          };
        }
        const nextLayouts =
          'theme' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, selectedPiece.id, {
                ...('theme' in patch ? { theme: patch.theme } : {}),
                ...(patch.zIndex !== undefined ? { zIndex: patch.zIndex } : {}),
              })
            : s.componentLayouts;
        return { ...s, blocks: nextBlocks, ...(nextLayouts ? { componentLayouts: nextLayouts } : {}) };
      });
      return;
    }

    if (selectedPiece.isExtraBlock) {
      const idx = selectedPiece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        const nextExtra = [...(s.extraBlocks || [])];
        if (nextExtra[idx]) {
          nextExtra[idx] = {
            ...nextExtra[idx],
            ...(patch.scale !== undefined ? { scale: patch.scale } : {}),
            ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
            ...(patch.hidden !== undefined ? { hidden: patch.hidden } : {}),
          };
        }
        const nextLayouts =
          'theme' in patch || patch.zIndex !== undefined
            ? applyLayoutPatch(s.componentLayouts, selectedPiece.id, {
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
      componentLayouts: applyLayoutPatch(s.componentLayouts, selectedPiece.id, patch),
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

  const resetSelectedPiece = () => {
    if (!selectedPiece) return;
    if (selectedPiece.isComposedBlock && scene.type === 'COMPOSED') {
      const idx = selectedPiece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        const nextBlocks = [...s.blocks];
        if (nextBlocks[idx]) {
          const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextBlocks[idx];
          nextBlocks[idx] = rest as ComposedBlock;
        }
        return { ...s, blocks: nextBlocks, componentLayouts: clearPieceLayouts(s.componentLayouts, selectedPiece.id) };
      });
      return;
    }
    if (selectedPiece.isExtraBlock) {
      const idx = selectedPiece.blockIndex!;
      updateSceneProperty((s: SceneData) => {
        const nextExtra = [...(s.extraBlocks || [])];
        if (nextExtra[idx]) {
          const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextExtra[idx];
          nextExtra[idx] = rest as ComposedBlock;
        }
        return { ...s, extraBlocks: nextExtra, componentLayouts: clearPieceLayouts(s.componentLayouts, selectedPiece.id) };
      });
      return;
    }
    updateSceneProperty((s: SceneData) => ({
      ...s,
      componentLayouts: clearPieceLayouts(s.componentLayouts, selectedPiece.id),
    }));
  };

  const stageIconCount = scene.type === 'ILLUSTRATED_EXPLAINER' ? (scene.icons?.length || 0) : 0;
  const isStageIconsFull = scene.type === 'ILLUSTRATED_EXPLAINER' && stageIconCount >= MAX_STAGE_ICONS;
  const minStageIcons =
    scene.type === 'ILLUSTRATED_EXPLAINER' &&
    (scene.layout === 'exchange' || scene.layout === 'zoom')
      ? 2
      : 1;
  const composedBlockCount = scene.type === 'COMPOSED' ? (scene.blocks?.length || 0) : 0;
  const isComposedFull = scene.type === 'COMPOSED' && composedBlockCount >= MAX_COMPOSED_BLOCKS;

  const deleteExtraOrComposedPiece = () => {
    if (!selectedPiece) return;
    if (selectedPiece.buildDeletePatch) {
      const patch = selectedPiece.buildDeletePatch();
      updateSceneProperty((s: SceneData) => ({
        ...s,
        ...patch,
        componentLayouts: clearPieceLayouts(s.componentLayouts, selectedPiece.id),
      }));
      setSelectedId(null);
      return;
    }
    if (
      scene.type === 'ILLUSTRATED_EXPLAINER' &&
      selectedPiece.id.startsWith('icon-') &&
      (scene.icons?.length || 0) > minStageIcons
    ) {
      const iconIdx = Number(selectedPiece.id.replace('icon-', ''));
      if (Number.isFinite(iconIdx)) {
        updateSceneProperty((s: SceneData) => {
          if (s.type !== 'ILLUSTRATED_EXPLAINER') return s;
          if ((s.icons?.length || 0) <= minStageIcons) return s;
          const nextIcons = (s.icons || []).filter((_, i) => i !== iconIdx);
          return { ...s, icons: nextIcons };
        });
        setSelectedId(null);
        return;
      }
    }
    if (selectedPiece.isExtraBlock) {
      const idx = selectedPiece.blockIndex!;
      updateSceneProperty((s: SceneData) => ({
        ...s,
        extraBlocks: (s.extraBlocks || []).filter((_, i) => i !== idx),
      }));
      setSelectedId(null);
      return;
    }
    if (selectedPiece.isComposedBlock && scene.type === 'COMPOSED') {
      const idx = selectedPiece.blockIndex!;
      if (scene.blocks.length <= 1) return;
      updateSceneProperty((s: SceneData) => {
        if (s.type !== 'COMPOSED') return s;
        return {
          ...s,
          blocks: s.blocks.filter((_, i) => i !== idx),
        };
      });
      setSelectedId(null);
    }
  };

  const handleAddStageIcon = () => {
    if (scene.type !== 'ILLUSTRATED_EXPLAINER' || isStageIconsFull) return;
    const nextIdx = scene.icons?.length || 0;
    const defaultIcons = ['atom', 'lightning', 'dna', 'flask', 'rocket', 'magnet'];
    const newIcon = {
      name: defaultIcons[nextIdx % defaultIcons.length],
      label: `Khái niệm #${nextIdx + 1}`,
    };
    updateSceneProperty((s: SceneData) => {
      if (s.type !== 'ILLUSTRATED_EXPLAINER') return s;
      if ((s.icons?.length || 0) >= MAX_STAGE_ICONS) return s;
      return {
        ...s,
        icons: [...(s.icons || []), newIcon],
      };
    });
    setShowAddMenu(false);
    setSelectedId(`icon-${nextIdx}`);
  };

  const handleAddLegoBlock = (
    preset: 'text' | 'formula' | 'number' | 'icon' | 'list' | 'guide'
  ) => {
    if (isComposedFull) return;
    const seed =
      (scene.type === 'COMPOSED' ? scene.blocks.length : scene.extraBlocks?.length || 0) + 1;
    const newBlock = createLegoBlockPreset(preset, seed);

    updateSceneProperty((s: SceneData) => {
      if (s.type === 'COMPOSED') {
        if ((s.blocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
        return {
          ...s,
          blocks: [...(s.blocks || []), newBlock],
        };
      }
      return {
        ...s,
        extraBlocks: [...(s.extraBlocks || []), newBlock],
      };
    });
    setShowAddMenu(false);
    setSelectedId(newBlock.id);
  };

  const hasComposedChanges =
    scene.type === 'COMPOSED' &&
    (scene.blocks || []).some(
      (b) =>
        b.id.startsWith('lego_') ||
        b.x !== undefined ||
        b.y !== undefined ||
        b.w !== undefined ||
        b.h !== undefined ||
        b.scale !== undefined ||
        b.fontSize !== undefined ||
        b.hidden
    );

  const canResetAll =
    Object.keys(scene.componentLayouts || {}).length > 0 ||
    (scene.extraBlocks && scene.extraBlocks.length > 0) ||
    hasComposedChanges ||
    differsFromOriginalScript;

  const handleResetAllLayouts = () => {
    updateSceneProperty((s: SceneData) => {
      if (originalScene && originalScene.id === s.id && originalScene.type === s.type) {
        const cloned: SceneData = JSON.parse(JSON.stringify(originalScene));
        const restored: any = {
          ...cloned,
          durationInFrames: s.durationInFrames,
          ...(s.captionWords !== undefined ? { captionWords: s.captionWords } : {}),
          ...(s.narrationAudioUrl !== undefined ? { narrationAudioUrl: s.narrationAudioUrl } : {}),
          componentLayouts: {},
          extraBlocks: [],
        };
        if (restored.type === 'COMPOSED' && Array.isArray(restored.blocks)) {
          restored.blocks = restored.blocks.map((b: ComposedBlock) => {
            const { x, y, w, h, scale, fontSize, hidden, ...rest } = b;
            return rest as ComposedBlock;
          });
        }
        return restored as SceneData;
      }
      if (s.type === 'COMPOSED') {
        const originalBlocks = (s.blocks || []).filter((b) => !b.id.startsWith('lego_'));
        const keptBlocks = originalBlocks.length > 0 ? originalBlocks : (s.blocks || []).slice(0, 1);
        const resetBlocks = keptBlocks.map((b) => {
          const { x, y, w, h, scale, fontSize, hidden, ...rest } = b;
          return rest as ComposedBlock;
        });
        return {
          ...s,
          blocks: resetBlocks,
          componentLayouts: {},
          extraBlocks: [],
        };
      }
      return {
        ...s,
        componentLayouts: {},
        extraBlocks: [],
      };
    });
    setSelectedId(null);
  };

  const selectedLayout: LegoComponentLayout = selectedPiece
    ? selectedPiece.isComposedBlock && scene.type === 'COMPOSED'
      ? {
          ...(scene.componentLayouts?.[selectedPiece.id] || {}),
          scale: scene.blocks[selectedPiece.blockIndex!]?.scale ?? scene.componentLayouts?.[selectedPiece.id]?.scale ?? 1,
          fontSize: scene.blocks[selectedPiece.blockIndex!]?.fontSize ?? scene.componentLayouts?.[selectedPiece.id]?.fontSize,
        }
      : selectedPiece.isExtraBlock
      ? {
          ...(scene.componentLayouts?.[selectedPiece.id] || {}),
          scale: scene.extraBlocks?.[selectedPiece.blockIndex!]?.scale ?? scene.componentLayouts?.[selectedPiece.id]?.scale ?? 1,
          fontSize: scene.extraBlocks?.[selectedPiece.blockIndex!]?.fontSize ?? scene.componentLayouts?.[selectedPiece.id]?.fontSize,
        }
      : scene.componentLayouts?.[selectedPiece.id] || {}
    : {};

  const curScale = selectedLayout.scale ?? 1;
  const curFontSize = selectedLayout.fontSize ?? ((scene as any).customFontSize || 30);

  const isIconPiece = Boolean(
    selectedPiece &&
      (selectedPiece.id.startsWith('icon-') ||
        selectedPiece.id.includes('__icon-') ||
        (selectedPiece.kind === 'diagram' && selectedPiece.subTextValue !== undefined))
  );

  const topLegoBar = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={
        toolbarHost
          ? 'flex flex-nowrap items-center justify-between gap-2 w-full min-w-0'
          : 'absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-40'
      }
    >
      <div
        className={`flex items-center gap-1.5 min-w-0 overflow-hidden pointer-events-auto rounded-lg px-2 py-0.5 ${
          toolbarHost
            ? disabled
              ? 'bg-amber-950/50 border border-amber-500/40 text-amber-200'
              : 'bg-slate-900/90 border border-blue-500/35'
            : disabled
            ? 'bg-slate-950/90 border border-amber-500/40 text-amber-200 px-2.5 py-1 rounded-xl backdrop-blur-md shadow-xl'
            : 'bg-slate-950/90 border border-blue-500/40 px-2.5 py-1 rounded-xl backdrop-blur-md shadow-xl'
        }`}
      >
        {disabled ? <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" /> : <Puzzle className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
        <span className="text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0">
          {disabled ? `Chỉ đọc (${visiblePieces.length} khối)` : `Lego Mode (${visiblePieces.length} khối độc lập)`}
        </span>
        <span className="text-[10px] text-slate-400 hidden lg:inline truncate min-w-0">
          {disabled
            ? ''
            : '• Kéo từng khối để di chuyển, kéo góc co giãn, đúp chuột sửa nội dung'}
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
                    onClick={handleAddStageIcon}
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
                {[
                  { id: 'text', label: '📝 Thẻ Ghi chú / Giải thích' },
                  { id: 'formula', label: '∑ Công thức Toán / KaTeX' },
                  { id: 'number', label: '🔢 Chỉ số Khoa học Nổi bật' },
                  { id: 'icon', label: '⚛️ Biểu tượng STEM Tự do' },
                  { id: 'list', label: '📋 Danh sách Ý chính' },
                  { id: 'guide', label: '🦉 Trợ giảng Cú Mèo (Guide)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isComposedFull}
                    onClick={() => handleAddLegoBlock(item.id as any)}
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
              onClick={handleResetAllLayouts}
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

  return (
    <div
      ref={overlayRef}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          setSelectedId(null);
          setIsEditingText(false);
          setShowAddMenu(false);
        }
      }}
      className="absolute inset-0 z-20 pointer-events-auto select-none overflow-hidden"
    >
      {/* Top Lego Studio Bar: portaled above the video stage when toolbarHost is provided */}
      {toolbarHost ? createPortal(topLegoBar, toolbarHost) : topLegoBar}

      {/* Interactive Bounding Boxes for Every Lego Piece (Sorted Largest -> Smallest so inner pieces sit on top) */}
      {layeredVisiblePieces.map((piece, orderIdx) => {
        const rect = getEffectiveRect(piece);
        const isSelected = selectedId === piece.id;
        const leftPct = (rect.x / 1920) * 100;
        const topPct = (rect.y / 1080) * 100;
        const widthPct = (rect.w / 1920) * 100;
        const heightPct = (rect.h / 1080) * 100;

        const borderAccent = piece.isExtraBlock
          ? 'border-emerald-400 ring-emerald-500'
          : piece.isComposedBlock
          ? 'border-indigo-400 ring-indigo-500'
          : 'border-blue-400 ring-blue-500';

        // Smaller pieces get higher zIndex than larger container pieces
        const dynamicZIndex = isSelected ? 35 : 20 + Math.min(14, orderIdx);

        return (
          <div
            key={piece.id}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              zIndex: dynamicZIndex,
            }}
            onPointerDown={(e) => {
              if (disabled) {
                e.stopPropagation();
                setSelectedId(piece.id);
                return;
              }
              startDrag(e, piece, 'move');
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (disabled) return;
              setSelectedId(piece.id);
              if (piece.buildTextPatch) {
                handleOpenTextEdit(piece);
              }
            }}
            className={`absolute rounded-xl transition-shadow ${disabled ? 'cursor-pointer' : 'cursor-move'} group ${
              isSelected
                ? `ring-2 ${borderAccent} bg-blue-500/10 shadow-[0_0_25px_rgba(59,130,246,0.25)]`
                : 'border border-dashed border-blue-400/35 hover:border-solid hover:ring-2 hover:ring-blue-400/90 hover:bg-blue-500/10'
            }`}
          >
            {/* Hover / Active Piece Badge */}
            <div
              className={`absolute -top-6 left-0 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold whitespace-nowrap flex items-center gap-1 pointer-events-none transition-opacity ${
                isSelected
                  ? 'opacity-100 bg-blue-600 text-white shadow-md'
                  : 'opacity-0 group-hover:opacity-100 bg-slate-900/95 text-blue-300 border border-blue-500/50 shadow-md'
              }`}
            >
              {disabled ? <Lock className="w-2.5 h-2.5 text-amber-300" /> : <Move className="w-2.5 h-2.5" />}
              <span>{piece.label}</span>
              {(scene.componentLayouts?.[piece.id]?.dx ||
                scene.componentLayouts?.[piece.id]?.dy) && (
                <span className="opacity-80">
                  ({scene.componentLayouts?.[piece.id]?.dx ?? 0},
                  {scene.componentLayouts?.[piece.id]?.dy ?? 0})
                </span>
              )}
            </div>

            {/* 8-Point Resize Handles when Selected */}
            {isSelected && !disabled && (
              <>
                {(
                  [
                    { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                    { h: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                    { h: 'e', cls: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
                    { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                    { h: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                    { h: 'w', cls: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
                  ] as { h: ResizeHandle; cls: string }[]
                ).map(({ h, cls }) => (
                  <div
                    key={h}
                    onPointerDown={(e) => startDrag(e, piece, 'resize', h)}
                    className={`absolute w-3 h-3 bg-white border-2 border-blue-600 rounded-xs shadow-md z-40 hover:scale-125 transition-transform ${cls}`}
                  />
                ))}
              </>
            )}
          </div>
        );
      })}

      {/* Floating Inspector Toolbar for the Selected Lego Piece */}
      {selectedPiece && !dragState?.hasMoved && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[96%] bg-slate-950/95 border border-blue-500/60 rounded-2xl shadow-2xl px-3 py-2 flex flex-wrap items-center gap-2 text-xs text-white z-40 backdrop-blur-md"
        >
          {/* Piece Name */}
          <div className="flex items-center gap-1.5 pr-2 border-r border-slate-800">
            <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="font-bold text-blue-300 text-[11px] max-w-[180px] truncate">
              {selectedPiece.label}
            </span>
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
                  onClick={() => handleOpenTextEdit(selectedPiece)}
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
              onClick={() =>
                updateSelectedPieceLayout({ fontSize: Math.max(12, curFontSize - 2) })
              }
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Giảm cỡ chữ khối này (-2px)"
            >
              -
            </button>
            <span className="font-mono text-[11px] text-blue-300 px-1 min-w-[38px] text-center">
              {curFontSize}px
            </span>
            <button
              type="button"
              onClick={() =>
                updateSelectedPieceLayout({ fontSize: Math.min(96, curFontSize + 2) })
              }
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
              onClick={() =>
                updateSelectedPieceLayout({
                  scale: Number(Math.max(0.4, curScale - 0.08).toFixed(2)),
                })
              }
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
              onClick={() =>
                updateSelectedPieceLayout({
                  scale: Number(Math.min(2.2, curScale + 0.08).toFixed(2)),
                })
              }
              className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
              title="Phóng to khối (+8%)"
            >
              +
            </button>
          </div>

          {/* Theme Color Dots (for All Lego Pieces: Frame + Content) */}
          <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
            <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
            <button
              type="button"
              onClick={() => updateSelectedPieceLayout({ theme: undefined })}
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
                  updateSelectedPieceLayout({
                    theme: selectedLayout.theme === t.id ? undefined : t.id,
                  })
                }
                title={`Đổi màu khung & nội dung: ${t.label} (bấm lần nữa để về Mặc định)`}
                className={`w-4 h-4 rounded-full ${t.colorClass} cursor-pointer transition-transform ${
                  selectedLayout.theme === t.id
                    ? 'ring-2 ring-white scale-125'
                    : 'opacity-70 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {/* Reset / Hide / Delete */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={resetSelectedPiece}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] flex items-center gap-1 cursor-pointer"
              title="Đặt lại vị trí & kích thước mặc định cho khối này"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Đặt lại</span>
            </button>

            <button
              type="button"
              onClick={() => {
                updateSelectedPieceLayout({ hidden: true });
                setSelectedId(null);
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-600/30 text-slate-300 hover:text-amber-300 cursor-pointer"
              title="Ẩn khối Lego này khỏi video"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>

            {canDeleteSelectedPiece && (
              <button
                type="button"
                onClick={deleteExtraOrComposedPiece}
                className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer"
                title="Xóa khối Lego này"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="p-1 text-slate-400 hover:text-white cursor-pointer ml-1"
            title="Đóng thanh công cụ"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modal Sửa Nội Dung Trực Tiếp Trên Canvas */}
      {isEditingText && selectedPiece && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-50"
        >
          <div className="w-full max-w-lg bg-slate-900 border-2 border-blue-500 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-400" />
                <span className="font-bold text-sm text-white">
                  Chỉnh sửa: {selectedPiece.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingText(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono uppercase text-slate-400 block mb-1">
                  {isIconPiece ? 'Tên Nhãn Hiển Thị (VD: Electron, Nguyên tử, Năng lượng)' : 'Nội dung chính'}
                </label>
                {editPrimary.includes('\n') || editPrimary.length > 80 ? (
                  <textarea
                    rows={4}
                    value={editPrimary}
                    onChange={(e) => setEditPrimary(e.target.value)}
                    autoFocus
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden"
                  />
                ) : (
                  <input
                    type="text"
                    value={editPrimary}
                    onChange={(e) => setEditPrimary(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveTextEdit();
                      if (e.key === 'Escape') setIsEditingText(false);
                    }}
                    autoFocus
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden"
                  />
                )}
              </div>

              {selectedPiece.subTextValue !== undefined && (
                <div>
                  <label className="text-[11px] font-mono uppercase text-slate-400 block mb-1">
                    {isIconPiece
                      ? 'Mã Biểu Tượng 3D (Icon Name)'
                      : 'Nội dung phụ / Công thức / Ghi chú (mỗi dòng 1 ý nếu là danh sách)'}
                  </label>
                  {isIconPiece ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editSecondary}
                        onChange={(e) => setEditSecondary(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2 text-xs text-white outline-hidden font-mono"
                      />
                      <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto p-1.5 bg-slate-950/80 rounded-xl border border-slate-800">
                        {[
                          { id: 'atom', label: '⚛️ Nguyên tử (atom)' },
                          { id: 'lightning', label: '⚡ Điện / Năng lượng (lightning)' },
                          { id: 'dna', label: '🧬 ADN (dna)' },
                          { id: 'cell', label: '🦠 Tế bào (cell)' },
                          { id: 'flask', label: '🧪 Bình thí nghiệm (flask)' },
                          { id: 'microscope', label: '🔬 Kính hiển vi (microscope)' },
                          { id: 'telescope', label: '🔭 Kính thiên văn (telescope)' },
                          { id: 'rocket', label: '🚀 Tên lửa (rocket)' },
                          { id: 'planet', label: '🪐 Hành tinh (planet)' },
                          { id: 'sun', label: '☀️ Mặt trời (sun)' },
                          { id: 'magnet', label: '🧲 Nam châm (magnet)' },
                          { id: 'battery', label: '🔋 Pin (battery)' },
                          { id: 'wave', label: '🌊 Sóng (wave)' },
                          { id: 'lightbulb', label: '💡 Ý tưởng (lightbulb)' },
                          { id: 'gear', label: '⚙️ Cơ khí (gear)' },
                          { id: 'cpu', label: '💻 Vi xử lý (cpu)' },
                          { id: 'function', label: 'ƒ Hàm số (function)' },
                          { id: 'graph', label: '📈 Đồ thị (graph)' },
                          { id: 'prism', label: '🔺 Lăng kính (prism)' },
                          { id: 'fire', label: '🔥 Nhiệt / Lửa (fire)' },
                          { id: 'water', label: '💧 Nước (water)' },
                        ].map((ic) => (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => setEditSecondary(ic.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors ${
                              editSecondary === ic.id
                                ? 'bg-blue-600 text-white font-bold'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {ic.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <textarea
                      rows={3}
                      value={editSecondary}
                      onChange={(e) => setEditSecondary(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden font-mono"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingText(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveTextEdit}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-500/30"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu Thay Đổi</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
