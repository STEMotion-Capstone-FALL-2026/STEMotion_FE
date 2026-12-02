import React, { useMemo } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { AmbiencePalette, FlatAmbience, FlatDetail, THEME_ACCENTS, mix, paletteFor } from './theme';
import { useDrift } from './motion';
import { VisualThemeId, useVisualTheme } from './variation';

/**
 * Backdrop for flat scenes. By default it is what an explainer frame mostly
 * is: one colour field, a soft vignette and a few specks, so the subject owns
 * the frame. `detail="rich"` adds drifting shapes and a near layer that moves
 * faster than the specks, which reads as parallax.
 */

const W = 1920;
const H = 1080;

const Specks: React.FC<{ ambience: FlatAmbience; count: number; seed: string; hueShift: number; theme: VisualThemeId }> = ({
  ambience,
  count,
  seed,
  hueShift,
  theme,
}) => {
  const frame = useCurrentFrame();
  const palette = paletteFor(ambience, hueShift, theme);
  const rises = ambience === 'ocean' || ambience === 'cell' || ambience === 'sky' || theme === 'emerald';

  const specks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: random(`speck-x-${seed}-${i}`) * W,
        y: random(`speck-y-${seed}-${i}`) * H,
        r: 1.2 + random(`speck-r-${seed}-${i}`) * (rises ? 4 : 2.4),
        phase: random(`speck-p-${seed}-${i}`) * Math.PI * 2,
        speed: 0.25 + random(`speck-s-${seed}-${i}`) * 0.7,
      })),
    [seed, count, rises]
  );

  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      {specks.map((s, i) => {
        const y = rises ? ((s.y - frame * s.speed) % H + H) % H : s.y;
        const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(frame * 0.06 * s.speed + s.phase));
        return (
          <circle
            key={i}
            cx={s.x}
            cy={y}
            r={s.r}
            fill={palette.speck}
            opacity={(palette.light ? 0.7 : 1) * (rises ? 0.45 : twinkle)}
          />
        );
      })}
    </svg>
  );
};

const Blob: React.FC<{ seed: string; color: string; x: number; y: number; size: number; light: boolean }> = ({
  seed,
  color,
  x,
  y,
  size,
  light,
}) => {
  const d = useDrift(seed, 60, 0.006);
  return (
    <div
      style={{
        position: 'absolute',
        left: x + d.x - size / 2,
        top: y + d.y - size / 2,
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        opacity: light ? 0.45 : 0.28,
        filter: 'blur(90px)',
      }}
    />
  );
};

/** Large, low-contrast rings in the field's own colour: depth without clutter. */
const DepthRings: React.FC<{ ambience: FlatAmbience; hueShift: number; theme: VisualThemeId }> = ({ ambience, hueShift, theme }) => {
  const palette = paletteFor(ambience, hueShift, theme);
  const d = useDrift(`rings-${ambience}`, 18, 0.004);
  const ring = mix(palette.sky[0], palette.light ? '#6366f1' : palette.sky[2], 0.35);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, transform: `translate(${d.x}px, ${d.y}px)` }}>
      {[520, 760, 1020].map((r, i) => (
        <circle key={r} cx={960} cy={640} r={r} fill="none" stroke={ring} strokeWidth={90 - i * 20} opacity={(palette.light ? 0.12 : 0.22) - i * 0.04} />
      ))}
    </svg>
  );
};

/** Four-point sparkles in the accent colours, twinkling at their own pace. */
const Sparkles: React.FC<{ ambience: FlatAmbience; count: number; seed: string; theme: VisualThemeId }> = ({ count, seed, theme }) => {
  const frame = useCurrentFrame();
  const accents = THEME_ACCENTS[theme] || THEME_ACCENTS.default;
  const sparks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: 80 + random(`spark-x-${seed}-${i}`) * (W - 160),
        y: 60 + random(`spark-y-${seed}-${i}`) * (H - 120),
        r: 7 + random(`spark-r-${seed}-${i}`) * 11,
        phase: random(`spark-p-${seed}-${i}`) * Math.PI * 2,
        color: accents[i % accents.length],
      })),
    [seed, count, accents]
  );
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      {sparks.map((s, i) => {
        const k = 0.5 + 0.5 * Math.sin(frame * 0.08 + s.phase);
        const r = s.r * (0.55 + 0.45 * k);
        const path = `M ${s.x} ${s.y - r} Q ${s.x} ${s.y} ${s.x + r} ${s.y} Q ${s.x} ${s.y} ${s.x} ${s.y + r} Q ${s.x} ${s.y} ${s.x - r} ${s.y} Q ${s.x} ${s.y} ${s.x} ${s.y - r} Z`;
        return <path key={i} d={path} fill={s.color} opacity={0.35 + 0.6 * k} />;
      })}
    </svg>
  );
};

