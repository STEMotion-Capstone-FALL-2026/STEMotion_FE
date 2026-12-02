import { interpolate } from 'remotion';
import type { SceneBase } from '../../types/stem';

/** Reveal each item in reading order with a crisp ~1s transition and hold the complete visual at the end. */
export function sceneBeat(frame: number, duration: number, index: number, count: number) {
  if (duration <= 1) return 1;
  const safeCount = Math.max(1, count);
  const slotFrames = (duration * 0.8) / safeCount;
  const startFrame = duration * 0.04 + index * slotFrames;
  const revealFrames = Math.max(6, Math.min(32, slotFrames * 0.75));
  const progress = Math.max(0, Math.min(1, (frame - startFrame) / revealFrames));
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
