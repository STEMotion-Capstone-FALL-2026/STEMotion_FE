import type { SceneData } from '../types/stem';

/**
 * Clip length in whole seconds, computed from the scenes being shown.
 *
 * Mirrors the backend rule (ScriptService.durationSeconds): sum of durationInFrames divided by
 * fps (30 when unset), rounded. Studio headers, the timeline and the dashboard card all use this
 * so an edited duration reads the same everywhere instead of a cached project value.
 */
export const scenesDurationSeconds = (
  scenes: Pick<SceneData, 'durationInFrames'>[] | undefined,
  fps?: number | null
): number => {
  const rate = fps && fps > 0 ? fps : 30;
  const frames = (scenes ?? []).reduce((sum, scene) => sum + (Number(scene.durationInFrames) || 0), 0);
  return Math.round(frames / rate);
};
