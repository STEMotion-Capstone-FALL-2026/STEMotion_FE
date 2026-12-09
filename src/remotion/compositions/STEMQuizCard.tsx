'use client';

import { quizOptions } from '../../lib/quizOptions';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { STEMQuizProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';
import { QuizConfettiBurst } from '../mascot/StemMascotCompanion';

const KAHOOT_TILE_STYLES = [
  { bg: 'bg-blue-700/85 border-blue-400/70 text-white', badge: 'bg-blue-950/70 text-blue-200', symbol: '▲' },
  { bg: 'bg-rose-700/85 border-rose-400/70 text-white', badge: 'bg-rose-950/70 text-rose-200', symbol: '◆' },
  { bg: 'bg-amber-600/85 border-amber-300/70 text-white', badge: 'bg-amber-950/70 text-amber-100', symbol: '●' },
  { bg: 'bg-emerald-700/85 border-emerald-400/70 text-white', badge: 'bg-emerald-950/70 text-emerald-200', symbol: '■' },
];

export const STEMQuizCard: React.FC<STEMQuizProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title = 'Câu Hỏi Trắc Nghiệm',
    question = 'Hãy lựa chọn phương án chính xác nhất:',
    options,
    correctIndex = 0,
    hint = '',
    explanation = 'Ghi nhớ bản chất quy luật để suy luận chính xác.',
    customFontSize,
    cardScale: userCardScale = 1.0,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

  const safeOptions = quizOptions(options);
  const baseSize = customFontSize || 30;
  const questionFontSize = Math.round(baseSize * 0.9);
  const optionFontSize = Math.max(14, Math.round(baseSize * 0.65));
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  const answerRevealFrame = motionVersion === 1 ? Math.round((durationInFrames - 1) * 0.65) : 100;
  const isAnswerRevealed = frame >= answerRevealFrame;
  const countdownSec = Math.max(0, Math.ceil((answerRevealFrame - frame) / fps));
  const countdownRatio = Math.max(0, Math.min(1, (answerRevealFrame - frame) / Math.max(1, answerRevealFrame)));
  const showHint = Boolean(
    !isAnswerRevealed && hint && hint.trim().length > 0 && frame >= Math.round(answerRevealFrame * 0.42)
  );
  const hintScale = spring({
    frame: Math.max(0, frame - Math.round(answerRevealFrame * 0.42)),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const hintBannerNode = showHint ? (
    <LegoBlock id="hint-banner" label="Gợi ý tư duy (Hint)" kind="subtitle">
      <div
        style={{ transform: `scale(${0.92 + 0.08 * hintScale})`, opacity: hintScale }}
        className="px-4 py-2.5 rounded-xl bg-amber-950/55 border border-amber-400/50 text-amber-100 flex items-center gap-2.5 shadow-lg"
      >
        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[11px] font-black uppercase shrink-0">
          💡 Gợi ý
        </span>
        <span className="text-slate-100 font-medium" style={{ fontSize: `var(--lego-font-size, ${Math.max(13, Math.round(baseSize * 0.56))}px)` }}>
          {hint}
        </span>
      </div>
    </LegoBlock>
  ) : null;

  const getQuestionThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-rose-400 shadow-[0_0_35px_rgba(244,63,94,0.25)]';
      case 'glass':
        return 'bg-slate-900/35 backdrop-blur-xl border border-white/25 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/90 border border-slate-700 shadow-2xl';
    }
  };

  const getOptionBaseThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/92 border-slate-600 text-slate-100 shadow-lg';
      case 'glass':
        return 'bg-slate-900/35 backdrop-blur-xl border-white/20 text-slate-100 shadow-lg';
      case 'light':
        return 'bg-slate-800/85 border-slate-600/70 text-slate-100 shadow-md';
      default:
        return 'bg-slate-900/60 border-slate-800 text-slate-300';
    }
  };

  const getExplanationThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.25)]';
      case 'glass':
        return 'bg-emerald-950/35 backdrop-blur-xl border border-emerald-300/35 shadow-xl';
      case 'light':
        return 'bg-slate-800/90 border border-emerald-500/60 shadow-lg';
      default:
        return 'bg-emerald-900/30 border border-emerald-500/40';
    }
  };

  const headerNode = (
    <LegoBlock id="header" label="Tiêu đề Câu hỏi" kind="title" className="relative z-10">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded bg-rose-600/20 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider border border-rose-500/30">
            CHECKPOINT QUIZ
          </span>
          <h2 className="text-2xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
        </div>
        <div className="flex items-center gap-2.5">
          {!isAnswerRevealed && (
            <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="10.5" fill="none" stroke="#334155" strokeWidth="3" />
              <circle
                cx="14"
                cy="14"
                r="10.5"
                fill="none"
                stroke={countdownSec <= 2 ? '#f43f5e' : '#fbbf24'}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${(66 * countdownRatio).toFixed(1)} 66`}
                transform="rotate(-90 14 14)"
              />
            </svg>
          )}
          <span className="text-sm font-mono text-slate-300 font-semibold">
            {isAnswerRevealed ? '✓ Đáp án chính xác' : `Đếm ngược giải mã: ${countdownSec}s`}
          </span>
        </div>
      </div>
    </LegoBlock>
  );

  if (variant === 'kahoot-tiles') {
    return (
      <FlatStage ambience="cell" cardTheme={cardTheme} className="flex flex-col justify-between p-14">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
          className={`my-auto ${cardWidthClass('broad', cardWidth)} w-full mx-auto relative z-10 flex flex-col gap-6`}
        >
          <LegoBlock id="question-box" label="Khung Câu hỏi chính" kind="quiz">
            <div className={`${getQuestionThemeClass()} rounded-2xl px-8 py-6 text-center`}>
              <span className="inline-block px-3 py-0.5 rounded-full bg-rose-500/20 text-xs uppercase font-mono text-rose-300 font-bold tracking-wider mb-2">
                Thử thách Nhanh • {isAnswerRevealed ? 'ĐÃ MỞ ĐÁP ÁN' : `${countdownSec} GIÂY`}
              </span>
              <p className="font-extrabold text-slate-50 leading-snug" style={{ fontSize: `var(--lego-font-size, ${Math.round(questionFontSize * 1.08)}px)` }}>
                {question}
              </p>
            </div>
          </LegoBlock>

          <div className="grid grid-cols-2 gap-5">
            {safeOptions.map((option, idx) => {
              const isCorrect = idx === correctIndex;
              const tile = KAHOOT_TILE_STYLES[idx % KAHOOT_TILE_STYLES.length];
              const revealedClass = isAnswerRevealed
                ? isCorrect
                  ? `${tile.bg} ring-4 ring-white shadow-[0_0_40px_rgba(52,211,153,0.5)] scale-[1.02]`
                  : 'bg-slate-900/45 border-slate-800 text-slate-500 opacity-40'
                : `${tile.bg} shadow-xl`;

              return (
                <LegoBlock key={idx} id={`option-${idx}`} label={`Đáp án ${String.fromCharCode(65 + idx)}`} kind="card">
                  <div className={`p-6 rounded-2xl border-2 flex items-center gap-4 min-h-[112px] ${revealedClass}`}>
                    <span className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-black text-lg shrink-0 ${
                      isAnswerRevealed && isCorrect ? 'bg-white text-emerald-700' : tile.badge
                    }`}>
                      {isAnswerRevealed && isCorrect ? '✓' : tile.symbol}
                    </span>
                    <span className="font-bold leading-snug" style={{ fontSize: `var(--lego-font-size, ${Math.round(optionFontSize * 1.08)}px)` }}>
                      {String.fromCharCode(65 + idx)}. {option}
                    </span>
                  </div>
                </LegoBlock>
              );
            })}
          </div>

          {hintBannerNode}

          {isAnswerRevealed && (
            <LegoBlock id="explanation-box" label="Khung Giải thích Đáp án" kind="subtitle">
              <div className={`p-4 rounded-xl ${getExplanationThemeClass()} text-emerald-200 flex items-start gap-3`}>
                <span className="text-emerald-300 font-bold font-mono uppercase text-xs px-2.5 py-1 bg-emerald-950 rounded border border-emerald-500/50 shrink-0">
                  Giải thích
                </span>
                <p className="text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.max(14, Math.round(baseSize * 0.62))}px)` }}>{explanation}</p>
              </div>
            </LegoBlock>
          )}
        </div>
        <QuizConfettiBurst triggerFrame={answerRevealFrame} />
      </FlatStage>
    );
  }

  if (variant === 'split-challenge') {
    return (
      <FlatStage ambience="cell" cardTheme={cardTheme} className="flex flex-col justify-between p-14">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
          className={`flex-1 my-5 ${cardWidthClass('broad', cardWidth)} w-full mx-auto relative z-10 grid grid-cols-12 gap-8 items-center`}
        >
          {/* Left 5 cols: Question + Timer + Explanation */}
          <div className="col-span-5 flex flex-col justify-between gap-4 h-full">
            <LegoBlock id="question-box" label="Khung Câu hỏi chính" kind="quiz" className="flex-1">
              <div className={`${getQuestionThemeClass()} rounded-2xl p-7 h-full flex flex-col justify-between`}>
                <div>
                  <span className="text-xs uppercase font-mono text-rose-400 font-bold tracking-wider mb-3 block">
                    Câu hỏi tư duy STEM
                  </span>
                  <p className="font-bold text-slate-100 leading-snug" style={{ fontSize: `var(--lego-font-size, ${questionFontSize}px)` }}>
                    {question}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-700/60 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">Trạng thái</span>
                  <span className={`px-3 py-1 rounded-full font-mono text-xs font-bold ${
                    isAnswerRevealed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                  }`}>
                    {isAnswerRevealed ? '✓ ĐÃ GIẢI MÃ' : `⏱ CÒN ${countdownSec} GIÂY`}
                  </span>
                </div>
              </div>
            </LegoBlock>

            {hintBannerNode}

            {isAnswerRevealed && (
              <LegoBlock id="explanation-box" label="Khung Giải thích Đáp án" kind="subtitle">
                <div className={`p-4 rounded-2xl ${getExplanationThemeClass()} text-emerald-200 space-y-1.5`}>
                  <span className="text-emerald-300 font-bold font-mono uppercase text-xs block">
                    💡 Giải thích bản chất:
                  </span>
                  <p className="text-slate-200 leading-relaxed" style={{ fontSize: `var(--lego-font-size, ${Math.max(14, Math.round(baseSize * 0.56))}px)` }}>
                    {explanation}
                  </p>
                </div>
              </LegoBlock>
            )}
          </div>

          {/* Right 7 cols: Vertical Options Stack */}
          <div className="col-span-7 flex flex-col justify-center gap-3.5">
            {safeOptions.map((option, idx) => {
              const isCorrect = idx === correctIndex;
              let optionStyle = getOptionBaseThemeClass();
              if (isAnswerRevealed) {
                optionStyle = isCorrect
                  ? 'bg-emerald-950/85 border-2 border-emerald-400 text-emerald-100 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
                  : 'bg-slate-950/40 border-slate-800/50 text-slate-500 opacity-55';
              }
              return (
                <LegoBlock key={idx} id={`option-${idx}`} label={`Đáp án ${String.fromCharCode(65 + idx)}`} kind="card">
                  <div className={`px-5 py-4 rounded-xl border flex items-center gap-4 ${optionStyle}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 ${
                      isAnswerRevealed && isCorrect ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="font-medium leading-snug" style={{ fontSize: `var(--lego-font-size, ${optionFontSize}px)` }}>
                      {option}
                    </span>
                  </div>
                </LegoBlock>
              );
            })}
          </div>
        </div>
        <QuizConfettiBurst triggerFrame={answerRevealFrame} />
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="cell" cardTheme={cardTheme} className="flex flex-col justify-between p-16">
      {headerNode}

      {/* Main Question & Option Cards */}
      <div
        style={{ transform: `scale(${cardScale * userCardScale})`, transformOrigin: 'center center' }}
        className={`my-auto ${cardWidthClass('narrow', cardWidth)} w-full mx-auto relative z-10 flex flex-col gap-6`}
      >
        <LegoBlock id="question-box" label="Khung Câu hỏi chính" kind="quiz">
          <div className={`${getQuestionThemeClass()} rounded-2xl p-6`}>
            <span className="text-xs uppercase font-mono text-rose-400 font-bold tracking-wider mb-2 block">
              Câu hỏi kiểm tra nhận thức
            </span>
            <p className="text-2xl font-semibold text-slate-100 leading-snug" style={{ fontSize: `var(--lego-font-size, ${questionFontSize}px)` }}>
              {question}
            </p>
          </div>
        </LegoBlock>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {safeOptions.map((option, idx) => {
            const isCorrect = idx === correctIndex;
            let optionStyle = getOptionBaseThemeClass();

            if (isAnswerRevealed) {
              if (isCorrect) {
                optionStyle = 'bg-emerald-950/80 border-emerald-500 text-emerald-200 ring-2 ring-emerald-500/50 scale-[1.02] shadow-emerald-500/20 shadow-lg';
              } else {
                optionStyle = 'bg-slate-950/40 border-slate-800/50 text-slate-600 opacity-60';
              }
            }

            return (
              <LegoBlock key={idx} id={`option-${idx}`} label={`Đáp án ${String.fromCharCode(65 + idx)}`} kind="card">
                <div className={`p-4 rounded-xl border flex items-center gap-4 ${optionStyle}`}>
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 ${
                    isAnswerRevealed && isCorrect ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="text-base font-medium" style={{ fontSize: `var(--lego-font-size, ${optionFontSize}px)` }}>{option}</span>
                </div>
              </LegoBlock>
            );
          })}
        </div>

        {hintBannerNode}

        {isAnswerRevealed && (
          <LegoBlock id="explanation-box" label="Khung Giải thích Đáp án" kind="subtitle">
            <div className={`p-4 rounded-xl ${getExplanationThemeClass()} text-emerald-200 text-sm flex items-start gap-3`}>
              <span className="text-emerald-400 font-bold font-mono uppercase text-xs px-2 py-0.5 bg-emerald-950 rounded border border-emerald-500/50">
                Giải thích
              </span>
              <p className="text-slate-300" style={{ fontSize: `var(--lego-font-size, ${Math.max(14, Math.round(baseSize * 0.6))}px)` }}>{explanation}</p>
            </div>
          </LegoBlock>
        )}
      </div>
      <QuizConfettiBurst triggerFrame={answerRevealFrame} />
    </FlatStage>
  );
};
