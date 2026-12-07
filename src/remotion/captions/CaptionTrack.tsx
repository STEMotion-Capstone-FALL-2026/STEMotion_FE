import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneCaptionStyle } from '../../types/stem';
import { captionAt, groupCaptionLines, isCaptionWords, type CaptionWord } from './cues';
import { useVisualTheme } from '../flat/variation';

/**
 * Captions for one scene, timed word by word from Whisper. The word being
 * spoken is highlighted. Supports per-scene caption styles (default, karaoke-pill,
 * cinema-bar, top-banner, hidden).
 */
export const CaptionTrack: React.FC<{
  words?: CaptionWord[];
  styleMode?: SceneCaptionStyle;
}> = ({ words, styleMode = 'default' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = useMemo(() => (isCaptionWords(words) ? groupCaptionLines(words) : []), [words]);
  const notebook = useVisualTheme() === 'notebook';
  const cue = captionAt(lines, frame / fps);

  if (styleMode === 'hidden' || !cue) return null;

  const isTop = styleMode === 'top-banner';
  const isCinema = styleMode === 'cinema-bar';
  const isKaraoke = styleMode === 'karaoke-pill';

  const containerStyle: React.CSSProperties = isCinema
    ? {
        marginBottom: 0,
        width: '100%',
        maxWidth: '100%',
        padding: '22px 64px 36px',
        background: 'linear-gradient(to top, rgba(2, 6, 23, 0.92) 0%, rgba(2, 6, 23, 0.72) 70%, transparent 100%)',
        color: '#F8FAFC',
        fontSize: 42,
        fontWeight: 600,
        lineHeight: 1.35,
        textAlign: 'center',
        letterSpacing: 0.3,
        textShadow: '0 2px 12px rgba(0, 0, 0, 0.85)',
      }
    : isKaraoke
    ? {
        marginBottom: 58,
        maxWidth: '82%',
        padding: '16px 32px',
        borderRadius: 999,
        background: 'rgba(15, 23, 42, 0.88)',
        color: '#E2E8F0',
        border: '2px solid rgba(56, 189, 248, 0.45)',
        fontSize: 44,
        fontWeight: 700,
        lineHeight: 1.3,
        textAlign: 'center',
        boxShadow: '0 12px 36px rgba(6, 182, 212, 0.28)',
      }
    : {
        marginTop: isTop ? 36 : undefined,
        marginBottom: isTop ? undefined : 64,
        maxWidth: '78%',
        padding: '14px 28px',
        borderRadius: 18,
        background: notebook ? '#fffdf7' : 'rgba(15, 23, 42, 0.78)',
        color: notebook ? '#1c1917' : '#F8FAFC',
        border: notebook ? '3px solid #1c1917' : isTop ? '1px solid rgba(148, 163, 184, 0.3)' : undefined,
        fontSize: 44,
        fontWeight: 600,
        lineHeight: 1.3,
        textAlign: 'center',
        letterSpacing: 0.2,
        boxShadow: notebook ? '6px 6px 0 #1c1917' : '0 10px 30px rgba(0, 0, 0, 0.25)',
      };

  return (
    <AbsoluteFill
      style={{
        justifyContent: isTop ? 'flex-start' : 'flex-end',
        alignItems: 'center',
        pointerEvents: 'none',
      }}
    >
      <div style={containerStyle}>
        {cue.line.words.map((word, i) => {
          const active = i === cue.activeIndex;
          const style: React.CSSProperties = isKaraoke
            ? active
              ? {
                  display: 'inline-block',
                  background: 'linear-gradient(90deg, #22d3ee, #38bdf8)',
                  color: '#020617',
                  padding: '2px 12px',
                  borderRadius: 12,
                  transform: 'scale(1.06)',
                }
              : { opacity: 0.88 }
            : notebook
            ? active
              ? { background: '#ffe066', borderRadius: 8, boxShadow: 'inset 0 -4px 0 rgba(28,25,23,0.12)' }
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
