'use client';

import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ChemicalReactionProps } from '@/types/stem';
import { renderLatexToString } from '@/utils/latex';
import { FlatStage } from '../flat/FlatStage';
import { LegoBlock } from '../lego/LegoBlock';

export const ChemicalReaction: React.FC<ChemicalReactionProps> = ({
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
}) => {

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

  // Entry animation
  const cardScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  const flaskBubble = (offset: number) => {
    const y = ((frame * 2.5 + offset * 30) % 90);
    const opacity = interpolate(y, [0, 20, 70, 90], [0, 0.9, 0.8, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return { y, opacity };
  };

  return (
    <FlatStage ambience="cell" className="flex flex-col justify-between p-14">

      {/* Header */}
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

      {/* Main Content Area */}
      <div
        style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
        className={`flex-1 my-5 ${cardWidthClass('medium', cardWidth)} mx-auto w-full grid grid-cols-12 gap-8 items-center relative z-10`}
      >
        {/* Left Column: Animated Flask Graphic */}
        <LegoBlock id="flask-card" label="Mô phỏng Bình phản ứng" kind="diagram" className="col-span-5 h-full">
          <div className={`${getThemeClass()} rounded-2xl p-6 flex flex-col items-center justify-center relative shadow-2xl backdrop-blur-md h-full`}>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
              Mô Phỏng Ống Nghiệm / Bình Phản Ứng
            </span>

            <svg width="220" height="240" viewBox="0 0 200 240" className="overflow-visible">
              {/* Flask Glass Body */}
              <path
                d="M85 30 L85 80 L35 190 A25 25 0 0 0 55 220 L145 220 A25 25 0 0 0 165 190 L115 80 L115 30 Z"
                fill="rgba(15, 23, 42, 0.7)"
                stroke="#64748b"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              {/* Liquid Fill */}
              <path
                d="M50 170 L62 195 A15 15 0 0 0 75 208 L125 208 A15 15 0 0 0 138 195 L150 170 Z"
                fill={flaskColor}
                fillOpacity="0.45"
              />
              {/* Flask Rim Top */}
              <ellipse cx="100" cy="30" rx="18" ry="6" fill="none" stroke="#94a3b8" strokeWidth="3" />

              {/* Rising Bubbles */}
              {[15, 45, 75, 105].map((seed, i) => {
                const { y, opacity } = flaskBubble(seed);
                return (
                  <circle
                    key={i}
                    cx={75 + (i * 18)}
                    cy={200 - y}
                    r={4 + (i % 3)}
                    fill="#ffffff"
                    opacity={opacity}
                  />
                );
              })}
            </svg>

            <div className="mt-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>Điều kiện: {condition}</span>
            </div>
          </div>
        </LegoBlock>

        {/* Right Column: Chemical Equation & Observation Data */}
        <div className="col-span-7 flex flex-col justify-between h-full space-y-4">
          {/* Reaction Equation Box with KaTeX */}
          <LegoBlock id="equation-card" label="Khung Phương trình Hóa học" kind="formula">
            <div className={`${getSubCardThemeClass('bg-gradient-to-r from-slate-900 to-indigo-950/60 border border-indigo-500/30 shadow-xl', 'border-indigo-400')} rounded-2xl p-6 text-center`}>
              <span className="text-[11px] font-mono text-indigo-300 uppercase tracking-widest block mb-1">
                Phương Trình Hóa Học
              </span>
              <div
                style={{ fontSize: `var(--lego-font-size, ${equationFontSize}px)` }}
                className="text-indigo-100 font-bold py-2 font-serif overflow-x-auto transition-all"
                dangerouslySetInnerHTML={renderLatex(equation)}
              />
            </div>
          </LegoBlock>

          {/* Reactants vs Products */}
          <div className="grid grid-cols-2 gap-4">
            <LegoBlock id="reactants-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 0, 2) } : undefined} label="Thẻ Chất tham gia" kind="card">
              <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-slate-800', 'border-amber-400')} rounded-xl p-4 h-full`}>
                <span className="text-[11px] font-bold text-amber-400 block mb-1 font-mono uppercase">
                  Chất Tham Gia (Reactants)
                </span>
                <p
                  style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }}
                  className="text-slate-200 font-medium leading-snug transition-all"
                >
                  {reactants}
                </p>
              </div>
            </LegoBlock>
            <LegoBlock id="products-box" style={motionVersion === 1 ? { opacity: sceneBeat(frame, durationInFrames, 1, 2) } : undefined} label="Thẻ Sản phẩm" kind="card">
              <div className={`${getSubCardThemeClass('bg-slate-900/80 border border-slate-800', 'border-emerald-400')} rounded-xl p-4 h-full`}>
                <span className="text-[11px] font-bold text-emerald-400 block mb-1 font-mono uppercase">
                  Sản Phẩm Thu Được (Products)
                </span>
                <p
                  style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }}
                  className="text-slate-200 font-medium leading-snug transition-all"
                >
                  {products}
                </p>
              </div>
            </LegoBlock>
          </div>

          {/* Observation Callout */}
          <LegoBlock id="observation-banner" label="Khung Hiện tượng Quan sát" kind="subtitle">
            <div className={`${getSubCardThemeClass('bg-rose-950/30 border border-rose-500/30', 'border-rose-400')} rounded-xl p-4 flex items-start gap-3`}>
              <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center text-sm font-bold shrink-0">
                🧪
              </div>
              <div>
                <span className="text-xs font-bold text-rose-300 block">Hiện tượng thực nghiệm quan sát:</span>
                <p
                  style={{ fontSize: `var(--lego-font-size, ${textFontSize}px)` }}
                  className="text-slate-300 mt-0.5 leading-relaxed transition-all"
                >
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
