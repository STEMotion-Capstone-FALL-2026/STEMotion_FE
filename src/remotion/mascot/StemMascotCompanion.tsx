import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { noise2D } from '@remotion/noise';
import type { SceneData, StemVideoOverlay } from '../../types/stem';
import { getSceneDirector } from '../flat/sceneDirector';
import { useVisualTheme } from '../flat/variation';
import { stemWindows } from '../stem/stemOverlay';

export type MascotMood = 'explaining' | 'pointing' | 'thinking' | 'cheering';

export function resolveMascotMood(
  scene: SceneData,
  frame: number,
  durationInFrames: number
): MascotMood {
  if (scene.type === 'STEM_QUIZ') {
    const revealFrame =
      scene.motionVersion === 1 ? Math.round((durationInFrames - 1) * 0.65) : 100;
    return frame >= revealFrame ? 'cheering' : 'thinking';
  }
  if (scene.type === 'OUTRO') {
    return 'cheering';
  }
  if (
    scene.type === 'MATH_FORMULA' ||
    scene.type === 'CHEMICAL_REACTION' ||
    scene.type === 'GEOMETRY_SPACE' ||
    scene.type === 'DIAGRAM_EXPLAINER'
  ) {
    return frame >= 16 && frame <= Math.min(durationInFrames - 20, 110)
      ? 'pointing'
      : 'explaining';
  }
  return 'explaining';
}

/**
 * Computes mouth openness [0..1] synchronized to Whisper `captionWords` timestamps,
 * falling back to a natural syllable cadence when `narrationAudioUrl` is active.
 */
export function computeLipSyncOpenness(
  scene: SceneData | undefined,
  frame: number,
  fps: number,
  durationInFrames: number
): number {
  if (!scene) return 0.08;
  const t = frame / Math.max(1, fps);
  const words = scene.captionWords;

  if (Array.isArray(words) && words.length > 0) {
    const active = words.find((w) => t >= w.start - 0.02 && t <= w.end + 0.03);
    if (!active) return 0.08;
    const dur = Math.max(0.08, active.end - active.start);
    const local = (t - active.start) / dur;
    const syllableWave = 0.55 + 0.45 * Math.abs(Math.sin(local * Math.PI * Math.min(3, Math.max(1, Math.ceil(active.text.length / 3)))));
    return Number(Math.min(1, Math.max(0.15, syllableWave)).toFixed(3));
  }

  const hasNarration = Boolean(
    scene.narrationAudioUrl || (scene.narration && scene.narration.trim().length > 0)
  );
  if (!hasNarration || frame < 8 || frame > durationInFrames - 16) {
    return 0.08;
  }
  // Gentle conversational cadence during preview playback
  const pauseGate = Math.sin(t * 2.1) > -0.62 ? 1 : 0.12;
  const syll = 0.25 + 0.65 * Math.abs(Math.sin(t * 11.5));
  return Number((syll * pauseGate).toFixed(3));
}

interface StemMascotCompanionProps {
  scene: SceneData;
  overlay: StemVideoOverlay | null;
  durationInFrames: number;
  isFirst: boolean;
  isLast: boolean;
}

/**
 * Expressive animated STEM Robot companion in the bottom-left corner:
 * - Organic zero-gravity hover via `@remotion/noise`
 * - Word-timed lip-sync mouth & LED equalizer visor
 * - Context-aware poses (pointing at formulas, thinking on quiz countdown, cheering on answer reveal)
 * - Automatically steps aside while full-screen STEM opening/summary cards are open
 */