/** Shapes that sit at the frame edges and move faster than the specks. */
const NearLayer: React.FC<{ ambience: FlatAmbience; hueShift: number; theme: VisualThemeId }> = ({ ambience, hueShift, theme }) => {
  const frame = useCurrentFrame();
  const d = useDrift(`near-${ambience}`, 22, 0.008);
  const palette = paletteFor(ambience, hueShift, theme);
  const style: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    transform: `translate(${d.x}px, ${d.y}px)`,
  };

  if (ambience === 'space') {
    return (
      <svg width={W} height={H} style={style}>
        <g transform={`translate(1800 1010) rotate(${-18 + frame * 0.02})`}>
          <circle r={230} fill={palette.blobs[0]} opacity={0.9} />
          <circle r={230} fill="#000" opacity={0.18} transform="translate(55 36)" />
          <ellipse rx={380} ry={62} fill="none" stroke={palette.blobs[1]} strokeWidth={22} opacity={0.75} />
        </g>
        <circle cx={240} cy={170} r={46} fill={palette.blobs[2]} opacity={0.85} />
      </svg>
    );
  }

  if (ambience === 'cell') {
    return (
      <svg width={W} height={H} style={style}>
        {[
          { x: 90, y: 960, r: 230, c: palette.blobs[0] },
          { x: 1840, y: 120, r: 190, c: palette.blobs[1] },
        ].map((m, i) => (
          <g key={i}>
            <circle cx={m.x} cy={m.y} r={m.r} fill={m.c} opacity={0.18} />
            <circle cx={m.x} cy={m.y} r={m.r} fill="none" stroke={m.c} strokeWidth={12} opacity={0.5} />
          </g>
        ))}
      </svg>
    );
  }

  if (ambience === 'ocean') {
    return (
      <div style={{ ...style, transform: `translate(${d.x}px, 0)` }}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: -200,
              left: 300 + i * 380,
              width: 140 + i * 30,
              height: 1500,
              background: `linear-gradient(to bottom, ${palette.speck}55, transparent 70%)`,
              transform: `rotate(${18 + Math.sin(frame * 0.01 + i) * 3}deg)`,
              opacity: 0.3,
            }}
          />
        ))}
      </div>
    );
  }

  // lab, lilac, sky: a few rounded hexagon outlines in the corners
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(' ');
  return (
    <svg width={W} height={H} style={style}>
      {[
        [150, 210], [230, 256], [150, 302], [1770, 820], [1690, 866], [1770, 912],
      ].map(([x, y], i) => (
        <polygon
          key={i}
          points={hex(x, y, 52)}
          fill="none"
          stroke={palette.blobs[i % 3]}
          strokeWidth={6}
          strokeLinejoin="round"
          opacity={palette.light ? 0.7 : 0.45}
        />
      ))}
    </svg>
  );
};

/**
 * Style-specific educational backdrop motifs inspired by Google Vids & Canva Education templates.
 * Only rendered when a non-default VisualThemeId is active ('default' stays 100% untouched).
 */
