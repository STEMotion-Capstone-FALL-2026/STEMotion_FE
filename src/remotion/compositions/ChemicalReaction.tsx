'use client';

import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ChemicalReactionProps } from '@/types/stem';
import { renderLatexToString } from '@/utils/latex';
import { FlatStage } from '../flat/FlatStage';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { mix } from '../flat/theme';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

export const ChemicalReaction: React.FC<ChemicalReactionProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title,
    equation = '2H_2 + O_2 \\xrightarrow{t^\\circ} 2H_2O',
    reactants = 'Khí Hydro (H2) + Khí Oxy (O2)',
    products = 'Nước (H2O)',
    condition = 'Đốt nóng (t° > 500°C)',
    observation = 'Hỗn hợp phát nổ kèm nhiệt lượng lớn, thành bình xuất hiện hơi nước ngưng tụ.',
    flaskColor = '#38bdf8',
    customFontSize,
    cardScale: userCardScale = 1.0,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-rose-400 shadow-[0_0_40px_rgba(244,63,94,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/80 border border-slate-800/80 shadow-2xl';
    }
  };

  const getSubCardThemeClass = (defaultClass: string, contrastBorder: string) => {
    switch (cardTheme) {
      case 'contrast':
        return `bg-slate-950/95 border-2 ${contrastBorder} shadow-[0_0_24px_rgba(244,63,94,0.2)]`;
      case 'glass':
        return 'bg-slate-900/35 backdrop-blur-xl border border-white/20 shadow-xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-lg';
      default:
        return defaultClass;
    }
  };

  const baseSize = customFontSize || 30;
  const equationFontSize = Math.round(baseSize * 1.3);
  const textFontSize = Math.max(13, Math.round(baseSize * 0.52));
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const renderLatex = renderLatexToString;

  const cardScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  const reactionProgress = interpolate(
    frame,
    [10, Math.max(36, Math.round(durationInFrames * 0.68))],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const safeTargetHex = /^#[0-9a-f]{6}$/i.test(flaskColor) ? flaskColor : '#38bdf8';
  const initialHex = safeTargetHex.toLowerCase() === '#f59e0b' ? '#38bdf8' : '#f59e0b';
  const liveLiquidColor = mix(initialHex, safeTargetHex, reactionProgress);

  const condLower = `${condition || ''} ${equation || ''}`.toLowerCase();
  const obsLower = `${observation || ''} ${products || ''}`.toLowerCase();
  const isHeated = /t\^|t°|đốt|nóng|nhiệt|°c|sôi/.test(condLower);
  const hasPrecipitate = /kết tủa|lắng|↓|cặn/.test(obsLower);
  const parsedTempMatch = /(\d{2,4})\s*°?\s*c/i.exec(condition || '');
  const maxTemp = parsedTempMatch
    ? Math.min(1200, Math.max(45, Number(parsedTempMatch[1])))
    : isHeated
    ? 92
    : 34;
  const currentTemp = Math.round(25 + (maxTemp - 25) * reactionProgress);
  const mercuryFill = interpolate(reactionProgress, [0, 1], [18, 92]);

  const flaskBubble = (offset: number) => {
    const speed = isHeated ? 3.2 : 2.3;
    const y = (frame * speed + offset * 27) % 88;
    const opacity = interpolate(y, [0, 18, 68, 88], [0, 0.92, 0.82, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return { y, opacity };
  };

  const flaskSvg = (compact = false) => {
    const wave = Math.sin(frame * 0.16) * 4.5;
    const levelY = 166 - reactionProgress * 14;
    const pouringActive = frame >= 6 && reactionProgress < 0.72;
    const dropT = (frame * 0.11) % 1;
    const dropY = 14 + dropT * (levelY - 18);

    return (
      <svg
        width={compact ? 210 : 256}
        height={compact ? 195 : 246}
        viewBox="0 0 245 250"
        data-live-reaction="true"
        className="overflow-visible"
      >
        {/* Exothermic / Bunsen heat glow beneath flask */}
        {isHeated && (
          <g opacity={0.55 + 0.35 * Math.sin(frame * 0.28)}>
            <ellipse cx="100" cy="229" rx="46" ry="9" fill="#fb923c" opacity="0.32" />
            <path
              d="M 82 236 Q 90 218 96 232 Q 102 212 108 232 Q 114 220 120 236 Z"
              fill="#f97316"
            />
            <path
              d="M 90 236 Q 97 224 102 234 Q 106 222 112 236 Z"
              fill="#fde047"
            />
          </g>
        )}

        {/* Animated Reagent Pipette & Falling Droplet */}
        {pouringActive && (
          <g>
            <path
              d="M 96 -2 L 96 14 L 100 20 L 104 14 L 104 -2 Z"
              fill="#cbd5e1"
              stroke="#64748b"
              strokeWidth="1.5"
            />
            <circle
              cx="100"
              cy={dropY}
              r="3.8"
              fill={safeTargetHex}
              opacity={dropT > 0.92 ? 0.2 : 0.92}
            />
          </g>
        )}

        {/* Rising Vapor Wisps above mouth */}
        {[0, 1, 2].map((v) => {
          const vy = (frame * 1.4 + v * 16) % 44;
          const vAlpha = reactionProgress * interpolate(vy, [0, 12, 36, 44], [0, 0.45, 0.25, 0]);
          const vx = 94 + v * 6 + Math.sin(frame * 0.1 + v) * 4;
          return (
            <circle
              key={`vap-${v}`}
              cx={vx}
              cy={26 - vy}
              r={4 + v * 1.8}
              fill="#e2e8f0"
              opacity={vAlpha}
            />
          );
        })}

        {/* Erlenmeyer Flask Body */}
        <path
          d="M85 30 L85 80 L35 190 A25 25 0 0 0 55 220 L145 220 A25 25 0 0 0 165 190 L115 80 L115 30 Z"
          fill="rgba(15, 23, 42, 0.72)"
          stroke="#94a3b8"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />

        {/* Color-morphing Liquid with Wavy Meniscus */}
        <path
          d={`M 52 ${levelY} Q 76 ${levelY + wave} 100 ${levelY} Q 124 ${levelY - wave} 148 ${levelY} L 160 194 A 18 18 0 0 1 142 213 L 58 213 A 18 18 0 0 1 40 194 Z`}
          fill={liveLiquidColor}
          fillOpacity={0.62 + 0.18 * reactionProgress}
        />

        {/* Glass Specular Highlight & Measurement Graduations */}
        <path
          d="M 78 88 L 48 182"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.22"
        />
        <path
          d="M 132 140 H 140 M 138 160 H 148 M 144 180 H 154"
          stroke="#cbd5e1"
          strokeWidth="1.5"
          opacity="0.45"
        />

        {/* Settling Precipitate Crystals at bottom */}
        {hasPrecipitate &&
          [0, 1, 2, 3, 4, 5].map((p) => (
            <circle
              key={`ppt-${p}`}
              cx={68 + p * 13}
              cy={207 - (p % 2) * 3}
              r={2.5 + (p % 2)}
              fill="#f8fafc"
              opacity={0.85 * reactionProgress}
            />
          ))}

        {/* Flask Lip */}
        <ellipse cx="100" cy="30" rx="18" ry="5.5" fill="none" stroke="#cbd5e1" strokeWidth="3" />

        {/* Effervescent Gas Bubbles */}
        {[12, 34, 56, 78, 98].map((seed, i) => {
          const { y, opacity } = flaskBubble(seed);
          const bx = 68 + i * 16 + Math.sin(frame * 0.14 + i) * 3;
          return (
            <circle
              key={i}
              cx={bx}
              cy={202 - y * 0.72}
              r={3.2 + (i % 3)}
              fill="#ffffff"
              opacity={opacity * (0.45 + 0.55 * reactionProgress)}
            />
          );
        })}

        {/* Live Laboratory Thermometer Gauge (Right Side) */}
        <g transform="translate(198, 48)">
          <rect
            x="-7"
            y="0"
            width="14"
            height="122"
            rx="7"
            fill="#0f172a"
            stroke="#64748b"
            strokeWidth="2"
          />
          <circle cx="0" cy="126" r="12" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
          <rect
            x="-3.2"
            y={114 - mercuryFill}
            width="6.4"
            height={mercuryFill + 8}
            rx="3.2"
            fill={isHeated ? '#f43f5e' : '#38bdf8'}
          />
          <circle cx="0" cy="126" r="8" fill={isHeated ? '#f43f5e' : '#38bdf8'} />
          <text
            x="0"
            y="-8"
            fill={isHeated ? '#fda4af' : '#7dd3fc'}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
            textAnchor="middle"
          >
            {currentTemp}°C
          </text>
          <text
            x="0"
            y="153"
            fill="#a7f3d0"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
            textAnchor="middle"
          >
            {Math.round(reactionProgress * 100)}%
          </text>
        </g>
      </svg>
    );
  };

  const headerNode = (
    <LegoBlock id="header" label="Tiêu đề Phản ứng" kind="title" className="relative z-10">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded bg-rose-500/20 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider border border-rose-500/30">
            HÓA HỌC • PHẢN ỨNG THỰC NGHIỆM
          </span>
          <h2 className="text-2xl font-extrabold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
        </div>
        <span className="text-xs text-rose-300/80 font-mono">STEM Chemistry Lab 4.0</span>
      </div>
    </LegoBlock>
  );

  if (variant === 'equation-hero') {
    return (
      <FlatStage ambience="cell" className="flex flex-col justify-between p-14">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
          className={`flex-1 my-4 ${cardWidthClass('broad', cardWidth)} mx-auto w-full flex flex-col justify-between gap-5 relative z-10`}
        >
          {/* Top Full-Width Hero Equation */}
          <LegoBlock id="equation-card" label="Khung Phương trình Hóa học" kind="formula">
            <div className={`${getSubCardThemeClass('bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 border border-indigo-500/40 shadow-2xl', 'border-indigo-400')} rounded-2xl px-8 py-5 text-center`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono text-indigo-300 uppercase tracking-widest">Phương Trình Phản Ứng Trung Tâm</span>
                <span className="px-3 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-mono">
                  Điều kiện: {condition}
                </span>
              </div>
              <div
                style={{ fontSize: `var(--lego-font-size, ${Math.round(equationFontSize * 1.1)}px)` }}
                className="text-indigo-100 font-bold py-2 font-serif overflow-x-auto"
                dangerouslySetInnerHTML={renderLatex(equation)}
              />
            </div>
          </LegoBlock>

          {/* 3-Column Bottom Pipeline: Reactants -> Flask -> Products */}
          <div className="grid grid-cols-12 gap-5 items-stretch flex-1">
            <LegoBlock id="reactants-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 0, 2) } : undefined} label="Thẻ Chất tham gia" kind="card" className="col-span-4">
              <div className={`${getSubCardThemeClass('bg-slate-900/85 border border-amber-500/30', 'border-amber-400')} rounded-2xl p-5 h-full flex flex-col justify-center`}>
                <span className="text-xs font-bold text-amber-400 block mb-2 font-mono uppercase">1. Chất Tham Gia</span>
                <p style={{ fontSize: `var(--lego-font-size, ${Math.round(textFontSize * 1.1)}px)` }} className="text-slate-100 font-semibold leading-relaxed">
                  {reactants}
                </p>
              </div>
            </LegoBlock>

            <LegoBlock id="flask-card" label="Mô phỏng Bình phản ứng" kind="diagram" className="col-span-4">
              <div className={`${getThemeClass()} rounded-2xl p-4 h-full flex flex-col items-center justify-center`}>
                {flaskSvg(true)}
              </div>
            </LegoBlock>

            <LegoBlock id="products-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 1, 2) } : undefined} label="Thẻ Sản phẩm" kind="card" className="col-span-4">
              <div className={`${getSubCardThemeClass('bg-slate-900/85 border border-emerald-500/30', 'border-emerald-400')} rounded-2xl p-5 h-full flex flex-col justify-center`}>
                <span className="text-xs font-bold text-emerald-400 block mb-2 font-mono uppercase">2. Sản Phẩm Tạo Thành</span>
                <p style={{ fontSize: `var(--lego-font-size, ${Math.round(textFontSize * 1.1)}px)` }} className="text-slate-100 font-semibold leading-relaxed">
                  {products}
                </p>
              </div>
            </LegoBlock>
          </div>

          <LegoBlock id="observation-banner" label="Khung Hiện tượng Quan sát" kind="subtitle">
            <div className={`${getSubCardThemeClass('bg-rose-950/30 border border-rose-500/30', 'border-rose-400')} rounded-xl px-5 py-3 flex items-center gap-3`}>
              <span className="text-base shrink-0">🧪</span>
              <span className="text-xs font-bold text-rose-300 shrink-0 uppercase font-mono">Hiện tượng:</span>
              <p style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }} className="text-slate-200 leading-snug">
                {observation}
              </p>
            </div>
          </LegoBlock>
        </div>
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="cell" className="flex flex-col justify-between p-14">
      {headerNode}

      <div
        style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
        className={`flex-1 my-5 ${cardWidthClass('medium', cardWidth)} mx-auto w-full grid grid-cols-12 gap-8 items-center relative z-10`}
      >
        <LegoBlock id="flask-card" label="Mô phỏng Bình phản ứng" kind="diagram" className="col-span-5 h-full">
          <div className={`${getThemeClass()} rounded-2xl p-6 flex flex-col items-center justify-center relative shadow-2xl backdrop-blur-md h-full`}>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
              Mô Phỏng Ống Nghiệm / Bình Phản Ứng
            </span>
            {flaskSvg(false)}
            <div className="mt-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>Điều kiện: {condition}</span>
            </div>
          </div>
        </LegoBlock>

        <div className="col-span-7 flex flex-col justify-between h-full space-y-4">
          <LegoBlock id="equation-card" label="Khung Phương trình Hóa học" kind="formula">
            <div className={`${getSubCardThemeClass('bg-gradient-to-r from-slate-900 to-indigo-950/60 border border-indigo-500/30 shadow-xl', 'border-indigo-400')} rounded-2xl p-6 text-center`}>
              <span className="text-[11px] font-mono text-indigo-300 uppercase tracking-widest block mb-1">
                Phương Trình Hóa Học
              </span>
              <div
                style={{ fontSize: `var(--lego-font-size, ${equationFontSize}px)` }}
                className="text-indigo-100 font-bold py-2 font-serif overflow-x-auto"
                dangerouslySetInnerHTML={renderLatex(equation)}
              />
              <div className="flex justify-center">
                <HandDrawnHighlight kind="underline" color="#818cf8" startFrame={18} width={250} height={14} />
              </div>
            </div>
          </LegoBlock>

          <div className="grid grid-cols-2 gap-4">
            <LegoBlock id="reactants-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 0, 2) } : undefined} label="Thẻ Chất tham gia" kind="card">
              <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-slate-800', 'border-amber-400')} rounded-xl p-4 h-full`}>
                <span className="text-[11px] font-bold text-amber-400 block mb-1 font-mono uppercase">
                  Chất Tham Gia (Reactants)
                </span>
                <p style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }} className="text-slate-200 font-medium leading-snug">
                  {reactants}
                </p>
              </div>
            </LegoBlock>
            <LegoBlock id="products-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 1, 2) } : undefined} label="Thẻ Sản phẩm" kind="card">
              <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-slate-800', 'border-emerald-400')} rounded-xl p-4 h-full`}>
                <span className="text-[11px] font-bold text-emerald-400 block mb-1 font-mono uppercase">
                  Sản Phẩm Thu Được (Products)
                </span>
                <p style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }} className="text-slate-200 font-medium leading-snug">
                  {products}
                </p>
              </div>
            </LegoBlock>
          </div>

          <LegoBlock id="observation-banner" label="Khung Hiện tượng Quan sát" kind="subtitle">
            <div className={`${getSubCardThemeClass('bg-rose-950/30 border border-rose-500/30', 'border-rose-400')} rounded-xl p-4 flex items-start gap-3`}>
              <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center text-sm font-bold shrink-0">
                🧪
              </div>
              <div>
                <span className="text-xs font-bold text-rose-300 block">Hiện tượng thực nghiệm quan sát:</span>
                <p style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }} className="text-slate-300 mt-0.5 leading-relaxed">
                  {observation}
                </p>
              </div>
            </div>
          </LegoBlock>
        </div>
      </div>
    </FlatStage>
  );
};
