import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { SceneData } from '@/types/stem';
import { paletteFor } from '../flat/theme';
import type { VisualThemeId } from '../flat/variation';

interface LessonProgressBarProps {
  scenes: SceneData[];
  theme: VisualThemeId;
}

/**
 * Unobtrusive 4px segmented lesson progress bar along the bottom edge of the
 * 1920x1080 frame. Shows completed scenes, active scene fill, and remaining
 * scenes without interfering with captions (which sit 64px above the bottom).
 */
export const LessonProgressBar: React.FC<LessonProgressBarProps> = ({ scenes, theme }) => {
  const frame = useCurrentFrame();
  const palette = paletteFor('space', 0, theme);
  const isLight = palette.light;

  const segments = useMemo(() => {
    let cursor = 0;
    return scenes.map((sc) => {
      const dur = Math.max(1, sc.durationInFrames || 150);
      const seg = { id: sc.id, start: cursor, duration: dur, end: cursor + dur };
      cursor += dur;
      return seg;
    });
  }, [scenes]);

  const totalFrames = segments.length > 0 ? segments[segments.length - 1].end : 1;
  if (segments.length <= 1 || totalFrames <= 0) return null;

  const trackBg = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.16)';
  const fillBg =
    theme === 'cyber'
      ? 'linear-gradient(90deg, #22d3ee, #4ade80)'
      : theme === 'emerald'
      ? 'linear-gradient(90deg, #34d399, #fde047)'
      : theme === 'sunset'
      ? 'linear-gradient(90deg, #fb923c, #fb7185)'
      : theme === 'blueprint'
      ? 'linear-gradient(90deg, #38bdf8, #facc15)'
      : theme === 'notebook' || theme === 'daylight'
      ? 'linear-gradient(90deg, #4f46e5, #06b6d4)'
      : 'linear-gradient(90deg, #60a5fa, #c084fc)';

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'flex-end',
        pointerEvents: 'none',
        zIndex: 35,
      }}
    >
      <div
        aria-label="Tiến độ bài học"
        style={{
          width: '100%',
          padding: '0 24px 8px',
          display: 'flex',
          gap: 5,
          alignItems: 'center',
        }}
      >
        {segments.map((seg) => {
          const pct =
            frame >= seg.end
              ? 100
              : frame <= seg.start
              ? 0
              : ((frame - seg.start) / seg.duration) * 100;
          const isActive = frame >= seg.start && frame < seg.end;
          return (
            <div
              key={seg.id}
              style={{
                flexGrow: seg.duration,
                flexBasis: 0,
                height: isActive ? 5 : 3.5,
                borderRadius: 999,
                background: trackBg,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`,
                  height: '100%',
                  background: fillBg,
                  borderRadius: 999,
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