const ThemeMotifLayer: React.FC<{ theme: VisualThemeId; palette: AmbiencePalette }> = ({ theme, palette }) => {
  const frame = useCurrentFrame();
  if (theme === 'default') return null;

  const hexPoints = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(' ');

  if (theme === 'cyber') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Tech Grid Overlay */}
        <defs>
          <pattern id="cyber-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#00f0ff" strokeWidth="1" strokeOpacity="0.11" />
            <circle cx="80" cy="80" r="2" fill="#00f0ff" fillOpacity="0.25" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#cyber-grid)" />
        {/* HUD Corner Brackets & Circuit Traces */}
        <path d="M 48 110 L 48 48 L 130 48" fill="none" stroke="#00f0ff" strokeWidth="4" strokeOpacity="0.55" />
        <path d="M 1872 110 L 1872 48 L 1790 48" fill="none" stroke="#00f0ff" strokeWidth="4" strokeOpacity="0.55" />
        <path d="M 48 970 L 48 1032 L 130 1032" fill="none" stroke="#4ade80" strokeWidth="4" strokeOpacity="0.55" />
        <path d="M 1872 970 L 1872 1032 L 1790 1032" fill="none" stroke="#4ade80" strokeWidth="4" strokeOpacity="0.55" />
        {[
          [160, 220, 46],
          [238, 265, 46],
          [1740, 820, 52],
          [1650, 868, 52],
        ].map(([x, y, r], i) => (
          <polygon
            key={i}
            points={hexPoints(x, y, r)}
            fill="none"
            stroke={i % 2 === 0 ? '#00f0ff' : '#a855f7'}
            strokeWidth="3"
            opacity={0.32}
          />
        ))}
      </svg>
    );
  }

  if (theme === 'emerald') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Organic Molecular Hexagon Lattice & Bio Cell Rings */}
        {[
          [150, 190, 52],
          [240, 242, 52],
          [150, 294, 52],
          [1750, 810, 54],
          [1658, 863, 54],
          [1750, 916, 54],
        ].map(([x, y, r], i) => (
          <g key={i} opacity={0.34}>
            <polygon points={hexPoints(x, y, r)} fill="none" stroke="#34d399" strokeWidth="4" />
            <circle cx={x} cy={y} r={8} fill="#fde047" opacity={0.7} />
          </g>
        ))}
        <circle cx={1720} cy={200} r={140} fill="none" stroke="#34d399" strokeWidth="10" opacity="0.18" strokeDasharray="24 14" />
        <circle cx={210} cy={880} r={165} fill="none" stroke="#2dd4bf" strokeWidth="8" opacity="0.18" />
      </svg>
    );
  }

  if (theme === 'sunset') {
    const pulse = Math.sin(frame * 0.025) * 14;
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Warm Solar Concentric Horizon Arcs & Creative Orbs */}
        <circle cx={960} cy={1160} r={540 + pulse} fill="#fb923c" opacity={0.14} />
        <circle cx={960} cy={1160} r={720 + pulse} fill="none" stroke="#fde047" strokeWidth="3" opacity={0.22} />
        <circle cx={960} cy={1160} r={900 + pulse} fill="none" stroke="#fb7185" strokeWidth="2" strokeDasharray="16 12" opacity={0.22} />
        <circle cx={180} cy={190} r={95} fill="#fbbf24" opacity={0.16} />
        <circle cx={1750} cy={240} r={130} fill="#fb7185" opacity={0.15} />
      </svg>
    );
  }

  if (theme === 'academic') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <pattern id="academic-grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#93c5fd" strokeWidth="1" strokeOpacity="0.1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#academic-grid)" />
        {/* Golden Ratio Geometric Compass Rings */}
        <circle cx={180} cy={200} r={110} fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity={0.28} />
        <circle cx={180} cy={200} r={68} fill="none" stroke="#60a5fa" strokeWidth="2" strokeDasharray="8 6" opacity={0.32} />
        <line x1={50} y1={200} x2={310} y2={200} stroke="#fbbf24" strokeWidth="1.5" opacity={0.25} />
        <line x1={180} y1={70} x2={180} y2={330} stroke="#fbbf24" strokeWidth="1.5" opacity={0.25} />
        <circle cx={1740} cy={880} r={130} fill="none" stroke="#60a5fa" strokeWidth="2.5" opacity={0.26} />
        <rect x={1648} y={788} width={184} height={184} fill="none" stroke="#fbbf24" strokeWidth="2" opacity={0.22} />
      </svg>
    );
  }

  if (theme === 'chalkboard') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Faint Chalk Grid & Hand-drawn Classroom Geometry */}
        <defs>
          <pattern id="chalk-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#f8fafc" strokeWidth="1" strokeOpacity="0.06" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#chalk-grid)" />
        {/* Hand-drawn Chalk Geometry in corners */}
        <polygon points="90,940 240,940 240,810" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="10 6" opacity="0.35" />
        <polyline points="222,940 222,922 240,922" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.35" />
        <circle cx={1750} cy={190} r={85} fill="none" stroke="#93c5fd" strokeWidth="3" strokeDasharray="12 8" opacity="0.32" />
        {/* Classic Wooden Classroom Chalkboard Frame & Chalk Ledge */}
        <rect x="8" y="8" width={W - 16} height={H - 16} rx="14" fill="none" stroke="#6b4423" strokeWidth="16" />
        <rect x="16" y="16" width={W - 32} height={H - 32} rx="8" fill="none" stroke="#8c5a32" strokeWidth="4" opacity="0.7" />
        {/* Chalk sticks on bottom ledge */}
        <rect x="280" y={H - 22} width="54" height="10" rx="4" fill="#f8fafc" opacity="0.9" />
        <rect x="350" y={H - 22} width="46" height="10" rx="4" fill="#fde047" opacity="0.9" />
        <rect x="410" y={H - 22} width="42" height="10" rx="4" fill="#fda4af" opacity="0.9" />
      </svg>
    );
  }

  if (theme === 'daylight') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Canva Education Pastel Classroom Dot Grid & Geometric Shapes */}
        <defs>
          <pattern id="daylight-dots" width="48" height="48" patternUnits="userSpaceOnUse">
            <circle cx="24" cy="24" r="2" fill="#6366f1" fillOpacity="0.14" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#daylight-dots)" />
        {/* Soft Pastel Decorative Shapes in Corners */}
        <circle cx={110} cy={120} r={160} fill="#c7d2fe" opacity={0.45} />
        <circle cx={1820} cy={950} r={190} fill="#fde68a" opacity={0.5} />
        <circle cx={1790} cy={140} r={110} fill="#fbcfe8" opacity={0.45} />
        <circle cx={140} cy={960} r={130} fill="#a7f3d0" opacity={0.45} />
      </svg>
    );
  }

  if (theme === 'blueprint') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Engineering CAD Millimeter Blueprint Grid */}
        <defs>
          <pattern id="bp-minor" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#93c5fd" strokeWidth="1" strokeOpacity="0.12" />
          </pattern>
          <pattern id="bp-major" width="200" height="200" patternUnits="userSpaceOnUse">
            <rect width="200" height="200" fill="url(#bp-minor)" />
            <path d="M 200 0 L 0 0 0 200" fill="none" stroke="#bae6fd" strokeWidth="1.8" strokeOpacity="0.24" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#bp-major)" />
        {/* Technical CAD Registration Border & Crosshairs */}
        <rect x="28" y="28" width={W - 56} height={H - 56} fill="none" stroke="#7dd3fc" strokeWidth="2" strokeOpacity="0.38" />
        {[
          [72, 72],
          [W - 72, 72],
          [72, H - 72],
          [W - 72, H - 72],
        ].map(([cx, cy], i) => (
          <g key={i} stroke="#facc15" strokeWidth="2" opacity="0.6">
            <circle cx={cx} cy={cy} r="14" fill="none" />
            <line x1={cx - 22} y1={cy} x2={cx + 22} y2={cy} />
            <line x1={cx} y1={cy - 22} x2={cx} y2={cy + 22} />
          </g>
        ))}
      </svg>
    );
  }

  if (theme === 'notebook') {
    return <NotebookPaper frame={frame} />;
  }

  if (theme === 'solar') {
    return (
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {/* Google Vids Science Optical Wave Curves & Prism Rings */}
        <circle cx={220} cy={220} r={190} fill="none" stroke="#ffd166" strokeWidth="3" opacity={0.26} />
        <circle cx={220} cy={220} r={130} fill="none" stroke="#ff6b4a" strokeWidth="3" strokeDasharray="14 10" opacity={0.3} />
        <circle cx={1720} cy={860} r={210} fill="none" stroke="#2dd4bf" strokeWidth="4" opacity={0.26} />
        <path
          d={`M 0 920 Q 480 ${840 + Math.sin(frame * 0.03) * 35} 960 920 T 1920 920`}
          fill="none"
          stroke="#ffd166"
          strokeWidth="3"
          opacity={0.28}
        />
        <path
          d={`M 0 960 Q 480 ${1030 - Math.sin(frame * 0.03) * 35} 960 960 T 1920 960`}
          fill="none"
          stroke="#ff6b4a"
          strokeWidth="3"
          opacity={0.26}
        />
      </svg>
    );
  }

  return null;
};

