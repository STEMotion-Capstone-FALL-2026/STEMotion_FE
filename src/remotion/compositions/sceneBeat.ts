import { interpolate } from 'remotion';
import type { SceneBase } from '../../types/stem';

/** Reveal each item in reading order and hold the complete visual at the end. */
export function sceneBeat(frame: number, duration: number, index: number, count: number) {
  const time = duration <= 1 ? 1 : frame / (duration - 1);
  const phase = ((time - 0.04) / 0.8) * Math.max(1, count) - index;
  const progress = Math.max(0, Math.min(1, phase / 0.75));
  return progress * progress * (3 - 2 * progress);
}

/** Saved scenes without a motion version use the original linear fade. */
export function sceneReveal(
  frame: number,
  duration: number,
  version: SceneBase['motionVersion'],
  index: number,
  count: number,
  legacyFrames: [number, number],
) {
  if (version === 1) return sceneBeat(frame, duration, index, count);
  return interpolate(frame, legacyFrames, [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}
