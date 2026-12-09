import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { StemComponent, StemVideoOverlay, StemVideoPart } from '@/types/stem';
import { FLAT_FONT } from '../flat/theme';
import { useVisualTheme } from '../flat/variation';
import { STEM_LOOK, STEM_ORDER, contextLabel, gradeLabel, sceneParts, stemWindows, subjectLabel, type StemWindow } from './stemOverlay';

/**
 * The STEM layer drawn over every scene of a clip that has a STEM brief:
 * - a S-T-E-M chip (top left) lighting the components the brief ties to the scene, with the
 *   brief's explanation as a callout when the scene starts;
 * - on the first scene, a STEM opening card: the real-life problem, what the learner will be able
 *   to do, and which of S, T, E and M the clip covers;
 * - on the last scene, a STEM summary: each component's contribution and the learner's task with
 *   its materials and safety note.
 * It is an overlay, so the clip keeps its timeline: preview, render and narration stay in step.
 */

const PANEL: React.CSSProperties = {
  background: 'linear-gradient(160deg, rgba(15,23,52,0.86), rgba(8,12,30,0.9))',
  border: '1.5px solid rgba(255,255,255,0.16)',
  // No backdrop blur and only a small soft shadow: the worker renders on the CPU with several
  // tabs in parallel, where blurring what lies under the card made each frame far slower.
  boxShadow: '0 10px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)',
  borderRadius: 30,
  color: '#f8fafc',
  fontFamily: FLAT_FONT,
};

const clamp = (lines: number): React.CSSProperties => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
});

const EYEBROW: React.CSSProperties = {
  fontSize: 19,
  fontWeight: 800,
  letterSpacing: 3,
  textTransform: 'uppercase',
};

const INK = '#1c1917';