/**
 * "Sổ tay STEM": a sheet of warm notebook paper with an ink dot grid and four pastel stickers
 * outlined in ink at the corners, as in hand-made explainer notebooks. Kept clean on purpose
 * (no specks, glows or blobs), so diagrams and formulas read clearly when projected in class.
 */
export const NotebookPaper: React.FC<{ frame: number }> = ({ frame }) => {
  const bob = (i: number) => Math.sin(frame * 0.035 + i * 1.7) * 6;
  // Small at the top, where templates put their header row; larger at the bottom corners,
  // which captions (bottom centre) and content (64 px margin) leave free.
  const stickers = [
    { cx: -4, cy: -8, r: 56, fill: '#ff9f8c' },
    { cx: W + 2, cy: 4, r: 50, fill: '#b9b4ff' },
    { cx: 30, cy: H + 16, r: 104, fill: '#ffd84d' },
    { cx: W - 24, cy: H + 24, r: 124, fill: '#8fe3c8' },
  ];
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <defs>
        <pattern id="notebook-dots" width="36" height="36" patternUnits="userSpaceOnUse">
          <circle cx="18" cy="18" r="1.7" fill="#1c1917" fillOpacity="0.13" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#notebook-dots)" />
      {stickers.map((s, i) => (
        <circle key={i} cx={s.cx} cy={s.cy + bob(i)} r={s.r} fill={s.fill} stroke="#1c1917" strokeWidth={4} />
      ))}
    </svg>
  );
};

