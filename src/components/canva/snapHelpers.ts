export interface CanvasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SnapGuideLine {
  orientation: 'vertical' | 'horizontal';
  /** Position in 1920x1080 canvas coordinates */
  position: number;
  kind: 'center' | 'margin' | 'sibling';
}

export interface SnapResult {
  x: number;
  y: number;
  snappedDx: number;
  snappedDy: number;
  guides: SnapGuideLine[];
}

const CANVAS_W = 1920;
const CANVAS_H = 1080;
const SAFE_MARGIN_X = 96;
const SAFE_MARGIN_Y = 72;

/**
 * Computes magnetic alignment snapping on the 1920x1080 video stage against
 * canvas centers (960, 540), safe margins, and sibling Lego block edges/centers.
 */
export function computeSnapPosition(
  proposed: CanvasRect,
  siblings: CanvasRect[],
  threshold = 14
): SnapResult {
  let bestDx = 0;
  let minAbsX = threshold + 1;
  let vGuide: SnapGuideLine | null = null;

  let bestDy = 0;
  let minAbsY = threshold + 1;
  let hGuide: SnapGuideLine | null = null;

  const propLeft = proposed.x;
  const propCenterX = proposed.x + proposed.w / 2;
  const propRight = proposed.x + proposed.w;

  const propTop = proposed.y;
  const propCenterY = proposed.y + proposed.h / 2;
  const propBottom = proposed.y + proposed.h;

  const xTargets: { pos: number; kind: SnapGuideLine['kind'] }[] = [
    { pos: CANVAS_W / 2, kind: 'center' },
    { pos: SAFE_MARGIN_X, kind: 'margin' },
    { pos: CANVAS_W - SAFE_MARGIN_X, kind: 'margin' },
  ];

  const yTargets: { pos: number; kind: SnapGuideLine['kind'] }[] = [
    { pos: CANVAS_H / 2, kind: 'center' },
    { pos: SAFE_MARGIN_Y, kind: 'margin' },
    { pos: CANVAS_H - SAFE_MARGIN_Y, kind: 'margin' },
  ];

  for (const sib of siblings) {
    xTargets.push(
      { pos: sib.x, kind: 'sibling' },
      { pos: sib.x + sib.w / 2, kind: 'sibling' },
      { pos: sib.x + sib.w, kind: 'sibling' }
    );
    yTargets.push(
      { pos: sib.y, kind: 'sibling' },
      { pos: sib.y + sib.h / 2, kind: 'sibling' },
      { pos: sib.y + sib.h, kind: 'sibling' }
    );
  }

  for (const target of xTargets) {
    const candidates = [
      target.pos - propCenterX,
      target.pos - propLeft,
      target.pos - propRight,
    ];
    for (const delta of candidates) {
      const dist = Math.abs(delta);
      if (dist <= threshold && dist < minAbsX) {
        minAbsX = dist;
        bestDx = Math.round(delta);
        vGuide = { orientation: 'vertical', position: Math.round(target.pos), kind: target.kind };
      }
    }
  }

  for (const target of yTargets) {
    const candidates = [
      target.pos - propCenterY,
      target.pos - propTop,
      target.pos - propBottom,
    ];
    for (const delta of candidates) {
      const dist = Math.abs(delta);
      if (dist <= threshold && dist < minAbsY) {
        minAbsY = dist;
        bestDy = Math.round(delta);
        hGuide = { orientation: 'horizontal', position: Math.round(target.pos), kind: target.kind };
      }
    }
  }

  const guides: SnapGuideLine[] = [];
  if (vGuide) guides.push(vGuide);
  if (hGuide) guides.push(hGuide);

  return {
    x: Math.round(proposed.x + bestDx),
    y: Math.round(proposed.y + bestDy),
    snappedDx: bestDx,
    snappedDy: bestDy,
    guides,
  };
}
