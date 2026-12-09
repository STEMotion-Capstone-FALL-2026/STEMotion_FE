import type { ComposedBlock, LegoComponentLayout, LegoTheme, SceneData } from '../../types/stem';
import type { LegoPieceDescriptor } from '../../remotion/lego/catalog';

export const MAX_STAGE_ICONS = 6;
export const MAX_COMPOSED_BLOCKS = 12;

export const LEGO_THEMES: { id: LegoTheme; label: string; colorClass: string }[] = [
  { id: 'cyan', label: 'Cyan', colorClass: 'bg-cyan-500' },
  { id: 'purple', label: 'Tím', colorClass: 'bg-purple-500' },
  { id: 'emerald', label: 'Xanh lá', colorClass: 'bg-emerald-500' },
  { id: 'amber', label: 'Vàng cam', colorClass: 'bg-amber-500' },
  { id: 'rose', label: 'Hồng đỏ', colorClass: 'bg-rose-500' },
  { id: 'slate', label: 'Xám', colorClass: 'bg-slate-500' },
];

export const STEM_ICON_PRESETS: { id: string; label: string }[] = [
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
];

export function applyLayoutPatch(
  layouts: Record<string, LegoComponentLayout> | undefined,
  pieceId: string,
  patch: Partial<LegoComponentLayout>
): Record<string, LegoComponentLayout> {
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
}

export function clearPieceLayouts(
  layouts: Record<string, LegoComponentLayout> | undefined,
  pieceId: string
): Record<string, LegoComponentLayout> {
  const next = { ...(layouts || {}) };
  delete next[pieceId];
  const prefix = `${pieceId}__`;
  Object.keys(next).forEach((k) => {
    if (k.startsWith(prefix)) delete next[k];
  });
  return next;
}

export function patchPieceLayoutInScene(
  s: SceneData,
  piece: LegoPieceDescriptor,
  patch: Partial<LegoComponentLayout>
): SceneData {
  if (piece.isComposedBlock && s.type === 'COMPOSED') {
    const idx = piece.blockIndex!;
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
      'theme' in patch || 'textColor' in patch || 'frameColor' in patch || patch.zIndex !== undefined
        ? applyLayoutPatch(s.componentLayouts, piece.id, {
            ...('theme' in patch ? { theme: patch.theme } : {}),
            ...('textColor' in patch ? { textColor: patch.textColor } : {}),
            ...('frameColor' in patch ? { frameColor: patch.frameColor } : {}),
            ...(patch.zIndex !== undefined ? { zIndex: patch.zIndex } : {}),
          })
        : s.componentLayouts;
    return { ...s, blocks: nextBlocks, ...(nextLayouts ? { componentLayouts: nextLayouts } : {}) };
  }

  if (piece.isExtraBlock) {
    const idx = piece.blockIndex!;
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
      'theme' in patch || 'textColor' in patch || 'frameColor' in patch || patch.zIndex !== undefined
        ? applyLayoutPatch(s.componentLayouts, piece.id, {
            ...('theme' in patch ? { theme: patch.theme } : {}),
            ...('textColor' in patch ? { textColor: patch.textColor } : {}),
            ...('frameColor' in patch ? { frameColor: patch.frameColor } : {}),
            ...(patch.zIndex !== undefined ? { zIndex: patch.zIndex } : {}),
          })
        : s.componentLayouts;
    return { ...s, extraBlocks: nextExtra, ...(nextLayouts ? { componentLayouts: nextLayouts } : {}) };
  }

  return {
    ...s,
    componentLayouts: applyLayoutPatch(s.componentLayouts, piece.id, patch),
  };
}

export function resetPieceInScene(s: SceneData, piece: LegoPieceDescriptor): SceneData {
  if (piece.isComposedBlock && s.type === 'COMPOSED') {
    const idx = piece.blockIndex!;
    const nextBlocks = [...s.blocks];
    if (nextBlocks[idx]) {
      const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextBlocks[idx];
      nextBlocks[idx] = rest as ComposedBlock;
    }
    return { ...s, blocks: nextBlocks, componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id) };
  }
  if (piece.isExtraBlock) {
    const idx = piece.blockIndex!;
    const nextExtra = [...(s.extraBlocks || [])];
    if (nextExtra[idx]) {
      const { x, y, w, h, scale, fontSize, hidden, ...rest } = nextExtra[idx];
      nextExtra[idx] = rest as ComposedBlock;
    }
    return { ...s, extraBlocks: nextExtra, componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id) };
  }
  return {
    ...s,
    componentLayouts: clearPieceLayouts(s.componentLayouts, piece.id),
  };
}

export function resetAllLayoutsInScene(s: SceneData, originalScene?: SceneData): SceneData {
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
}

export function getSelectedPieceLayout(scene: SceneData, selectedPiece: LegoPieceDescriptor | null): LegoComponentLayout {
  if (!selectedPiece) return {};
  if (selectedPiece.isComposedBlock && scene.type === 'COMPOSED') {
    return {
      ...(scene.componentLayouts?.[selectedPiece.id] || {}),
      scale: scene.blocks[selectedPiece.blockIndex!]?.scale ?? scene.componentLayouts?.[selectedPiece.id]?.scale ?? 1,
      fontSize: scene.blocks[selectedPiece.blockIndex!]?.fontSize ?? scene.componentLayouts?.[selectedPiece.id]?.fontSize,
    };
  }
  if (selectedPiece.isExtraBlock) {
    return {
      ...(scene.componentLayouts?.[selectedPiece.id] || {}),
      scale: scene.extraBlocks?.[selectedPiece.blockIndex!]?.scale ?? scene.componentLayouts?.[selectedPiece.id]?.scale ?? 1,
      fontSize:
        scene.extraBlocks?.[selectedPiece.blockIndex!]?.fontSize ?? scene.componentLayouts?.[selectedPiece.id]?.fontSize,
    };
  }
  return scene.componentLayouts?.[selectedPiece.id] || {};
}

export function hasComposedLayoutChanges(scene: SceneData): boolean {
  return (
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
    )
  );
}
