'use client';

import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { GeometrySpaceProps } from '@/types/stem';
import { renderLatexToString } from '@/utils/latex';
import { FlatStage } from '../flat/FlatStage';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

export const GeometrySpace: React.FC<GeometrySpaceProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title,
    shapeType = 'pythagoras_triangle',
    theoremName = 'Định Lý Pytago (Pythagorean Theorem)',
    formulaLatex = 'a^2 + b^2 = c^2',
    dimensions = { a: 3, b: 4, c: 5 },
    explanation = 'Trong tam giác vuông, bình phương độ dài cạnh huyền bằng tổng bình phương hai cạnh góc vuông.',
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const isShapeRight = resolveLayoutVariant(props) === 'shape-right';

  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-cyan-400 shadow-[0_0_35px_rgba(6,182,212,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/80 border border-slate-800 shadow-2xl';
    }
  };

  const getSubCardThemeClass = (defaultClass: string, contrastBorder: string) => {
    switch (cardTheme) {
      case 'contrast':
        return `bg-slate-950/95 border-2 ${contrastBorder} shadow-[0_0_24px_rgba(6,182,212,0.2)]`;
      case 'glass':
        return 'bg-slate-900/35 backdrop-blur-xl border border-white/20 shadow-xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-lg';
      default:
        return defaultClass;
    }
  };

  const baseSize = customFontSize || 30;
  const frame = useCurrentFrame();
  const areaReveal = (index: number) => motionVersion === 1 ? sceneBeat(frame, durationInFrames, index, 3) : 1;
  const { fps } = useVideoConfig();

  const safeDims = {
    a: typeof dimensions?.a === 'number' ? dimensions.a : 3,
    b: typeof dimensions?.b === 'number' ? dimensions.b : 4,
    c: typeof dimensions?.c === 'number' ? dimensions.c : 5,
  };

  const renderLatex = renderLatexToString;

  const geomSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  const shapeMeta =
    shapeType === 'cone_3d'
      ? {
          stageTitle: 'Mô Hình Hình Nón Tròn Xoay 3D',
          dimLabels: { a: 'Bán kính đáy r', b: 'Chiều cao h', c: 'Đường sinh l' },
        }
      : shapeType === 'circle_trig'
      ? {
          stageTitle: 'Mô Hình Đường Tròn Lượng Giác',
          dimLabels: { a: 'Hình chiếu cos (a)', b: 'Hình chiếu sin (b)', c: 'Bán kính R (c)' },
        }
      : {
          stageTitle: 'Mô Hình Diện Tích Ba Hình Vuông',
          dimLabels: { a: 'Cạnh góc vuông a', b: 'Cạnh góc vuông b', c: 'Cạnh huyền c' },
        };

  const trigAngle = Math.atan2(safeDims.b, safeDims.a);
  const trigR = 88;
  const trigPx = 140 + trigR * Math.cos(trigAngle);
  const trigPy = 135 - trigR * Math.sin(trigAngle);
  const trigDenom = safeDims.c > 0 ? safeDims.c : Math.hypot(safeDims.a, safeDims.b) || 1;
  const coneVolume = ((Math.PI * safeDims.a * safeDims.a * safeDims.b) / 3).toFixed(2);

  return (
    <FlatStage ambience="lab" className="flex flex-col justify-between p-14">

      {/* Header */}
      <LegoBlock id="header" label="Tiêu đề Hình học" kind="title" className="relative z-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded bg-cyan-500/20 text-cyan-400 font-mono text-xs font-bold uppercase tracking-wider border border-cyan-500/30">
              HÌNH HỌC TRỰC QUAN & ĐỊNH LÝ
            </span>
            <h2 className="text-2xl font-extrabold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
          </div>
          <span className="text-xs text-cyan-300/80 font-mono">Dynamic Geometry Canvas</span>
        </div>
      </LegoBlock>

      {/* Main Content Area */}
      <div
        style={{
          transform: `scale(${geomSpring * (cardScale || 1.0)})`,
          transformOrigin: 'center center',
          transition: 'transform 0.2s ease',
        }}
        className={`flex-1 my-4 ${cardWidthClass('broad', cardWidth)} mx-auto w-full grid grid-cols-12 gap-8 items-center relative z-10`}
      >
        {/* Left Column: Geometric SVG Diagram */}
        <LegoBlock id="shape-stage" label="Mô hình Hình học trực quan (SVG)" kind="diagram" className={`col-span-5 h-full ${isShapeRight ? 'order-2' : ''}`}>
          <div className={`${getThemeClass()} rounded-2xl p-6 flex flex-col items-center justify-center relative shadow-2xl backdrop-blur-md h-full`}>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
              {shapeMeta.stageTitle}
            </span>

            {shapeType === 'cone_3d' ? (
              <svg width="280" height="260" viewBox="0 0 280 260" className="overflow-visible">
                <defs>
                  <pattern id="geo-grid-cone" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(56, 189, 248, 0.12)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="280" height="260" rx="12" fill="url(#geo-grid-cone)" />
                {/* Base ellipse */}
                <g opacity={areaReveal(0)}>
                  <ellipse cx="140" cy="198" rx="82" ry="24" fill="rgba(59, 130, 246, 0.22)" stroke="#3b82f6" strokeWidth="2" strokeDasharray="5 4" />
                  <path d="M 58 198 A 82 24 0 0 0 222 198" fill="none" stroke="#3b82f6" strokeWidth="2.5" />
                  <line x1="140" y1="198" x2="222" y2="198" stroke="#60a5fa" strokeWidth="2.5" />
                  <text x="182" y="216" fill="#93c5fd" fontSize="12" fontWeight="bold" textAnchor="middle">
                    r = {safeDims.a}
                  </text>
                </g>

                {/* Cone lateral surface */}
                <g opacity={areaReveal(1)}>
                  <polygon
                    points="140,34 58,198 222,198"
                    fill="rgba(6, 182, 212, 0.16)"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {/* Height axis h */}
                  <line x1="140" y1="34" x2="140" y2="198" stroke="#10b981" strokeWidth="2.5" strokeDasharray="6 4" />
                  <polyline points="140,186 152,186 152,198" fill="none" stroke="#10b981" strokeWidth="2" />
                  <text x="122" y="125" fill="#6ee7b7" fontSize="12" fontWeight="bold" textAnchor="end">
                    h = {safeDims.b}
                  </text>
                </g>

                {/* Slant edge l & apex */}
                <g opacity={areaReveal(2)}>
                  <line x1="140" y1="34" x2="222" y2="198" stroke="#f59e0b" strokeWidth="3" />
                  <circle cx="140" cy="34" r="5" fill="#fbbf24" />
                  <circle cx="140" cy="198" r="4" fill="#38bdf8" />
                  <text x="196" y="110" fill="#fde68a" fontSize="12" fontWeight="bold">
                    l = {safeDims.c}
                  </text>
                </g>
              </svg>
            ) : shapeType === 'circle_trig' ? (
              <svg width="280" height="260" viewBox="0 0 280 260" className="overflow-visible">
                <defs>
                  <pattern id="geo-grid-trig" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(56, 189, 248, 0.12)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="280" height="260" rx="12" fill="url(#geo-grid-trig)" />
                {/* Axes & circle */}
                <g opacity={areaReveal(0)}>
                  <line x1="26" y1="135" x2="256" y2="135" stroke="#475569" strokeWidth="1.5" />
                  <line x1="140" y1="22" x2="140" y2="246" stroke="#475569" strokeWidth="1.5" />
                  <circle cx="140" cy="135" r={trigR} fill="rgba(6, 182, 212, 0.1)" stroke="#38bdf8" strokeWidth="2.5" />
                  <text x="252" y="128" fill="#94a3b8" fontSize="11" fontWeight="bold" textAnchor="end">Ox (cos)</text>
                  <text x="148" y="30" fill="#94a3b8" fontSize="11" fontWeight="bold">Oy (sin)</text>
                </g>

                {/* Right triangle projections */}
                <g opacity={areaReveal(1)}>
                  <polygon
                    points={`140,135 ${trigPx},135 ${trigPx},${trigPy}`}
                    fill="rgba(244, 63, 94, 0.2)"
                    stroke="none"
                  />
                  <line x1="140" y1="135" x2={trigPx} y2="135" stroke="#3b82f6" strokeWidth="3" />
                  <line x1={trigPx} y1="135" x2={trigPx} y2={trigPy} stroke="#10b981" strokeWidth="3" />
                  <line x1="140" y1={trigPy} x2={trigPx} y2={trigPy} stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
                  <text x={(140 + trigPx) / 2} y="152" fill="#93c5fd" fontSize="11" fontWeight="bold" textAnchor="middle">
                    a={safeDims.a}
                  </text>
                  <text x={trigPx + 10} y={(135 + trigPy) / 2 + 4} fill="#6ee7b7" fontSize="11" fontWeight="bold">
                    b={safeDims.b}
                  </text>
                </g>

                {/* Radius R & point M */}
                <g opacity={areaReveal(2)}>
                  <line x1="140" y1="135" x2={trigPx} y2={trigPy} stroke="#f59e0b" strokeWidth="3" />
                  <path
                    d={`M ${140 + 24} 135 A 24 24 0 0 0 ${140 + 24 * Math.cos(trigAngle)} ${135 - 24 * Math.sin(trigAngle)}`}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                  />
                  <circle cx={trigPx} cy={trigPy} r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
                  <text x={trigPx + 10} y={trigPy - 8} fill="#fda4af" fontSize="11" fontWeight="bold">
                    M
                  </text>
                  <text x={(140 + trigPx) / 2 - 14} y={(135 + trigPy) / 2 - 8} fill="#fde68a" fontSize="11" fontWeight="bold">
                    R={safeDims.c}
                  </text>
                </g>
              </svg>
            ) : (
              <svg width="280" height="260" viewBox="0 0 280 260" className="overflow-visible">
                <defs>
                  <pattern id="geo-grid-pyth" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(56, 189, 248, 0.12)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="280" height="260" rx="12" fill="url(#geo-grid-pyth)" />
                {/* Square on side A (left) */}
                <g opacity={areaReveal(0)}>
                  <rect
                    x={110 - 60 * areaReveal(0)}
                    y="110"
                    width={60 * areaReveal(0)}
                    height="60"
                    fill="rgba(59, 130, 246, 0.25)"
                    stroke="#3b82f6"
                    strokeWidth="2"
                  />
                  <text x="75" y="145" fill="#93c5fd" fontSize="11" fontWeight="bold" textAnchor="middle">
                    a² = {safeDims.a * safeDims.a}
                  </text>
                </g>

                {/* Square on side B (bottom) */}
                <g opacity={areaReveal(1)}>
                  <rect
                    x="110"
                    y="170"
                    width="80"
                    height={80 * areaReveal(1)}
                    fill="rgba(16, 185, 129, 0.25)"
                    stroke="#10b981"
                    strokeWidth="2"
                  />
                  <text x="150" y="215" fill="#6ee7b7" fontSize="11" fontWeight="bold" textAnchor="middle">
                    b² = {safeDims.b * safeDims.b}
                  </text>
                </g>

                {/* Triangle ABC */}
                <polygon
                  points="110,110 110,170 190,170"
                  fill="rgba(244, 63, 94, 0.2)"
                  stroke="#f43f5e"
                  strokeWidth="3"
                />

                {/* Right-angle mark at (110, 170) */}
                <polyline points="110,160 120,160 120,170" fill="none" stroke="#f43f5e" strokeWidth="2" />

                {/* Labels on triangle sides */}
                <text x="100" y="145" fill="#ffffff" fontSize="12" fontWeight="bold">
                  a={safeDims.a}
                </text>
                <text x="145" y="165" fill="#ffffff" fontSize="12" fontWeight="bold">
                  b={safeDims.b}
                </text>
                <text x="155" y="135" fill="#fbbf24" fontSize="12" fontWeight="bold">
                  c={safeDims.c}
                </text>

                {/* Square on hypotenuse C (slanted visual outline) */}
                <g opacity={areaReveal(2)}>
                  <polygon
                    points={`110,110 190,170 ${190 + 60 * areaReveal(2)},${170 - 80 * areaReveal(2)} ${110 + 60 * areaReveal(2)},${110 - 80 * areaReveal(2)}`}
                    fill="rgba(245, 158, 11, 0.2)"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                  <text x="180" y="105" fill="#fde68a" fontSize="11" fontWeight="bold" textAnchor="middle">
                    c² = {safeDims.c * safeDims.c}
                  </text>
                </g>
              </svg>
            )}

            <span style={{ opacity: areaReveal(2) }} className="text-[10px] font-mono text-cyan-400 mt-2 text-center">
              {shapeType === 'cone_3d'
                ? `Thể tích: V = ⅓π·r²·h ≈ ${coneVolume}`
                : shapeType === 'circle_trig'
                ? `cos α = ${(safeDims.a / trigDenom).toFixed(2)} • sin α = ${(safeDims.b / trigDenom).toFixed(2)}`
                : `Diện tích: ${safeDims.a * safeDims.a} + ${safeDims.b * safeDims.b} = ${safeDims.c * safeDims.c} (Đẳng thức chuẩn)`}
            </span>
          </div>
        </LegoBlock>

        {/* Right Column: Theorem Name, KaTeX, Proof & Dimensions */}
        <div className="col-span-7 flex flex-col justify-between h-full space-y-4">
          <LegoBlock id="formulas-panel" label="Khung Định lý & Công thức (KaTeX)" kind="formula">
            <div className={`${getSubCardThemeClass('bg-gradient-to-r from-slate-900 to-cyan-950/60 border border-cyan-500/30 shadow-xl', 'border-cyan-400')} rounded-2xl p-6 text-center`}>
              <span className="text-sm font-mono text-cyan-300 uppercase tracking-widest block mb-1" style={{ fontSize: `${Math.max(12, Math.round(baseSize * 0.5))}px` }}>
                {theoremName}
              </span>
              <div
                className="text-3xl text-cyan-100 font-bold py-2 font-serif overflow-x-auto"
                style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 1.15)}px)` }}
                dangerouslySetInnerHTML={renderLatex(formulaLatex)}
              />
            </div>
          </LegoBlock>

          <LegoBlock id="dimensions-row" label="Hàng Thông số Kích thước (a, b, c)" kind="card">
            <div className="grid grid-cols-3 gap-3">
              <LegoBlock id="dim-a" label={`${shapeMeta.dimLabels.a} = ${safeDims.a}`} kind="badge">
                <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-blue-500/30', 'border-blue-400')} rounded-xl p-3 text-center`}>
                  <span className="text-[10px] font-mono text-blue-400 block">{shapeMeta.dimLabels.a}</span>
                  <div className="text-xl font-bold text-blue-200 mt-1" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.8)}px)` }}>{safeDims.a}</div>
                </div>
              </LegoBlock>
              <LegoBlock id="dim-b" label={`${shapeMeta.dimLabels.b} = ${safeDims.b}`} kind="badge">
                <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-emerald-500/30', 'border-emerald-400')} rounded-xl p-3 text-center`}>
                  <span className="text-[10px] font-mono text-emerald-400 block">{shapeMeta.dimLabels.b}</span>
                  <div className="text-xl font-bold text-emerald-200 mt-1" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.8)}px)` }}>{safeDims.b}</div>
                </div>
              </LegoBlock>
              <LegoBlock id="dim-c" label={`${shapeMeta.dimLabels.c} = ${safeDims.c}`} kind="badge">
                <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-amber-500/30', 'border-amber-400')} rounded-xl p-3 text-center`}>
                  <span className="text-[10px] font-mono text-amber-400 block">{shapeMeta.dimLabels.c}</span>
                  <div className="text-xl font-bold text-amber-200 mt-1" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.8)}px)` }}>{safeDims.c}</div>
                </div>
              </LegoBlock>
            </div>
          </LegoBlock>

          <LegoBlock id="properties-panel" label="Khung Ý nghĩa Hình học trực quan" kind="subtitle">
            <div className={`${getSubCardThemeClass('bg-cyan-950/30 border border-cyan-500/30', 'border-cyan-400')} rounded-xl p-4 flex items-start gap-3`}>
              <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-sm font-bold shrink-0">
                📐
              </div>
              <div>
                <span className="text-xs font-bold text-cyan-300 block">Ý nghĩa hình học trực quan:</span>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed" style={{ fontSize: `var(--lego-font-size, ${Math.max(14, Math.round(baseSize * 0.55))}px)` }}>{explanation}</p>
              </div>
            </div>
          </LegoBlock>
        </div>
      </div>

    </FlatStage>
  );
};
