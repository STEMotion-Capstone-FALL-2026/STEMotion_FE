/** Reveal each item in reading order and hold the complete visual at the end. */
export function sceneBeat(frame: number, duration: number, index: number, count: number) {
  const time = duration <= 1 ? 1 : frame / (duration - 1);
  const phase = ((time - 0.04) / 0.8) * Math.max(1, count) - index;
  const progress = Math.max(0, Math.min(1, phase / 0.75));
  return progress * progress * (3 - 2 * progress);
}