export const StemMascotCompanion: React.FC<StemMascotCompanionProps> = ({
  scene,
  overlay,
  durationInFrames,
  isFirst,
  isLast,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const theme = useVisualTheme();
  if (!scene) return null;
  const mode = getSceneDirector(scene).mascotMode || 'auto';

  if (mode === 'hidden') return null;

  // Step aside while StemOpening or StemSummary overlay cards occupy the stage (unless forced 'corner')
  const windows = overlay ? stemWindows(durationInFrames, isFirst, isLast) : { opening: null, summary: null };
  let visibleFrom = 6;
  let visibleUntil = durationInFrames - 6;

  if (mode === 'auto') {
    if (windows.opening) {
      visibleFrom = Math.max(visibleFrom, windows.opening.to + 4);
    }
    if (windows.summary) {
      visibleUntil = Math.min(visibleUntil, windows.summary.from - 6);
    }
  }

  if (visibleUntil - visibleFrom < 24 || frame < visibleFrom || frame > visibleUntil) {
    return null;
  }

  const enter = spring({
    frame: frame - visibleFrom,
    fps,
    config: { damping: 14, stiffness: 130 },
  });
  const exit = interpolate(
    frame,
    [visibleUntil - 10, visibleUntil],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const visibility = Math.min(enter, exit);

  const mood = resolveMascotMood(scene, frame, durationInFrames);
  const mouthOpen = computeLipSyncOpenness(scene, frame, fps, durationInFrames);

  // Organic 2D noise hover
  const floatX = noise2D(`${scene.id}-mx`, frame * 0.02, 0.5) * 5;
  const floatY = noise2D(`${scene.id}-my`, 0.5, frame * 0.024) * 6;
  const headTilt =
    mood === 'thinking'
      ? -9 + Math.sin(frame * 0.1) * 3
      : mood === 'cheering'
      ? Math.sin(frame * 0.35) * 7
      : noise2D(`${scene.id}-rot`, frame * 0.015, 1.2) * 4;

  const isBlinking = frame % 96 >= 92;
  const isNotebook = theme === 'notebook' || theme === 'daylight';
  const bodyFill = isNotebook ? '#fffdf7' : '#1e293b';
  const bodyStroke = isNotebook ? '#1c1917' : '#38bdf8';
  const visorFill = '#090d16';
  const ledColor =
    mood === 'cheering'
      ? '#34d399'
      : mood === 'thinking'
      ? '#fbbf24'
      : '#38bdf8';

  return (
    <div
      data-stem-mascot={mood}
      aria-label="Trợ lý Robot STEM"
      style={{
        position: 'absolute',
        left: 16,
        bottom: 28,
        width: 88,
        height: 102,
        pointerEvents: 'none',
        zIndex: 25,
        opacity: visibility,
        transform: `translate(${floatX.toFixed(2)}px, ${((1 - enter) * 28 + floatY).toFixed(2)}px) scale(${(0.86 + 0.14 * visibility).toFixed(3)})`,
      }}
    >
      <svg viewBox="0 0 110 126" className="w-full h-full overflow-visible">
        {/* Soft hover shadow / thruster glow */}
        <ellipse
          cx="55"
          cy="116"
          rx={16 + mouthOpen * 4}
          ry="4.5"
          fill={ledColor}
          opacity={0.32 + 0.18 * Math.sin(frame * 0.3)}
        />

        {/* Thinking '?' or Cheering '★' floating status bubble */}
        {mood === 'thinking' && (
          <g transform={`translate(86, ${18 + Math.sin(frame * 0.18) * 3})`}>
            <circle r="11" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
            <text x="0" y="4" fill="#fde047" fontSize="13" fontWeight="900" textAnchor="middle">
              ?
            </text>
          </g>
        )}
        {mood === 'cheering' && (
          <g transform={`translate(88, ${16 + Math.sin(frame * 0.3) * 4})`}>
            <circle r="11" fill="#064e3b" stroke="#34d399" strokeWidth="2" />
            <text x="0" y="4" fill="#6ee7b7" fontSize="12" fontWeight="900" textAnchor="middle">
              ★
            </text>
          </g>
        )}

        {/* Robot Torso */}
        <rect
          x="33"
          y="72"
          width="44"
          height="32"
          rx="13"
          fill={bodyFill}
          stroke={bodyStroke}
          strokeWidth="2.8"
        />
        {/* Chest STEM Core Heartbeat */}
        <circle
          cx="55"
          cy="88"
          r={5 + mouthOpen * 1.8}
          fill={ledColor}
          opacity={0.85}
        />

        {/* Left Arm */}
        {mood === 'cheering' ? (
          <path
            d="M 33 80 Q 16 64 20 48"
            fill="none"
            stroke={bodyStroke}
            strokeWidth="5"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M 33 82 Q 21 90 25 100"
            fill="none"
            stroke={bodyStroke}
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}

        {/* Right Arm (Context Gesture: Pointing / Thinking / Cheering) */}
        {mood === 'pointing' ? (
          <g>
            <path
              d="M 77 82 Q 94 72 102 60"
              fill="none"
              stroke={bodyStroke}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="104" cy="58" r="4" fill="#38bdf8" />
          </g>
        ) : mood === 'cheering' ? (
          <path
            d="M 77 80 Q 94 64 90 48"
            fill="none"
            stroke={bodyStroke}
            strokeWidth="5"
            strokeLinecap="round"
          />
        ) : mood === 'thinking' ? (
          <path
            d="M 77 84 Q 88 76 74 67"
            fill="none"
            stroke={bodyStroke}
            strokeWidth="5"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M 77 82 Q 89 90 85 100"
            fill="none"
            stroke={bodyStroke}
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}

        {/* Robot Head Group with tilt */}
        <g transform={`translate(55, 46) rotate(${headTilt.toFixed(2)}) translate(-55, -46)`}>
          {/* Antenna */}
          <line x1="55" y1="20" x2="55" y2="9" stroke={bodyStroke} strokeWidth="3" strokeLinecap="round" />
          <circle
            cx="55"
            cy="7"
            r={4.2 + mouthOpen * 1.2}
            fill={ledColor}
          />

          {/* Ear pods */}
          <rect x="17" y="36" width="6" height="18" rx="3" fill={bodyStroke} />
          <rect x="87" y="36" width="6" height="18" rx="3" fill={bodyStroke} />

          {/* Head Shell */}
          <rect
            x="22"
            y="20"
            width="66"
            height="48"
            rx="18"
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="3"
          />

          {/* Glass Visor */}
          <rect
            x="29"
            y="27"
            width="52"
            height="34"
            rx="12"
            fill={visorFill}
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.2"
          />

          {/* Expressive LED Eyes */}
          {isBlinking ? (
            <>
              <line x1="38" y1="41" x2="48" y2="41" stroke={ledColor} strokeWidth="3" strokeLinecap="round" />
              <line x1="62" y1="41" x2="72" y2="41" stroke={ledColor} strokeWidth="3" strokeLinecap="round" />
            </>
          ) : mood === 'cheering' ? (
            <>
              <path d="M 38 43 Q 43 35 48 43" fill="none" stroke={ledColor} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 62 43 Q 67 35 72 43" fill="none" stroke={ledColor} strokeWidth="3.2" strokeLinecap="round" />
            </>
          ) : mood === 'thinking' ? (
            <>
              <circle cx="43" cy="40" r="4.2" fill={ledColor} />
              <ellipse cx="67" cy="41" rx="4.5" ry="3" fill={ledColor} />
              <line x1="61" y1="34" x2="73" y2="36" stroke={ledColor} strokeWidth="2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="43" cy="40" r="4.6" fill={ledColor} />
              <circle cx="44.5" cy="38.5" r="1.5" fill="#ffffff" />
              <circle cx="67" cy="40" r="4.6" fill={ledColor} />
              <circle cx="68.5" cy="38.5" r="1.5" fill="#ffffff" />
            </>
          )}

          {/* Lip-Synced LED Mouth */}
          {mouthOpen > 0.2 ? (
            <rect
              x={55 - (6 + mouthOpen * 4)}
              y={52 - mouthOpen * 3.5}
              width={12 + mouthOpen * 8}
              height={2.5 + mouthOpen * 6.5}
              rx={3}
              fill={ledColor}
            />
          ) : (
            <path
              d="M 48 52 Q 55 56 62 52"
              fill="none"
              stroke={ledColor}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>
    </div>
  );
};

const CONFETTI_COLORS = ['#34d399', '#38bdf8', '#fbbf24', '#f43f5e', '#c084fc', '#fde047'];

/**
 * Deterministic celebratory Confetti Burst fired when a STEM Quiz reveals its answer.
 */
export const QuizConfettiBurst: React.FC<{ triggerFrame: number }> = ({ triggerFrame }) => {
  const frame = useCurrentFrame();
  const elapsed = frame - triggerFrame;

  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        const angle = -Math.PI * (0.12 + (0.76 * ((i * 17) % 34)) / 34);
        const speed = 11 + (i % 7) * 2.8;
        const originX = i % 2 === 0 ? 520 + (i % 5) * 40 : 1400 - (i % 5) * 40;
        const originY = 580;
        const spin = (i % 2 === 0 ? 1 : -1) * (8 + (i % 5) * 4);
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        const size = 9 + (i % 4) * 3;
        return { angle, speed, originX, originY, spin, color, size };
      }),
    []
  );

  if (elapsed < 0 || elapsed > 64) return null;

  const fade = interpolate(elapsed, [0, 42, 64], [1, 0.9, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      data-quiz-confetti="true"
      style={{ pointerEvents: 'none', zIndex: 30, opacity: fade }}
    >
      <svg viewBox="0 0 1920 1080" className="w-full h-full">
        {pieces.map((p, idx) => {
          const vx = Math.cos(p.angle) * p.speed;
          const vy = Math.sin(p.angle) * p.speed;
          const x = p.originX + vx * elapsed;
          const y = p.originY + vy * elapsed + 0.36 * elapsed * elapsed;
          const rot = elapsed * p.spin;
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={p.size}
              height={p.size * 0.58}
              rx={2}
              fill={p.color}
              transform={`rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