/** The layer's look per visual theme: dark glass by default, ink on paper for the notebook theme. */
interface Skin {
  notebook: boolean;
  panel: React.CSSProperties;
  soft: string;
  faint: string;
  dim: string;
  problem: string;
  aims: string;
  task: string;
  warn: string;
}
const DARK_SKIN: Skin = {
  notebook: false, panel: PANEL, soft: 'rgba(248,250,252,0.78)', faint: 'rgba(248,250,252,0.6)', dim: 'rgba(255,255,255,0.45)',
  problem: '#fbbf24', aims: '#7dd3fc', task: '#fde047', warn: '#fbbf24',
};
const NOTEBOOK_SKIN: Skin = {
  notebook: true,
  panel: { background: '#fffdf7', border: `3px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, borderRadius: 26, color: INK, fontFamily: FLAT_FONT },
  soft: '#44403c', faint: '#78716c', dim: '#a8a29e', problem: '#e8590c', aims: '#1c7ed6', task: '#b35c00', warn: '#c2410c',
};
const DAYLIGHT_SKIN: Skin = {
  notebook: true,
  panel: { background: 'rgba(255,255,255,0.96)', border: '2px solid rgba(99,102,241,0.32)', boxShadow: '0 14px 36px rgba(15,23,42,0.14)', borderRadius: 28, color: '#0f172a', fontFamily: FLAT_FONT },
  soft: '#334155', faint: '#64748b', dim: '#94a3b8', problem: '#c2410c', aims: '#1d4ed8', task: '#b45309', warn: '#be123c',
};
const SkinContext = React.createContext<Skin>(DARK_SKIN);
const useSkin = () => React.useContext(SkinContext);

/** 0 → 1 → 0 visibility of a window, with a spring in and a short fade out. */
function useWindowProgress(win: StemWindow | null) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!win || frame < win.from || frame > win.to) return { visible: false, enter: 0, exit: 0, local: 0 };
  const enter = spring({ frame: frame - win.from, fps, config: { damping: 18, stiffness: 120, mass: 0.8 } });
  const exit = interpolate(frame, [win.to - 14, win.to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return { visible: true, enter, exit, local: frame - win.from };
}

const Tile: React.FC<{ c: StemComponent; active: boolean; size: number; pop?: number; glow?: number }> = ({
  c, active, size, pop = 1, glow = 0,
}) => {
  const look = STEM_LOOK[c];
  const skin = useSkin();
  const off: React.CSSProperties = skin.notebook
    ? { color: 'rgba(28,25,23,0.3)', background: 'rgba(28,25,23,0.05)', border: `2.5px solid rgba(28,25,23,0.35)` }
    : { color: 'rgba(255,255,255,0.34)', background: 'rgba(255,255,255,0.07)', border: '1.5px solid rgba(255,255,255,0.12)' };
  const on: React.CSSProperties = skin.notebook
    ? { color: '#ffffff', background: look.color, border: `2.5px solid ${INK}`, boxShadow: `3px 3px 0 ${INK}` }
    : {
      color: '#ffffff',
      background: `linear-gradient(145deg, ${look.color}, ${look.color}cc)`,
      border: '1.5px solid rgba(255,255,255,0.35)',
      boxShadow: `0 0 ${12 + glow * 22}px ${look.color}${glow > 0 ? 'cc' : '66'}`,
    };
  return (
    <div
      aria-label={`${look.label}${active ? '' : ' (không có)'}`}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.27,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FLAT_FONT,
        fontWeight: 800,
        fontSize: size * 0.56,
        lineHeight: 1,
        ...(active ? on : off),
        transform: `scale(${pop})`,
      }}
    >
      {c}
    </div>
  );
};

/** The always-on chip: which of S, T, E, M this scene works on. */
const StemChip: React.FC<{ parts: StemVideoPart[]; from: number; until: number }> = ({ parts, from, until }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const skin = useSkin();
  if (frame < from || frame > until) return null;
  const local = frame - from;
  const enter = spring({ frame: local, fps, config: { damping: 16, stiffness: 140 } });
  const leave = interpolate(frame, [until - 10, until], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const active = new Set(parts.map((p) => p.component));
  // The callout opens right after the chip lands, holds about four seconds, then folds away.
  const calloutIn = interpolate(local, [10, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const calloutOut = interpolate(local, [130, 146], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const callout = parts.length ? Math.min(calloutIn, calloutOut) : 0;
  const lead = parts.find((p) => p.explanation) ?? parts[0];
  // A slim vertical rail in the outer right margin (46px wide at right:10 -> x=1864..1910),
  // staying strictly outside the 56px-64px inner template padding so it never touches scene cards.
  return (
    <div
      style={{
        position: 'absolute',
        right: 10,
        top: '50%',
        display: 'flex',
        flexDirection: 'row-reverse',
        alignItems: 'center',
        gap: 12,
        opacity: enter * leave,
        transform: `translate(${(1 - enter) * 40}px, -50%)`,
      }}
    >
      <div
        style={{
          ...skin.panel,
          borderRadius: 15,
          padding: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        {STEM_ORDER.map((c, i) => {
          const isOn = active.has(c);
          const pulse = isOn ? interpolate(local, [12 + i * 4, 20 + i * 4, 30 + i * 4], [1, 1.15, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
          return <Tile key={c} c={c} active={isOn} size={34} pop={pulse} glow={isOn ? callout : 0} />;
        })}
      </div>
      {callout > 0 && lead && (
        <div
          style={{
            ...skin.panel,
            borderRadius: 20,
            padding: '12px 20px',
            maxWidth: 520,
            opacity: callout,
            transform: `translateX(${(1 - callout) * 18}px)`,
            borderRight: `6px solid ${STEM_LOOK[lead.component].color}`,
          }}
        >
          <div style={{ ...EYEBROW, fontSize: 16, color: skin.notebook ? STEM_LOOK[lead.component].ink : STEM_LOOK[lead.component].color, marginBottom: 2 }}>
            {parts.map((p) => STEM_LOOK[p.component].label).join(' · ')}
          </div>
          {lead.explanation && (
            <div style={{ fontSize: 25, fontWeight: 600, lineHeight: 1.25, ...clamp(2) }}>{lead.explanation}</div>
          )}
        </div>
      )}
    </div>
  );
};

const CARD_WIDTH = 600;
const CARD_RIGHT = 48;
/** While a card is up the scene shrinks into the space left of it (1920 - 600 - 48 - gaps). */
const STAGE_SCALE = 0.64;
const STAGE_LEFT = 36;

/** Card visibility of a scene: the opening (first scene) or the summary (last scene) window. */
function useCardProgress(overlay: StemVideoOverlay | null | undefined, duration: number, isFirst: boolean, isLast: boolean) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!overlay) return 0;
  const w = stemWindows(duration, isFirst, isLast);
  const summary = w.summary && overlay.contributions.length + (overlay.task ? 1 : 0) > 0 ? w.summary : null;
  const win = [w.opening, summary].find((x) => x && frame >= x.from && frame <= x.to);
  if (!win) return 0;
  const enter = spring({ frame: frame - win.from, fps, config: { damping: 18, stiffness: 120, mass: 0.8 } });
  const exit = interpolate(frame, [win.to - 14, win.to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return Math.max(0, Math.min(enter, 1 - exit));
}

/**
 * Wraps a scene so that, while the STEM opening or summary card is on screen, the scene
 * shrinks to the left over a blueprint grid instead of being covered by the card.
 */
export const StemStage: React.FC<{
  overlay: StemVideoOverlay | null | undefined;
  durationInFrames: number;
  isFirst: boolean;
  isLast: boolean;
  children: React.ReactNode;
}> = ({ overlay, durationInFrames, isFirst, isLast, children }) => {
  const p = useCardProgress(overlay, durationInFrames, isFirst, isLast);
  const visualTheme = useVisualTheme();
  const notebook = visualTheme === 'notebook';
  const daylight = visualTheme === 'daylight';
  if (!overlay) return <>{children}</>;
  // Same element tree on every frame, so the scene never remounts when a card comes in.
  const shift = STAGE_LEFT + (1920 * STAGE_SCALE) / 2 - 960;
  return (
    <AbsoluteFill
      style={p > 0 ? (notebook ? {
        backgroundColor: '#fbf3e4',
        backgroundImage: 'radial-gradient(rgba(28,25,23,0.16) 1.7px, transparent 1.8px)',
        backgroundSize: '36px 36px',
      } : daylight ? {
        backgroundColor: '#f8fafc',
        backgroundImage:
          'linear-gradient(rgba(99,102,241,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.08) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      } : {
        backgroundColor: '#0b1022',
        backgroundImage:
          'linear-gradient(rgba(125,211,252,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,0.07) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      }) : undefined}
    >
      <AbsoluteFill
        style={p > 0 ? {
          transform: `translateX(${shift * p}px) scale(${1 - (1 - STAGE_SCALE) * p})`,
          // No clip: a rounded clip made the CPU renderer mask the whole scene every frame, and the
          // scaled scene stays inside its own frame anyway.
          boxShadow: notebook
            ? `0 0 0 ${5 * p}px ${INK}, ${12 * p}px ${12 * p}px 0 ${5 * p}px ${INK}`
            : daylight
              ? `0 0 0 ${3 * p}px rgba(99,102,241,0.28), 0 14px 28px rgba(15,23,42,${0.16 * p})`
              : `0 0 0 ${3 * p}px rgba(255,255,255,0.14), 0 14px 28px rgba(0,0,0,${0.45 * p})`,
        } : undefined}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CardShell: React.FC<{ enter: number; exit: number; children: React.ReactNode; label: string }> = ({ enter, exit, children, label }) => {
  const skin = useSkin();
  return (
  <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'flex-end', paddingRight: CARD_RIGHT, pointerEvents: 'none' }}>
    <section
      aria-label={label}
      style={{
        ...skin.panel,
        width: CARD_WIDTH,
        padding: '32px 36px',
        opacity: Math.min(enter, 1 - exit),
        transform: `translateX(${(1 - enter) * 90 + exit * 60}px) scale(${0.96 + 0.04 * enter})`,
      }}
    >
      {children}
    </section>
  </AbsoluteFill>
  );
};

const stagger = (local: number, index: number, start = 10, step = 7) =>
  interpolate(local, [start + index * step, start + index * step + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

const Reveal: React.FC<{ t: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, children, style }) => (
  <div style={{ opacity: t, transform: `translateY(${(1 - t) * 14}px)`, ...style }}>{children}</div>
);

/** First scene: what the clip is about, in STEM terms. */
const StemOpening: React.FC<{ overlay: StemVideoOverlay; win: StemWindow; grade?: string; subject?: string }> = ({ overlay, win, grade, subject }) => {
  const { visible, enter, exit, local } = useWindowProgress(win);
  const { fps } = useVideoConfig();
  const skin = useSkin();
  if (!visible) return null;
  const claimed = new Set(overlay.contributions.map((p) => p.component));
  const meta = [gradeLabel(grade), subjectLabel(subject)].filter(Boolean).join(' · ');
  const context = contextLabel(overlay.context);
  let i = 0;
  return (
    <CardShell enter={enter} exit={exit} label="Mở đầu STEM">
      <Reveal t={stagger(local, i++)} style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
        <span style={{ ...EYEBROW, padding: '6px 14px', borderRadius: 999, background: 'linear-gradient(90deg,#22c55e,#38bdf8,#fb923c,#c084fc)', color: '#0b1022', border: skin.notebook ? `2.5px solid ${INK}` : undefined }}>
          Bài học STEM
        </span>
        {meta && <span style={{ fontSize: 22, fontWeight: 700, color: skin.soft }}>{meta}</span>}
      </Reveal>
      {overlay.scope && (
        <Reveal t={stagger(local, i++)} style={{ marginBottom: 22 }}>
          <div style={{ ...EYEBROW, color: skin.problem, marginBottom: 6 }}>Vấn đề thực tế</div>
          <div style={{ fontSize: 29, fontWeight: 700, lineHeight: 1.25, ...clamp(3) }}>{overlay.scope}</div>
        </Reveal>
      )}
      {overlay.objectives.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <Reveal t={stagger(local, i++)}>
            <div style={{ ...EYEBROW, color: skin.aims, marginBottom: 10 }}>Sau video, em sẽ</div>
          </Reveal>
          {overlay.objectives.map((o, k) => (
            <Reveal key={k} t={stagger(local, i++)} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 8 }}>
              <span style={{ flex: '0 0 30px', height: 30, borderRadius: 999, background: skin.notebook ? '#d0ebff' : 'rgba(125,211,252,0.18)', border: `2px solid ${skin.notebook ? INK : skin.aims}`, color: skin.notebook ? INK : skin.aims, fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
                {k + 1}
              </span>
              <span style={{ fontSize: 25, fontWeight: 600, lineHeight: 1.3, ...clamp(2) }}>{o}</span>
            </Reveal>
          ))}
        </div>
      )}
      <Reveal t={stagger(local, i++)}>
        <div style={{ display: 'flex', gap: 14 }}>
          {STEM_ORDER.map((c, k) => {
            const on = claimed.has(c);
            const pop = spring({ frame: local - (16 + i * 7 + k * 6), fps, config: { damping: 11, stiffness: 160 } });
            return (
              <div key={c} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: on ? 1 : 0.55 }}>
                <Tile c={c} active={on} size={74} pop={on ? 0.6 + 0.4 * pop : 1} glow={on ? 0.4 : 0} />
                <span style={{ fontSize: 19, fontWeight: 700, color: on ? (skin.notebook ? STEM_LOOK[c].ink : STEM_LOOK[c].color) : skin.dim }}>{STEM_LOOK[c].label}</span>
              </div>
            );
          })}
        </div>
      </Reveal>
      {context && (
        <Reveal t={stagger(local, i + 2)} style={{ marginTop: 20, fontSize: 19, fontWeight: 600, color: skin.faint }}>
          Dùng khi: {context}
        </Reveal>
      )}
    </CardShell>
  );
};

/** Last scene: what each component contributed and what the learner does next. */
const StemSummary: React.FC<{ overlay: StemVideoOverlay; win: StemWindow }> = ({ overlay, win }) => {
  const { visible, enter, exit, local } = useWindowProgress(win);
  const skin = useSkin();
  if (!visible) return null;
  const safety = overlay.task?.safety ?? overlay.safety;
  let i = 0;
  return (
    <CardShell enter={enter} exit={exit} label="Tổng kết STEM">
      <Reveal t={stagger(local, i++)} style={{ marginBottom: 20 }}>
        <span style={{ ...EYEBROW, padding: '6px 14px', borderRadius: 999, background: 'linear-gradient(90deg,#22c55e,#38bdf8,#fb923c,#c084fc)', color: '#0b1022', border: skin.notebook ? `2.5px solid ${INK}` : undefined }}>
          Tổng kết STEM
        </span>
      </Reveal>
      {overlay.contributions.map((p) => (
        <Reveal key={p.component} t={stagger(local, i++)} style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 10, padding: '10px 14px', borderRadius: 18, background: STEM_LOOK[p.component].tint, border: skin.notebook ? `2px solid ${INK}` : undefined }}>
          <Tile c={p.component} active size={52} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 19, fontWeight: 800, color: skin.notebook ? STEM_LOOK[p.component].ink : STEM_LOOK[p.component].color }}>{STEM_LOOK[p.component].label}</div>
            {p.explanation && <div style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25, ...clamp(2) }}>{p.explanation}</div>}
          </div>
        </Reveal>
      ))}
      {overlay.task && (
        <Reveal t={stagger(local, i++)} style={{ marginTop: 14, padding: '16px 18px', borderRadius: 20, border: skin.notebook ? `2.5px dashed ${INK}` : '1.5px dashed rgba(253,224,71,0.55)', background: skin.notebook ? '#fff3bf' : 'rgba(253,224,71,0.07)' }}>
          <div style={{ ...EYEBROW, color: skin.task, marginBottom: 6 }}>Nhiệm vụ của em</div>
          <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.28, ...clamp(2) }}>{overlay.task.action}</div>
          {overlay.task.materials && (
            <div style={{ fontSize: 20, fontWeight: 600, marginTop: 6, color: skin.soft, ...clamp(1) }}>Chuẩn bị: {overlay.task.materials}</div>
          )}
        </Reveal>
      )}
      {safety && (
        <Reveal t={stagger(local, i++)} style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 20, fontWeight: 700, color: skin.warn }}>
          <span aria-hidden style={{ flex: '0 0 28px', height: 28, borderRadius: 8, background: '#fbbf24', color: '#1f1300', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>!</span>
          <span style={{ lineHeight: 1.3, ...clamp(2) }}>An toàn: {safety}</span>
        </Reveal>
      )}
    </CardShell>
  );
};

export const StemLayer: React.FC<{
  overlay: StemVideoOverlay | null | undefined;
  sceneId?: string;
  durationInFrames: number;
  isFirst: boolean;
  isLast: boolean;
  gradeLevel?: string;
  subject?: string;
}> = ({ overlay, sceneId, durationInFrames, isFirst, isLast, gradeLevel, subject }) => {
  const visualTheme = useVisualTheme();
  const skin = visualTheme === 'notebook' ? NOTEBOOK_SKIN : visualTheme === 'daylight' ? DAYLIGHT_SKIN : DARK_SKIN;
  if (!overlay) return null;
  const windows = stemWindows(durationInFrames, isFirst, isLast);
  const opening = windows.opening;
  const summary = windows.summary && overlay.contributions.length + (overlay.task ? 1 : 0) > 0 ? windows.summary : null;
  const parts = sceneParts(overlay, sceneId);
  // The chip steps aside while a card is on screen, so the frame never shows both.
  const chipFrom = opening ? opening.to - 4 : 4;
  const chipUntil = summary ? summary.from + 4 : durationInFrames;
  return (
    <SkinContext.Provider value={skin}>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <StemChip parts={parts} from={chipFrom} until={chipUntil} />
        {opening && <StemOpening overlay={overlay} win={opening} grade={gradeLevel} subject={subject} />}
        {summary && <StemSummary overlay={overlay} win={summary} />}
      </AbsoluteFill>
    </SkinContext.Provider>
  );
};
