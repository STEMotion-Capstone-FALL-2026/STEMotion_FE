'use client';

import { sceneReveal } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MathFormulaProps } from '@/types/stem';
import { renderLatexToString } from '@/utils/latex';
import { FlatStage } from '../flat/FlatStage';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { getSceneDirector, resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';
import { LiveFunctionPlot } from './LiveFunctionPlot';

export const MathFormulaStep: React.FC<MathFormulaProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title = 'Công Thức Trọng Tâm',
    latex = 'f(x) = ax^2 + bx + c',
    steps,
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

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

  const renderLatex = renderLatexToString;

  const mainFormulaScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  const focusEnabled = getSceneDirector(props).focusMode !== 'off';
  const activeStepIdx = Math.min(
    safeSteps.length - 1,
    Math.max(0, Math.floor((Math.max(0, frame - 20) / Math.max(1, durationInFrames - 28)) * safeSteps.length))
  );

  const headerNode = (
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
  );

  if (variant === 'sidebar-derivation') {
    return (
      <FlatStage ambience="lab" className="flex flex-col justify-between p-14">
        {headerNode}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`flex-1 my-5 mx-auto ${cardWidthClass('broad', cardWidth)} w-full grid grid-cols-12 gap-8 items-center relative z-10 min-h-0`}
        >
          {/* Left 5 cols: Pinned Core Formula */}
          <LegoBlock id="formula-card" label="Khung Công thức Cốt lõi (KaTeX)" kind="formula" className="col-span-5 h-full">
            <div
              style={{ transform: `scale(${mainFormulaScale})` }}
              className={`w-full h-full ${getThemeClass()} rounded-2xl p-8 flex flex-col items-center justify-center text-center`}
            >
              <span className="px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-xs uppercase font-mono text-blue-300 font-bold mb-5 tracking-widest">
                Biểu thức Gốc
              </span>
              <div
                style={{ fontSize: `var(--lego-font-size, ${Math.round(formulaFontSize * 0.95)}px)` }}
                className="text-blue-200 font-serif py-3 overflow-x-auto max-w-full"
                dangerouslySetInnerHTML={renderLatex(latex)}
              />
              <LegoBlock id="live-plot" label="Đồ thị Mô phỏng Động (Oxy)" kind="diagram" className="mt-4">
                <LiveFunctionPlot latex={latex} frame={frame} durationInFrames={durationInFrames} compact />
              </LegoBlock>
            </div>
          </LegoBlock>

          {/* Right 7 cols: Vertical Step-by-Step Derivation Stack */}
          <div className="col-span-7 flex flex-col justify-center gap-3.5 h-full">
            {safeSteps.map((step, idx) => {
              const stepDelay = 20 + idx * 22;
              const stepOpacity = sceneReveal(frame, durationInFrames, motionVersion, idx, safeSteps.length, [stepDelay, stepDelay + 14]);
              return (
                <LegoBlock key={idx} id={`step-${idx}`} label={`Thẻ Bước #${idx + 1}`} kind="step">
                  <div
                    style={{
                      opacity: stepOpacity,
                      transform: `translateX(${(1 - stepOpacity) * 32}px)`,
                    }}
                    className={`${getStepThemeClass()} rounded-xl px-5 py-4 flex items-center gap-4 border-l-4 border-l-amber-400`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono font-black text-sm flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-amber-300 uppercase font-mono">{step.label}</span>
                        <span className="text-xs text-slate-400 truncate">{step.explanation}</span>
                      </div>
                      <div
                        style={{ fontSize: `var(--lego-font-size, ${stepFormulaFontSize}px)` }}
                        className="text-slate-100 font-mono overflow-x-auto max-w-full"
                        dangerouslySetInnerHTML={renderLatex(step.latexSnippet)}
                      />
                    </div>
                  </div>
                </LegoBlock>
              );
            })}
          </div>
        </div>
      </FlatStage>
    );
  }

  if (variant === 'spotlight-focus') {
    const progressRatio = Math.max(0, Math.min(0.999, frame / Math.max(1, durationInFrames)));
    const activeIdx = Math.min(safeSteps.length - 1, Math.floor(progressRatio * safeSteps.length));

    return (
      <FlatStage ambience="lab" className="flex flex-col justify-between p-14">
        {headerNode}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`flex-1 my-4 mx-auto ${cardWidthClass('broad', cardWidth)} w-full flex flex-col justify-between gap-5 relative z-10`}
        >
          {/* Compact Top Formula Pill */}
          <LegoBlock id="formula-card" label="Khung Công thức Cốt lõi (KaTeX)" kind="formula" className="w-full">
            <div className={`${getThemeClass()} rounded-2xl px-8 py-4 flex items-center justify-between gap-6`}>
              <span className="text-xs uppercase font-mono text-blue-300 font-bold tracking-widest shrink-0">
                Công thức nền tảng
              </span>
              <div
                style={{ fontSize: `var(--lego-font-size, ${Math.round(formulaFontSize * 0.85)}px)` }}
                className="text-blue-200 font-serif overflow-x-auto"
                dangerouslySetInnerHTML={renderLatex(latex)}
              />
            </div>
          </LegoBlock>

          {/* Step Cards with Spotlight on Active Step */}
          <div className={`grid ${stepGridColsClass} gap-5 items-stretch flex-1`}>
            {safeSteps.map((step, idx) => {
              const isFocused = idx === activeIdx;
              return (
                <LegoBlock key={idx} id={`step-${idx}`} label={`Thẻ Bước #${idx + 1}`} kind="step" className="h-full">
                  <div
                    style={{
                      transform: `scale(${isFocused ? 1.03 : 0.96})`,
                      opacity: isFocused ? 1 : 0.58,
                    }}
                    className={`${getStepThemeClass()} rounded-2xl p-6 h-full flex flex-col justify-between ${
                      isFocused ? 'ring-2 ring-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.22)]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`px-2.5 py-0.5 rounded font-mono text-xs font-bold ${
                          isFocused ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-amber-400'
                        }`}>
                          BƯỚC {idx + 1}
                        </span>
                        <span className="text-xs text-slate-300 font-semibold">{step.label}</span>
                      </div>
                      <div
                        style={{ fontSize: `var(--lego-font-size, ${Math.round(stepFormulaFontSize * 1.12)}px)` }}
                        className="text-slate-50 font-mono py-3 overflow-x-auto max-w-full"
                        dangerouslySetInnerHTML={renderLatex(step.latexSnippet)}
                      />
                    </div>
                    <p
                      style={{ fontSize: `var(--lego-font-size, ${Math.round(stepTextFontSize * 1.1)}px)` }}
                      className="text-slate-300 leading-relaxed pt-3 border-t border-slate-700/60"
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
  }

  if (variant === 'compact-proof') {
    return (
      <FlatStage ambience="lab" className="flex flex-col justify-between p-14">
        {headerNode}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`my-auto mx-auto ${cardWidthClass('medium', cardWidth)} w-full ${getThemeClass()} rounded-3xl p-8 space-y-4 relative z-10`}
        >
          <LegoBlock id="formula-card" label="Khung Công thức Cốt lõi (KaTeX)" kind="formula" className="w-full">
            <div className="pb-4 border-b border-blue-400/25 flex items-center justify-between gap-6">
              <span className="px-3 py-1 rounded bg-blue-500/20 text-blue-300 font-mono text-xs font-bold uppercase">
                Đề bài / Công thức
              </span>
              <div
                style={{ fontSize: `var(--lego-font-size, ${Math.round(formulaFontSize * 0.92)}px)` }}
                className="text-blue-200 font-serif overflow-x-auto"
                dangerouslySetInnerHTML={renderLatex(latex)}
              />
            </div>
          </LegoBlock>

          <div className="space-y-2.5">
            {safeSteps.map((step, idx) => {
              const stepDelay = 20 + idx * 20;
              const stepOpacity = sceneReveal(frame, durationInFrames, motionVersion, idx, safeSteps.length, [stepDelay, stepDelay + 14]);
              return (
                <LegoBlock key={idx} id={`step-${idx}`} label={`Thẻ Bước #${idx + 1}`} kind="step">
                  <div
                    style={{ opacity: stepOpacity }}
                    className="grid grid-cols-12 gap-4 items-center px-4 py-3 rounded-xl bg-slate-950/45 border border-slate-800/80"
                  >
                    <div className="col-span-3 flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-400">({idx + 1})</span>
                      <span className="text-xs font-semibold text-slate-300 truncate">{step.label}</span>
                    </div>
                    <div
                      style={{ fontSize: `var(--lego-font-size, ${stepFormulaFontSize}px)` }}
                      className="col-span-5 text-slate-100 font-mono overflow-x-auto"
                      dangerouslySetInnerHTML={renderLatex(step.latexSnippet)}
                    />
                    <p
                      style={{ fontSize: `var(--lego-font-size, ${stepTextFontSize}px)` }}
                      className="col-span-4 text-slate-300 text-right leading-snug"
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
  }

  return (
    <FlatStage ambience="lab" className="flex flex-col justify-between p-16">
      {headerNode}

      {/* Main Core Formula Box + Live 3B1B Coordinate Plot */}
      <div
        style={{ transform: `scale(${mainFormulaScale * (cardScale || 1.0)})`, transformOrigin: 'center center' }}
        className={`my-auto mx-auto ${cardWidthClass('broad', cardWidth)} w-full flex items-stretch justify-center gap-6 relative z-10`}
      >
        <LegoBlock id="formula-card" label="Khung Công thức Cốt lõi (KaTeX)" kind="formula" className="flex-1 min-w-0">
          <div className={`w-full h-full ${getThemeClass()} rounded-2xl p-7 flex flex-col items-center justify-center`}>
            <div className="text-xs uppercase font-mono text-blue-400 font-semibold mb-3 tracking-widest">
              Công thức cốt lõi (Main Equation)
            </div>
            <div
              style={{ fontSize: `var(--lego-font-size, ${formulaFontSize}px)` }}
              className="text-blue-300 font-serif py-2 overflow-x-auto max-w-full"
              dangerouslySetInnerHTML={renderLatex(latex)}
            />
            <HandDrawnHighlight kind="underline" color="#38bdf8" startFrame={16} width={260} height={14} className="mt-1" />
          </div>
        </LegoBlock>

        <LegoBlock id="live-plot" label="Đồ thị Mô phỏng Động (Oxy)" kind="diagram" className="shrink-0 flex">
          <LiveFunctionPlot latex={latex} frame={frame} durationInFrames={durationInFrames} />
        </LegoBlock>
      </div>

      {/* Progressive Step Breakdown */}
      <div
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center bottom',
        }}
        className={`w-full mx-auto ${cardWidthClass('broad', cardWidth)} relative z-10`}
      >
        <div className={`grid ${stepGridColsClass} gap-6`}>
          {safeSteps.map((step, idx) => {
            const stepDelay = 25 + idx * 25;
            const stepOpacity = sceneReveal(frame, durationInFrames, motionVersion, idx, safeSteps.length, [stepDelay, stepDelay + 15]);
            const stepTranslateY = 20 * (1 - stepOpacity);
            const isStepFocused = focusEnabled && frame >= 24 && idx === activeStepIdx && stepOpacity > 0.6;

            return (
              <LegoBlock key={idx} id={`step-${idx}`} label={`Thẻ Bước #${idx + 1}`} kind="step">
                <div
                  style={{
                    opacity: stepOpacity,
                    transform: `translateY(${stepTranslateY}px) scale(${isStepFocused ? 1.025 : 1})`,
                  }}
                  className={`${getStepThemeClass()} rounded-xl p-5 relative h-full transition-shadow ${
                    isStepFocused ? 'ring-2 ring-amber-400/80 shadow-[0_0_26px_rgba(251,191,36,0.2)]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-amber-400 font-mono">BƯỚC {idx + 1}</span>
                    <span className="text-xs text-slate-400">{step.label}</span>
                  </div>
                  <div
                    style={{ fontSize: `var(--lego-font-size, ${stepFormulaFontSize}px)` }}
                    className="text-slate-100 font-mono py-1.5 overflow-x-auto max-w-full"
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
