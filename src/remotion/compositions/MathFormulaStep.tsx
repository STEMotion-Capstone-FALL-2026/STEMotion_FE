'use client';

import { sceneReveal } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MathFormulaProps } from '@/types/stem';
import { renderLatexToString } from '@/utils/latex';
import { FlatStage } from '../flat/FlatStage';
import { LegoBlock } from '../lego/LegoBlock';

export const MathFormulaStep: React.FC<MathFormulaProps> = ({
  motionVersion,
  durationInFrames = 150,
  title = 'Công Thức Trọng Tâm',
  latex = 'f(x) = ax^2 + bx + c',
  steps,
  customFontSize,
  cardScale,
  cardTheme = 'dark',
  cardWidth = 'standard',
}) => {
  const safeSteps = Array.isArray(steps) && steps.length > 0 ? steps : [
    { label: 'Bước 1', latexSnippet: 'a \\neq 0', explanation: 'Điều kiện xác định của phương trình' },
    { label: 'Bước 2', latexSnippet: '\\Delta = b^2 - 4ac', explanation: 'Biệt thức quyết định số nghiệm' },
    { label: 'Bước 3', latexSnippet: 'x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}', explanation: 'Nghiệm tổng quát của phương trình' },
  ];
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();


  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-blue-400 shadow-[0_0_40px_rgba(59,130,246,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/90 backdrop-blur-xl border border-blue-500/40 shadow-2xl';
    }
  };

  const baseSize = customFontSize || 30;
  const formulaFontSize = Math.round(baseSize * 1.4);
  const stepFormulaFontSize = Math.max(16, Math.round(baseSize * 0.72));
  const stepTextFontSize = Math.max(12, Math.round(baseSize * 0.45));

  const stepGridColsClass =
    safeSteps.length <= 1
      ? 'grid-cols-1 max-w-2xl mx-auto w-full'
      : safeSteps.length === 2
      ? 'grid-cols-2'
      : safeSteps.length === 4
      ? 'grid-cols-4'
      : 'grid-cols-3';

  // Render LaTeX safely
  const renderLatex = renderLatexToString;

  const mainFormulaScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  const getStepThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/90 border border-blue-400/50 shadow-md';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-md border border-white/15 shadow-md';
      case 'light':
        return 'bg-slate-800/80 border border-slate-600/60 shadow-md';
      default:
        return 'bg-slate-900/70 border border-slate-800 backdrop-blur-sm';
    }
  };

  return (
    <FlatStage ambience="lab" className="flex flex-col justify-between p-16">

      {/* Header */}
      <LegoBlock id="header" label="Thanh Tiêu đề (Header)" kind="title" className="relative z-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded bg-blue-600/20 text-blue-400 font-mono text-xs font-bold uppercase tracking-wider border border-blue-500/30">
              MATH FORMULA STEP
            </span>
            <h2 className="text-3xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
          </div>
          <span className="text-sm text-slate-400 font-mono">KaTeX Realtime Engine</span>
        </div>
      </LegoBlock>

      {/* Main Core Formula Box */}
      <LegoBlock id="formula-card" label="Khung Công thức Cốt lõi (KaTeX)" kind="formula" className={`my-auto mx-auto ${cardWidthClass('narrow', cardWidth)} w-full relative z-10`}>
        <div 
          style={{ transform: `scale(${mainFormulaScale * (cardScale || 1.0)})`, transformOrigin: 'center center' }}
          className={`w-full ${getThemeClass()} rounded-2xl p-8 flex flex-col items-center`}
        >
          <div className="text-xs uppercase font-mono text-blue-400 font-semibold mb-3 tracking-widest">
            Công thức cốt lõi (Main Equation)
          </div>
          <div 
            style={{ fontSize: `var(--lego-font-size, ${formulaFontSize}px)` }}
            className="text-blue-300 font-serif py-2 overflow-x-auto max-w-full transition-all"
            dangerouslySetInnerHTML={renderLatex(latex)}
          />
        </div>
      </LegoBlock>

      {/* Progressive Step Breakdown */}
      <div
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center bottom',
          transition: 'transform 0.2s ease',
        }}
        className={`w-full mx-auto ${cardWidthClass('broad', cardWidth)} relative z-10`}
      >
        <div className={`grid ${stepGridColsClass} gap-6`}>
          {safeSteps.map((step, idx) => {
            const stepDelay = 25 + idx * 25;
            const stepOpacity = sceneReveal(frame, durationInFrames, motionVersion, idx, safeSteps.length, [stepDelay, stepDelay + 15]);
            const stepTranslateY = 20 * (1 - stepOpacity);

            return (
              <LegoBlock key={idx} id={`step-${idx}`} label={`Thẻ Bước #${idx + 1}`} kind="step">
                <div
                  style={{
                    opacity: stepOpacity,
                    transform: `translateY(${stepTranslateY}px)`,
                  }}
                  className={`${getStepThemeClass()} rounded-xl p-5 relative transition-colors h-full`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-amber-400 font-mono">BƯỚC {idx + 1}</span>
                    <span className="text-xs text-slate-400">{step.label}</span>
                  </div>
                  <div
                    style={{ fontSize: `var(--lego-font-size, ${stepFormulaFontSize}px)` }}
                    className="text-slate-100 font-mono py-1.5 overflow-x-auto max-w-full transition-all"
                    dangerouslySetInnerHTML={renderLatex(step.latexSnippet)}
                  />
                  <p
                    style={{ fontSize: `var(--lego-font-size, ${stepTextFontSize}px)` }}
                    className="text-slate-400 mt-2 leading-relaxed break-words"
                  >
                    {step.explanation}
                  </p>
                </div>
              </LegoBlock>
            );
          })}
        </div>
      </div>

    </FlatStage>
  );
};
