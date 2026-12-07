import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { LegoComponentLayout, SceneData } from '../types/stem';
import {
  getSceneLegoPieces,
  createLegoBlockPreset,
  type LegoBlockPresetId,
  type LegoPieceDescriptor,
} from '../remotion/lego/catalog';
import { Move, Lock } from 'lucide-react';
import {
  MAX_STAGE_ICONS,
  MAX_COMPOSED_BLOCKS,
  clearPieceLayouts,
  patchPieceLayoutInScene,
  resetPieceInScene,
  resetAllLayoutsInScene,
  getSelectedPieceLayout,
  hasComposedLayoutChanges,
} from './canva/legoPatchHelpers';
import { computeSnapPosition, type SnapGuideLine } from './canva/snapHelpers';
import { LegoTopBar } from './canva/LegoTopBar';
import { LegoFloatingToolbar } from './canva/LegoFloatingToolbar';
import { LegoTextEditModal } from './canva/LegoTextEditModal';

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
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);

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
      const siblingRects = visiblePieces
        .filter((p) => p.id !== piece.id)
        .map((p) => getEffectiveRect(p));

      // Case 1: Native COMPOSED block or Extra freeform block -> update x, y, w, h directly
      if (piece.isComposedBlock || piece.isExtraBlock) {
        let nextX = initialRect.x;
        let nextY = initialRect.y;
        let nextW = initialRect.w;
        let nextH = initialRect.h;

        if (mode === 'move') {
          const rawX = Math.max(0, Math.min(1840, initialRect.x + dxCanvas));
          const rawY = Math.max(0, Math.min(1020, initialRect.y + dyCanvas));
          if (e.altKey) {
            nextX = rawX;
            nextY = rawY;
            setSnapGuides([]);
          } else {
            const snapped = computeSnapPosition(
              { x: rawX, y: rawY, w: initialRect.w, h: initialRect.h },
              siblingRects
            );
            nextX = Math.max(0, Math.min(1840, snapped.x));
            nextY = Math.max(0, Math.min(1020, snapped.y));
            setSnapGuides(snapped.guides);
          }
        } else if (mode === 'resize' && handle) {
          setSnapGuides([]);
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
        let nextDx = (initialLayout.dx ?? 0) + dxCanvas;
        let nextDy = (initialLayout.dy ?? 0) + dyCanvas;
        if (e.altKey) {
          setSnapGuides([]);
        } else {
          const snapped = computeSnapPosition(
            {
              x: initialRect.x + dxCanvas,
              y: initialRect.y + dyCanvas,
              w: initialRect.w,
              h: initialRect.h,
            },
            siblingRects
          );
          nextDx += snapped.snappedDx;
          nextDy += snapped.snappedDy;
          setSnapGuides(snapped.guides);
        }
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
        setSnapGuides([]);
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
      setSnapGuides([]);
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
  }, [dragState, disabled, updateSceneProperty, measureDomBoxes, visiblePieces, getEffectiveRect]);

  // Keyboard shortcuts for selected piece (Arrow nudge, Escape deselect, Delete/Backspace)
  useEffect(() => {
    if (isPlaying || disabled || !selectedPiece || !updateSceneProperty || isEditingText) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedId(null);
        return;
      }

      const step = e.shiftKey ? 20 : 4;
      let moveX = 0;
      let moveY = 0;
      if (e.key === 'ArrowLeft') moveX = -step;
      else if (e.key === 'ArrowRight') moveX = step;
      else if (e.key === 'ArrowUp') moveY = -step;
      else if (e.key === 'ArrowDown') moveY = step;

      if (moveX !== 0 || moveY !== 0) {
        e.preventDefault();
        const curRect = getEffectiveRect(selectedPiece);
        if (selectedPiece.isComposedBlock || selectedPiece.isExtraBlock) {
          const nx = Math.max(0, Math.min(1840, curRect.x + moveX));
          const ny = Math.max(0, Math.min(1020, curRect.y + moveY));
          updateSceneProperty((s: SceneData) => {
            if (selectedPiece.isComposedBlock && s.type === 'COMPOSED') {
              const nextBlocks = [...s.blocks];
              const idx = selectedPiece.blockIndex!;
              if (nextBlocks[idx]) {
                nextBlocks[idx] = { ...nextBlocks[idx], x: nx, y: ny, w: curRect.w, h: curRect.h };
              }
              return { ...s, blocks: nextBlocks };
            }
            if (selectedPiece.isExtraBlock && s.extraBlocks) {
              const nextExtra = [...s.extraBlocks];
              const idx = selectedPiece.blockIndex!;
              if (nextExtra[idx]) {
                nextExtra[idx] = { ...nextExtra[idx], x: nx, y: ny, w: curRect.w, h: curRect.h };
              }
              return { ...s, extraBlocks: nextExtra };
            }
            return s;
          });
        } else {
          updateSceneProperty((s: SceneData) => {
            const prev = s.componentLayouts?.[selectedPiece.id] || {};
            return {
              ...s,
              componentLayouts: {
                ...(s.componentLayouts || {}),
                [selectedPiece.id]: {
                  ...prev,
                  dx: (prev.dx ?? 0) + moveX,
                  dy: (prev.dy ?? 0) + moveY,
                },
              },
            };
          });
        }
        setTimeout(measureDomBoxes, 40);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPlaying,
    disabled,
    selectedPiece,
    updateSceneProperty,
    isEditingText,
    setSelectedId,
    getEffectiveRect,
    measureDomBoxes,
  ]);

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

  const updateSelectedPieceLayout = (patch: Partial<LegoComponentLayout>) => {
    if (!selectedPiece) return;
    updateSceneProperty((s: SceneData) => patchPieceLayoutInScene(s, selectedPiece, patch));
  };

  const resetSelectedPiece = () => {
    if (!selectedPiece) return;
    updateSceneProperty((s: SceneData) => resetPieceInScene(s, selectedPiece));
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

  const handleAddLegoBlock = (preset: LegoBlockPresetId) => {
    const currentCount = scene.type === 'COMPOSED' ? (scene.blocks?.length || 0) : (scene.extraBlocks?.length || 0);
    if (currentCount >= MAX_COMPOSED_BLOCKS) return;
    const seed = currentCount + 1;
    const newBlock = createLegoBlockPreset(preset, seed);

    updateSceneProperty((s: SceneData) => {
      if (s.type === 'COMPOSED') {
        if ((s.blocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
        return {
          ...s,
          blocks: [...(s.blocks || []), newBlock],
        };
      }
      if ((s.extraBlocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
      return {
        ...s,
        extraBlocks: [...(s.extraBlocks || []), newBlock],
      };
    });
    setShowAddMenu(false);
    setSelectedId(newBlock.id);
  };

  const canDuplicateSelected = Boolean(
    selectedPiece &&
      (selectedPiece.isComposedBlock || selectedPiece.isExtraBlock) &&
      (scene.type === 'COMPOSED'
        ? (scene.blocks?.length || 0) < MAX_COMPOSED_BLOCKS
        : (scene.extraBlocks?.length || 0) < MAX_COMPOSED_BLOCKS)
  );

  const handleDuplicateSelectedPiece = () => {
    if (!selectedPiece || !canDuplicateSelected) return;
    const dupSuffix = `${Date.now().toString(36).slice(-4)}`;
    let createdId: string | null = null;

    updateSceneProperty((s: SceneData) => {
      if (selectedPiece.isComposedBlock && s.type === 'COMPOSED') {
        if ((s.blocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
        const src = s.blocks[selectedPiece.blockIndex!];
        if (!src) return s;
        const rect = getEffectiveRect(selectedPiece);
        const newId = `${src.id}_copy_${dupSuffix}`;
        createdId = newId;
        const copy = {
          ...JSON.parse(JSON.stringify(src)),
          id: newId,
          x: Math.min(1760, rect.x + 36),
          y: Math.min(960, rect.y + 36),
          w: rect.w,
          h: rect.h,
        };
        return { ...s, blocks: [...s.blocks, copy] };
      }
      if (selectedPiece.isExtraBlock && s.extraBlocks) {
        if ((s.extraBlocks?.length || 0) >= MAX_COMPOSED_BLOCKS) return s;
        const src = s.extraBlocks[selectedPiece.blockIndex!];
        if (!src) return s;
        const rect = getEffectiveRect(selectedPiece);
        const newId = `${src.id}_copy_${dupSuffix}`;
        createdId = newId;
        const copy = {
          ...JSON.parse(JSON.stringify(src)),
          id: newId,
          x: Math.min(1760, rect.x + 36),
          y: Math.min(960, rect.y + 36),
          w: rect.w,
          h: rect.h,
        };
        return { ...s, extraBlocks: [...s.extraBlocks, copy] };
      }
      return s;
    });

    if (createdId) {
      setSelectedId(createdId);
    }
  };

  const handleAlignSelectedCenter = (axis: 'h' | 'v') => {
    if (!selectedPiece) return;
    const rect = getEffectiveRect(selectedPiece);
    const deltaX = Math.round(960 - (rect.x + rect.w / 2));
    const deltaY = Math.round(540 - (rect.y + rect.h / 2));

    if (selectedPiece.isComposedBlock || selectedPiece.isExtraBlock) {
      updateSceneProperty((s: SceneData) => {
        if (selectedPiece.isComposedBlock && s.type === 'COMPOSED') {
          const nextBlocks = [...s.blocks];
          const idx = selectedPiece.blockIndex!;
          if (nextBlocks[idx]) {
            nextBlocks[idx] = {
              ...nextBlocks[idx],
              x: axis === 'h' ? Math.round(960 - rect.w / 2) : rect.x,
              y: axis === 'v' ? Math.round(540 - rect.h / 2) : rect.y,
              w: rect.w,
              h: rect.h,
            };
          }
          return { ...s, blocks: nextBlocks };
        }
        if (selectedPiece.isExtraBlock && s.extraBlocks) {
          const nextExtra = [...s.extraBlocks];
          const idx = selectedPiece.blockIndex!;
          if (nextExtra[idx]) {
            nextExtra[idx] = {
              ...nextExtra[idx],
              x: axis === 'h' ? Math.round(960 - rect.w / 2) : rect.x,
              y: axis === 'v' ? Math.round(540 - rect.h / 2) : rect.y,
              w: rect.w,
              h: rect.h,
            };
          }
          return { ...s, extraBlocks: nextExtra };
        }
        return s;
      });
    } else {
      updateSceneProperty((s: SceneData) => {
        const prev = s.componentLayouts?.[selectedPiece.id] || {};
        return {
          ...s,
          componentLayouts: {
            ...(s.componentLayouts || {}),
            [selectedPiece.id]: {
              ...prev,
              ...(axis === 'h' ? { dx: (prev.dx ?? 0) + deltaX } : {}),
              ...(axis === 'v' ? { dy: (prev.dy ?? 0) + deltaY } : {}),
            },
          },
        };
      });
    }
    setTimeout(measureDomBoxes, 40);
  };

  const canResetAll =
    Object.keys(scene.componentLayouts || {}).length > 0 ||
    (scene.extraBlocks && scene.extraBlocks.length > 0) ||
    hasComposedLayoutChanges(scene) ||
    differsFromOriginalScript;

  const handleResetAllLayouts = () => {
    updateSceneProperty((s: SceneData) => resetAllLayoutsInScene(s, originalScene));
    setSelectedId(null);
  };

  const selectedLayout = getSelectedPieceLayout(scene, selectedPiece);
  const curScale = selectedLayout.scale ?? 1;
  const curFontSize = selectedLayout.fontSize ?? ((scene as any).customFontSize || 30);

  const isIconPiece = Boolean(
    selectedPiece &&
      (selectedPiece.id.startsWith('icon-') ||
        selectedPiece.id.includes('__icon-') ||
        (selectedPiece.kind === 'diagram' && selectedPiece.subTextValue !== undefined))
  );

  const topLegoBar = (
    <LegoTopBar
      scene={scene}
      visibleCount={visiblePieces.length}
      disabled={disabled}
      hasToolbarHost={Boolean(toolbarHost)}
      showAddMenu={showAddMenu}
      setShowAddMenu={setShowAddMenu}
      stageIconCount={stageIconCount}
      isStageIconsFull={isStageIconsFull}
      composedBlockCount={composedBlockCount}
      isComposedFull={isComposedFull}
      canResetAll={canResetAll}
      onAddStageIcon={handleAddStageIcon}
      onAddLegoBlock={handleAddLegoBlock}
      onResetAllLayouts={handleResetAllLayouts}
    />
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

      {/* Magnetic Alignment Snap Guides while Dragging */}
      {snapGuides.map((g, idx) => {
        const isCenter = g.kind === 'center';
        const colorCls = isCenter
          ? 'bg-fuchsia-400 shadow-[0_0_10px_rgba(232,121,249,0.9)]'
          : g.kind === 'sibling'
          ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]'
          : 'bg-amber-400/80';
        return g.orientation === 'vertical' ? (
          <div
            key={`v-${g.position}-${idx}`}
            style={{ left: `${(g.position / 1920) * 100}%` }}
            className={`absolute top-0 bottom-0 w-[1.5px] pointer-events-none z-40 ${colorCls}`}
          />
        ) : (
          <div
            key={`h-${g.position}-${idx}`}
            style={{ top: `${(g.position / 1080) * 100}%` }}
            className={`absolute left-0 right-0 h-[1.5px] pointer-events-none z-40 ${colorCls}`}
          />
        );
      })}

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
        <LegoFloatingToolbar
          selectedPiece={selectedPiece}
          selectedLayout={selectedLayout}
          curFontSize={curFontSize}
          curScale={curScale}
          disabled={disabled}
          canDelete={canDeleteSelectedPiece}
          canDuplicate={canDuplicateSelected}
          onOpenTextEdit={handleOpenTextEdit}
          onUpdateLayout={updateSelectedPieceLayout}
          onAlignCenterH={() => handleAlignSelectedCenter('h')}
          onAlignCenterV={() => handleAlignSelectedCenter('v')}
          onDuplicatePiece={handleDuplicateSelectedPiece}
          onResetPiece={resetSelectedPiece}
          onHidePiece={() => {
            updateSelectedPieceLayout({ hidden: true });
            setSelectedId(null);
          }}
          onDeletePiece={deleteExtraOrComposedPiece}
          onClose={() => setSelectedId(null)}
        />
      )}

      {/* Modal Sửa Nội Dung Trực Tiếp Trên Canvas */}
      {isEditingText && selectedPiece && (
        <LegoTextEditModal
          selectedPiece={selectedPiece}
          isIconPiece={isIconPiece}
          editPrimary={editPrimary}
          setEditPrimary={setEditPrimary}
          editSecondary={editSecondary}
          setEditSecondary={setEditSecondary}
          onSave={handleSaveTextEdit}
          onClose={() => setIsEditingText(false)}
        />
      )}
    </div>
  );
};
