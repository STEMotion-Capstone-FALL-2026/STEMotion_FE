import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneCaptionStyle } from '../../types/stem';
import { captionAt, groupCaptionLines, isCaptionWords, type CaptionWord } from './cues';
import { FLAT_FONT } from '../flat/theme';
import { useVisualTheme } from '../flat/variation';

/**
 * Captions for one scene, timed word by word from Whisper. The word being
 * spoken is highlighted. Supports per-scene caption styles (default, karaoke-pill,
 * cinema-bar, top-banner, hidden) with smooth 4-frame line entrance.
 */
export const CaptionTrack: React.FC<{
  words?: CaptionWord[];
  styleMode?: SceneCaptionStyle;
}> = ({ words, styleMode = 'default' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = useMemo(() => (isCaptionWords(words) ? groupCaptionLines(words) : []), [words]);
  const visualTheme = useVisualTheme();
  const notebook = visualTheme === 'notebook';
  const daylight = visualTheme === 'daylight';
  const lightTheme = notebook || daylight;
  const currentSec = frame / Math.max(1, fps);
  const cue = captionAt(lines, currentSec);

  if (styleMode === 'hidden' || !cue) return null;

  const lineAgeFrames = Math.max(0, (currentSec - (cue.line.start - 0.15)) * Math.max(1, fps));
  const lineEnter = interpolate(lineAgeFrames, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isTop = styleMode === 'top-banner';
  const isCinema = styleMode === 'cinema-bar';
  const isKaraoke = styleMode === 'karaoke-pill';

  const containerStyle: React.CSSProperties = isCinema
    ? {
        marginBottom: 0,
        width: '100%',
        maxWidth: '100%',
        padding: '18px 132px 34px',
        background: lightTheme
          ? 'linear-gradient(to top, rgba(255, 253, 247, 0.96) 0%, rgba(255, 253, 247, 0.84) 75%, transparent 100%)'
          : 'linear-gradient(to top, rgba(2, 6, 23, 0.92) 0%, rgba(2, 6, 23, 0.72) 70%, transparent 100%)',
        color: lightTheme ? '#0f172a' : '#F8FAFC',
        fontFamily: FLAT_FONT,
        fontSize: 40,
        fontWeight: 600,
        lineHeight: 1.35,
        textAlign: 'center',
        letterSpacing: 0.3,
        textShadow: lightTheme ? undefined : '0 2px 12px rgba(0, 0, 0, 0.85)',
        opacity: lineEnter,
        transform: `translateY(${Math.round((1 - lineEnter) * 6)}px)`,
      }
    : isKaraoke
    ? {
        marginBottom: 42,
        maxWidth: '72%',
        padding: '14px 28px',
        borderRadius: 999,
        background: daylight
          ? 'rgba(255, 255, 255, 0.94)'
          : notebook
          ? '#fffdf7'
          : 'rgba(15, 23, 42, 0.88)',
        color: lightTheme ? '#0f172a' : '#E2E8F0',
        border: notebook
          ? '3px solid #1c1917'
          : daylight
          ? '2px solid rgba(99, 102, 241, 0.45)'
          : '2px solid rgba(56, 189, 248, 0.45)',
        fontFamily: FLAT_FONT,
        fontSize: 42,
        fontWeight: 700,
        lineHeight: 1.3,
        textAlign: 'center',
        boxShadow: notebook
          ? '6px 6px 0 #1c1917'
          : daylight
          ? '0 10px 28px rgba(15, 23, 42, 0.14)'
          : '0 12px 36px rgba(6, 182, 212, 0.28)',
        opacity: lineEnter,
        transform: `translateY(${Math.round((1 - lineEnter) * 6)}px)`,
      }
    : {
        marginTop: isTop ? 14 : undefined,
        marginBottom: isTop ? undefined : 42,
        maxWidth: '72%',
        padding: isTop ? '10px 24px' : '12px 26px',
        borderRadius: 18,
        background: notebook
          ? '#fffdf7'
          : daylight
          ? 'rgba(255, 255, 255, 0.94)'
          : 'rgba(15, 23, 42, 0.82)',
        color: notebook ? '#1c1917' : daylight ? '#0f172a' : '#F8FAFC',
        border: notebook
          ? '3px solid #1c1917'
          : daylight
          ? '1.5px solid rgba(99, 102, 241, 0.28)'
          : isTop
          ? '1px solid rgba(148, 163, 184, 0.3)'
          : '1px solid rgba(255, 255, 255, 0.12)',
        fontFamily: FLAT_FONT,
        fontSize: isTop ? 38 : 42,
        fontWeight: 600,
        lineHeight: 1.3,
        textAlign: 'center',
        letterSpacing: 0.2,
        textShadow: lightTheme ? undefined : '0 2px 8px rgba(0, 0, 0, 0.45)',
        boxShadow: notebook
          ? '6px 6px 0 #1c1917'
          : daylight
          ? '0 10px 26px rgba(15, 23, 42, 0.12)'
          : '0 10px 30px rgba(0, 0, 0, 0.28)',
        opacity: lineEnter,
        transform: `translateY(${Math.round((1 - lineEnter) * 6)}px)`,
      };

  return (
    <AbsoluteFill
      style={{
        justifyContent: isTop ? 'flex-start' : 'flex-end',
        alignItems: 'center',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div style={containerStyle}>
        {cue.line.words.map((word, i) => {
          const active = i === cue.activeIndex;
          const style: React.CSSProperties = isKaraoke
            ? {
                display: 'inline-block',
                padding: '2px 8px',
                borderRadius: 10,
                background: active
                  ? lightTheme
                    ? 'linear-gradient(90deg, #4f46e5, #0ea5e9)'
                    : 'linear-gradient(90deg, #22d3ee, #38bdf8)'
                  : 'transparent',
                color: active ? (lightTheme ? '#ffffff' : '#020617') : undefined,
                opacity: active ? 1 : 0.85,
              }
            : notebook
            ? active
              ? { background: '#ffe066', borderRadius: 8, boxShadow: 'inset 0 -4px 0 rgba(28,25,23,0.12)' }
              : {}
            : daylight
            ? active
              ? { background: '#fde68a', color: '#0f172a', borderRadius: 8, padding: '0 4px' }
              : {}
            : { color: active ? '#FDE047' : undefined };
          return (
            <React.Fragment key={`${word.start}-${i}`}>
              {i > 0 ? ' ' : ''}
              <span style={style}>{word.text}</span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