export const Backdrop: React.FC<{
  ambience: FlatAmbience;
  detail?: FlatDetail;
  /** Places specks and sparkles; scenes pass their own so no two share a field. */
  seed?: string;
  /** Per-video tint, see variation.ts. */
  hueShift?: number;
  /** Optional explicit visual theme override; defaults to VideoSeedContext theme. */
  theme?: VisualThemeId;
}> = ({ ambience, detail = 'minimal', seed = ambience, hueShift = 0, theme: propTheme }) => {
  const contextTheme = useVisualTheme();
  const theme = propTheme ?? contextTheme;
  const palette = paletteFor(ambience, hueShift, theme);
  const rich = detail === 'rich' || theme !== 'default';
  if (theme === 'notebook') {
    return (
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 40%, ${palette.sky[0]} 0%, ${palette.sky[1]} 65%, ${palette.sky[2]} 100%)`,
          overflow: 'hidden',
        }}
      >
        <ThemeMotifLayer theme={theme} palette={palette} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 45%, ${palette.sky[0]} 0%, ${palette.sky[1]} 60%, ${palette.sky[2]} 100%)`,
        overflow: 'hidden',
      }}
    >
      <DepthRings ambience={ambience} hueShift={hueShift} theme={theme} />
      <ThemeMotifLayer theme={theme} palette={palette} />
      <Specks ambience={ambience} seed={seed} hueShift={hueShift} theme={theme} count={rich ? 120 : ambience === 'space' ? 80 : 36} />
      <Sparkles ambience={ambience} seed={seed} theme={theme} count={rich ? 18 : 10} />
      {rich ? (
        <>
          <Blob seed={`${seed}-a`} color={palette.blobs[0]} x={420} y={300} size={620} light={palette.light} />
          <Blob seed={`${seed}-b`} color={palette.blobs[1]} x={1500} y={720} size={560} light={palette.light} />
          {detail === 'rich' ? <NearLayer ambience={ambience} hueShift={hueShift} theme={theme} /> : null}
        </>
      ) : null}
    </AbsoluteFill>
  );
};
