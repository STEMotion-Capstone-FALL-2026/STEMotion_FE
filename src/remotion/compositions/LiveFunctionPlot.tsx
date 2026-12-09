import React, { useMemo } from 'react';
import { interpolate } from 'remotion';
import { evolvePath } from '@remotion/paths';

export type MathCurveMode = 'parabola' | 'wave' | 'exp' | 'kinematic';

export function detectMathCurveMode(latex: string): MathCurveMode {
  const s = (latex || '').toLowerCase();
  if (/\\sin|\\cos|\\tan|\\omega|sin\(|cos\(/.test(s)) return 'wave';
  if (/e\^|\\ln|\\log|\^x/.test(s)) return 'exp';
  if (/\^2|\\delta|x_1|x_2|ax\^2/.test(s)) return 'parabola';
  return 'kinematic';
}

interface LiveFunctionPlotProps {
  latex: string;
  frame: number;
  durationInFrames: number;
  compact?: boolean;
}

/**
 * 3Blue1Brown-inspired live coordinate graph that draws a glowing mathematical
 * curve in real time using `@remotion/paths` (`evolvePath`) and tracks a live
 * moving probe point with axis projections.
 */
export const LiveFunctionPlot: React.FC<LiveFunctionPlotProps> = ({
  latex,
  frame,
  durationInFrames,
  compact = false,
}) => {
  const mode = useMemo(() => detectMathCurveMode(latex), [latex]);
  const w = 260;
  const h = compact ? 132 : 168;
  const ox = mode === 'kinematic' || mode === 'exp' ? 42 : w / 2;
  const oy = mode === 'parabola' ? Math.round(h * 0.62) : mode === 'wave' ? Math.round(h * 0.52) : h - 28;

  const drawProgress = interpolate(
    frame,
    [6, Math.max(28, Math.round(durationInFrames * 0.58))],
    [0.02, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const phase = frame * 0.045;

  const points = useMemo(() => {
    const samples = 48;
    const pts: { x: number; y: number; mathX: number; mathY: number }[] = [];
    const padL = 22;
    const padR = w - 18;

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const px = padL + u * (padR - padL);
      let py = oy;
      let mx = 0;
      let my = 0;

      if (mode === 'parabola') {
        mx = (u - 0.5) * 4.4; // -2.2 .. 2.2
        my = 0.58 * mx * mx - 1.15;
        py = oy - my * (h * 0.25);
      } else if (mode === 'wave') {
        mx = (u - 0.5) * Math.PI * 2.4;
        my = Math.sin(mx * 1.15 + phase * 0.45);
        py = oy - my * (h * 0.31);
      } else if (mode === 'exp') {
        mx = u * 3.2;
        my = 0.14 * Math.exp(0.88 * mx);
        py = oy - my * (h * 0.34);
      } else {
        // Kinematic / proportional curve
        mx = u * 4.0;
        my = 0.52 * mx + 0.12 * mx * mx;
        py = oy - my * (h * 0.18);
      }

      pts.push({
        x: Number(px.toFixed(2)),
        y: Number(Math.max(12, Math.min(h - 10, py)).toFixed(2)),
        mathX: mx,
        mathY: my,
      });
    }
    return pts;
  }, [mode, w, h, oy, phase]);

  const pathD = useMemo(
    () => points.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' '),
    [points]
  );

  const evolved = useMemo(() => {
    try {
      return evolvePath(drawProgress, pathD);
    } catch {
      return { strokeDasharray: 'none', strokeDashoffset: 0 };
    }
  }, [drawProgress, pathD]);

  const activeIdx = Math.min(
    points.length - 1,
    Math.max(0, Math.floor(drawProgress * (points.length - 1)))
  );
  const probe = points[activeIdx] || points[0];

  const modeBadge =
    mode === 'parabola'
      ? 'y = f(x) • Parabol'
      : mode === 'wave'
      ? 'y = A·sin(ωx+φ)'
      : mode === 'exp'
      ? 'y = a·eᵏˣ'
      : 'Đồ thị Oxy Động';

  // Roots & vertex highlight for parabola once drawn past 70%
  const featureAlpha = interpolate(drawProgress, [0.7, 0.95], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      data-live-plot={mode}
      className="rounded-xl bg-slate-950/75 border border-cyan-400/30 px-3 py-2 shadow-inner flex flex-col items-center justify-center shrink-0"
    >
      <div className="w-full flex items-center justify-between mb-1 px-1">
        <span className="text-[10px] font-mono font-bold text-cyan-300 uppercase tracking-wider">
          {modeBadge}
        </span>
        <span className="text-[10px] font-mono text-amber-300">
          ({probe.mathX.toFixed(1)}, {probe.mathY.toFixed(1)})
        </span>
      </div>

      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="Đồ thị hàm số động"
        className="overflow-visible"
      >
        <defs>
          <pattern id={`math-grid-${mode}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="0.6"
              strokeOpacity="0.16"
            />
          </pattern>
          <linearGradient id={`curve-grad-${mode}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>

        <rect x="6" y="6" width={w - 12} height={h - 12} rx="8" fill={`url(#math-grid-${mode})`} />

        {/* Coordinate Axes Ox & Oy */}
        <line x1="14" y1={oy} x2={w - 12} y2={oy} stroke="#64748b" strokeWidth="1.5" />
        <path d={`M ${w - 17} ${oy - 4} L ${w - 11} ${oy} L ${w - 17} ${oy + 4}`} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <text x={w - 14} y={oy - 7} fill="#94a3b8" fontSize="10" fontFamily="monospace">
          x
        </text>

        <line x1={ox} y1={h - 10} x2={ox} y2="12" stroke="#64748b" strokeWidth="1.5" />
        <path d={`M ${ox - 4} 17 L ${ox} 11 L ${ox + 4} 17`} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <text x={ox + 6} y="18" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          y
        </text>

        {/* Soft glow under curve */}
        <path
          d={pathD}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="6"
          strokeLinecap="round"
          opacity={0.18}
          strokeDasharray={evolved.strokeDasharray}
          strokeDashoffset={evolved.strokeDashoffset}
        />

        {/* Self-drawing 3B1B Neon Curve */}
        <path
          d={pathD}
          fill="none"
          stroke={`url(#curve-grad-${mode})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={evolved.strokeDasharray}
          strokeDashoffset={evolved.strokeDashoffset}
        />

        {/* Parabola roots & vertex markers */}
        {mode === 'parabola' && featureAlpha > 0.05 && (
          <g opacity={featureAlpha}>
            <circle cx={ox} cy={oy + 1.15 * (h * 0.25)} r="4" fill="#f43f5e" stroke="#ffffff" strokeWidth="1" />
            <text x={ox + 7} y={oy + 1.15 * (h * 0.25) + 4} fill="#fda4af" fontSize="9" fontWeight="bold">
              I
            </text>
            <circle cx={ox - 44} cy={oy} r="3.5" fill="#34d399" />
            <circle cx={ox + 44} cy={oy} r="3.5" fill="#34d399" />
          </g>
        )}

        {/* Live Probe Projections & Tracer Dot */}
        <line
          x1={probe.x}
          y1={oy}
          x2={probe.x}
          y2={probe.y}
          stroke="#fbbf24"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          opacity="0.7"
        />
        <line
          x1={ox}
          y1={probe.y}
          x2={probe.x}
          y2={probe.y}
          stroke="#fbbf24"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          opacity="0.55"
        />
        <circle cx={probe.x} cy={probe.y} r="7" fill="#fbbf24" opacity="0.28" />
        <circle cx={probe.x} cy={probe.y} r="4" fill="#fde047" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
    </div>
  );
};
