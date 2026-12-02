import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { captionAt, groupCaptionLines, isCaptionWords, type CaptionWord } from './cues';
import { useVisualTheme } from '../flat/variation';

/**
 * Lower-third captions for one scene, timed word by word from Whisper. The
 * word being spoken is highlighted. Renders nothing when the scene has no
 * aligned words (Whisper off, or the scene could not be aligned).
 */
export const CaptionTrack: React.FC<{ words?: CaptionWord[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = useMemo(() => (isCaptionWords(words) ? groupCaptionLines(words) : []), [words]);
  const notebook = useVisualTheme() === 'notebook';
  const cue = captionAt(lines, frame / fps);
  if (!cue) return null;

  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none' }}>
      <div
        style={{
          marginBottom: 64,
          maxWidth: '78%',
          padding: '14px 28px',
          borderRadius: 18,
          background: notebook ? '#fffdf7' : 'rgba(15, 23, 42, 0.78)',
          color: notebook ? '#1c1917' : '#F8FAFC',
          border: notebook ? '3px solid #1c1917' : undefined,
          fontSize: 44,
          fontWeight: 600,
          lineHeight: 1.3,
          textAlign: 'center',
          letterSpacing: 0.2,
          boxShadow: notebook ? '6px 6px 0 #1c1917' : '0 10px 30px rgba(0, 0, 0, 0.25)',
        }}
      >
        {cue.line.words.map((word, i) => {
          const active = i === cue.activeIndex;
          // Notebook marks the spoken word with a yellow marker; the other themes colour it.
          const style: React.CSSProperties = notebook
            ? active ? { background: '#ffe066', borderRadius: 8, boxShadow: 'inset 0 -4px 0 rgba(28,25,23,0.12)' } : {}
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
