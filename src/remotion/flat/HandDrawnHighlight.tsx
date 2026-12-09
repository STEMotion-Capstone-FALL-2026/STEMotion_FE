import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { evolvePath } from '@remotion/paths';
import { useLegoScene } from '../lego/LegoBlock';
import { getSceneDirector } from './sceneDirector';

interface HandDrawnHighlightProps {
  kind?: 'underline' | 'oval';
  color?: string;
  startFrame?: number;
  drawFrames?: number;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Hand-drawn neon chalk/highlighter stroke animated with `@remotion/paths` (`evolvePath`).
 * Automatically disabled when Producer sets `focusMode: 'off'` in Scene Director.
 */
export const HandDrawnHighlight: React.FC<HandDrawnHighlightProps> = ({
  kind = 'underline',
  color = '#fbbf24',
  startFrame = 18,
  drawFrames = 22,
  width = 240,
  height = 16,
  className = '',
}) => {
  const frame = useCurrentFrame();
  const { scene } = useLegoScene();
  const focusMode = getSceneDirector(scene).focusMode || 'auto';

  const progress = interpolate(
    frame,
    [startFrame, startFrame + Math.max(8, drawFrames)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const primaryPath = useMemo(() => {
    if (kind === 'oval') {
      const rx = width * 0.46;
      const ry = height * 0.42;
      const cx = width * 0.5;
      const cy = height * 0.5;
      return `M ${cx - rx * 0.85} ${cy - ry * 0.55} C ${cx - rx * 0.2} ${cy - ry * 1.15}, ${cx + rx * 1.05} ${cy - ry * 0.9}, ${cx + rx * 0.96} ${cy + ry * 0.1} C ${cx + rx * 0.88} ${cy + ry * 1.05}, ${cx - rx * 0.95} ${cy + ry * 1.08}, ${cx - rx * 0.96} ${cy - ry * 0.15} C ${cx - rx * 0.97} ${cy - ry * 0.78}, ${cx - rx * 0.45} ${cy - ry * 0.95}, ${cx + rx * 0.15} ${cy - ry * 0.85}`;
    }
    return `M 4 ${(height * 0.58).toFixed(1)} Q ${(width * 0.48).toFixed(1)} ${(height * 0.22).toFixed(1)} ${(width - 4).toFixed(1)} ${(height * 0.52).toFixed(1)}`;
  }, [kind, width, height]);

  const accentStrokePath = useMemo(() => {
    if (kind !== 'underline') return null;
    return `M ${(width * 0.14).toFixed(1)} ${(height * 0.86).toFixed(1)} Q ${(width * 0.55).toFixed(1)} ${(height * 0.64).toFixed(1)} ${(width * 0.88).toFixed(1)} ${(height * 0.82).toFixed(1)}`;
  }, [kind, width, height]);

  const evolvedPrimary = useMemo(() => {
    try {
      return evolvePath(progress, primaryPath);
    } catch {
      return { strokeDasharray: 'none', strokeDashoffset: 0 };
    }
  }, [progress, primaryPath]);

  const secondaryProgress = interpolate(progress, [0.45, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const evolvedSecondary = useMemo(() => {
    if (!accentStrokePath) return null;
    try {
      return evolvePath(secondaryProgress, accentStrokePath);
    } catch {
      return { strokeDasharray: 'none', strokeDashoffset: 0 };
    }
  }, [secondaryProgress, accentStrokePath]);

  if (focusMode === 'off' || progress <= 0.01) {
    return null;
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      data-hand-highlight={kind}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-visible ${className}`}
    >
      <path
        d={primaryPath}
        fill="none"
        stroke={color}
        strokeWidth={focusMode === 'spotlight' ? 5.5 : 4}
        strokeLinecap="round"
        opacity={0.25}
        strokeDasharray={evolvedPrimary.strokeDasharray}
        strokeDashoffset={evolvedPrimary.strokeDashoffset}
      />
      <path
        d={primaryPath}
        fill="none"
        stroke={color}
        strokeWidth={focusMode === 'spotlight' ? 3 : 2.4}
        strokeLinecap="round"
        opacity={0.92}
        strokeDasharray={evolvedPrimary.strokeDasharray}
        strokeDashoffset={evolvedPrimary.strokeDashoffset}
      />
      {accentStrokePath && evolvedSecondary && secondaryProgress > 0.01 && (
        <path
          d={accentStrokePath}
          fill="none"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          opacity={0.72}
          strokeDasharray={evolvedSecondary.strokeDasharray}
          strokeDashoffset={evolvedSecondary.strokeDashoffset}
        />
      )}
    </svg>
  );
};
