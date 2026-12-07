import React from 'react';
import { AbsoluteFill, interpolate, spring } from 'remotion';
import type { BackdropPatternId, SceneTransitionId } from '../../types/stem';

export const BackdropPatternOverlay: React.FC<{
  pattern?: BackdropPatternId;
  light?: boolean;
}> = ({ pattern, light = false }) => {
  if (!pattern || pattern === 'none') return null;

  const lineColor = light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.11)';
  const strongLine = light ? 'rgba(37, 99, 235, 0.14)' : 'rgba(56, 189, 248, 0.16)';

  if (pattern === 'grid') {
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />
    );
  }

  if (pattern === 'dots') {
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backgroundImage: `radial-gradient(${light ? 'rgba(15, 23, 42, 0.16)' : 'rgba(226, 232, 240, 0.2)'} 1.6px, transparent 1.6px)`,
          backgroundSize: '36px 36px',
        }}
      />
    );
  }

  if (pattern === 'blueprint') {
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backgroundImage: `
            linear-gradient(to right, ${strongLine} 1.5px, transparent 1.5px),
            linear-gradient(to bottom, ${strongLine} 1.5px, transparent 1.5px),
            linear-gradient(to right, ${lineColor} 1px, transparent 1px),
            linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)
          `,
          backgroundSize: '192px 192px, 192px 192px, 32px 32px, 32px 32px',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 28,
            border: `1.5px dashed ${strongLine}`,
            borderRadius: 12,
          }}
        />
      </AbsoluteFill>
    );
  }

  if (pattern === 'ruled') {
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backgroundImage: `repeating-linear-gradient(to bottom, transparent, transparent 43px, ${lineColor} 43px, ${lineColor} 44px)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 112,
            width: 2,
            background: light ? 'rgba(244, 63, 94, 0.28)' : 'rgba(251, 113, 133, 0.22)',
          }}
        />
      </AbsoluteFill>
    );
  }

  if (pattern === 'chalk') {
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          backgroundImage: `
            radial-gradient(ellipse at 22% 28%, rgba(255,255,255,0.06) 0%, transparent 55%),
            radial-gradient(ellipse at 78% 72%, rgba(255,255,255,0.05) 0%, transparent 50%)
          `,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 24,
            border: `3px solid ${light ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.12)'}`,
            borderRadius: 16,
          }}
        />
      </AbsoluteFill>
    );
  }

  return null;
};

export function computeSceneTransitionStyle(
  transitionIn: SceneTransitionId | undefined,
  frame: number,
  fps: number
): React.CSSProperties {
  if (!transitionIn || transitionIn === 'none') return {};

  const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
  if (transitionIn === 'fade') {
    return {
      opacity: interpolate(frame, [0, 18], [0, 1], clamp),
    };
  }

  const p = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 110, mass: 0.85 },
  });

  switch (transitionIn) {
    case 'slide-left':
      return {
        opacity: interpolate(frame, [0, 10], [0, 1], clamp),
        transform: `translateX(${Math.round((1 - p) * 140)}px)`,
      };
    case 'slide-up':
      return {
        opacity: interpolate(frame, [0, 10], [0, 1], clamp),
        transform: `translateY(${Math.round((1 - p) * 110)}px)`,
      };
    case 'zoom':
      return {
        opacity: interpolate(frame, [0, 12], [0, 1], clamp),
        transform: `scale(${(0.86 + 0.14 * p).toFixed(4)})`,
      };
    case 'wipe': {
      const rightInset = Math.max(0, Math.min(100, Math.round((1 - p) * 100)));
      return {
        clipPath: rightInset > 0 ? `inset(0 ${rightInset}% 0 0)` : undefined,
      };
    }
    default:
      return {};
  }
}
