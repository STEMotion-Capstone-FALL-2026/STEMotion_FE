import React, { useMemo } from 'react';
import { interpolate } from 'remotion';
import { evolvePath } from '@remotion/paths';
import type { PlottableFunction } from '@/utils/functionOfX';

const RANGE = 5;
const SAMPLES = 240;
const MAX_HEIGHT = 40;

/** 1, 2 or 5 times a power of ten, so that the axis has about four marks. */
const niceStep = (span: number) => {
  const raw = span / 4;
  const unit = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((k) => k * unit).find((step) => step >= raw) ?? raw;
};
const label = (value: number) => Number(value.toFixed(2)).toLocaleString('vi-VN');

interface LiveFunctionPlotProps {
  plotted: PlottableFunction;
  frame: number;
  durationInFrames: number;
  compact?: boolean;
}

/** The graph of the scene's own function on [-5, 5], drawn from left to right with a point moving along it. */
export const LiveFunctionPlot: React.FC<LiveFunctionPlotProps> = ({ plotted, frame, durationInFrames, compact = false }) => {
  const w = compact ? 340 : 440;
  const h = compact ? 210 : 290;
  const pad = 26;

  const { path, points, toX, toY, xTicks, yTicks } = useMemo(() => {
    const values = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const x = -RANGE + (2 * RANGE * i) / SAMPLES;
      return { x, y: plotted.at(x) };
    });
    const seen = values.map((p) => p.y).filter((y) => Number.isFinite(y) && Math.abs(y) <= MAX_HEIGHT);
    let low = Math.min(0, ...seen);
    let high = Math.max(0, ...seen);
    if (high - low < 1e-6) { low = -1; high = 1; }
    const xAt = (x: number) => pad + ((x + RANGE) / (2 * RANGE)) * (w - 2 * pad);
    const yAt = (y: number) => h - pad - ((y - low) / (high - low)) * (h - 2 * pad);
    let d = '';
    let previous: number | null = null;
    const shown: { x: number; y: number }[] = [];
    for (const p of values) {
      if (!Number.isFinite(p.y) || p.y < low || p.y > high) { previous = null; continue; }
      // A jump over most of the height is a break such as the one of 1/x, not a line to draw.
      const broken = previous === null || Math.abs(p.y - previous) > (high - low) * 0.6;
      d += `${broken ? 'M' : 'L'} ${xAt(p.x).toFixed(2)} ${yAt(p.y).toFixed(2)} `;
      previous = p.y;
      shown.push(p);
    }
    const step = niceStep(high - low);
    const marks: number[] = [];
    for (let y = Math.ceil(low / step) * step; y <= high + 1e-9; y += step) if (Math.abs(y) > step / 2) marks.push(y);
    return { path: d.trim(), points: shown, toX: xAt, toY: yAt, xTicks: [-4, -2, 2, 4], yTicks: marks };
  }, [plotted, w, h]);

  if (points.length < 2) return null;

  const progress = interpolate(frame, [6, Math.max(28, Math.round(durationInFrames * 0.58))], [0.02, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const drawn = evolvePath(progress, path);
  const probe = points[Math.floor(progress * (points.length - 1))];

  return (
    <div data-live-plot="true" className="rounded-xl bg-slate-950/75 border border-cyan-400/30 px-3 py-2 flex flex-col items-center justify-center shrink-0">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Đồ thị hàm số" className="overflow-visible">
        <line x1={pad - 10} y1={toY(0)} x2={w - pad + 12} y2={toY(0)} stroke="#94a3b8" strokeWidth="1.5" />
        <path d={`M ${w - pad + 6} ${toY(0) - 4} L ${w - pad + 12} ${toY(0)} L ${w - pad + 6} ${toY(0) + 4}`} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <line x1={toX(0)} y1={h - pad + 10} x2={toX(0)} y2={pad - 12} stroke="#94a3b8" strokeWidth="1.5" />
        <path d={`M ${toX(0) - 4} ${pad - 6} L ${toX(0)} ${pad - 12} L ${toX(0) + 4} ${pad - 6}`} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        <g fill="#cbd5e1" fontSize="13">
          <text x={w - pad + 12} y={toY(0) - 9} textAnchor="middle" fontStyle="italic">{plotted.variable}</text>
          <text x={toX(0) + 10} y={pad - 6} fontStyle="italic">{plotted.name}</text>
          <text x={toX(0) - 6} y={toY(0) + 15} textAnchor="end">O</text>
          {xTicks.map((x) => (
            <g key={x}>
              <line x1={toX(x)} y1={toY(0) - 3} x2={toX(x)} y2={toY(0) + 3} stroke="#94a3b8" />
              <text x={toX(x)} y={toY(0) + 16} textAnchor="middle">{label(x)}</text>
            </g>
          ))}
          {yTicks.map((y) => (
            <g key={y}>
              <line x1={toX(0) - 3} y1={toY(y)} x2={toX(0) + 3} y2={toY(y)} stroke="#94a3b8" />
              <text x={toX(0) - 7} y={toY(y) + 4} textAnchor="end">{label(y)}</text>
            </g>
          ))}
        </g>
        <path d={path} fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" strokeDasharray={drawn.strokeDasharray} strokeDashoffset={drawn.strokeDashoffset} />
        <circle cx={toX(probe.x)} cy={toY(probe.y)} r="5" fill="#fde047" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
    </div>
  );
};
