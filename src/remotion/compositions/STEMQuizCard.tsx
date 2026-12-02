'use client';

import { quizOptions } from '../../lib/quizOptions';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { STEMQuizProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { LegoBlock } from '../lego/LegoBlock';

export const STEMQuizCard: React.FC<STEMQuizProps> = ({
  motionVersion,
  durationInFrames = 150,
  title = 'Câu Hỏi Trắc Nghiệm',
  question = 'Hãy lựa chọn phương án chính xác nhất:',
  options,
  correctIndex = 0,
  explanation = 'Ghi nhớ bản chất quy luật để suy luận chính xác.',
  customFontSize,
  cardScale: userCardScale = 1.0,
  cardTheme = 'dark',
  cardWidth = 'standard',
}) => {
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

  return (
    <FlatStage ambience="cell" cardTheme={cardTheme} className="flex flex-col justify-between p-16">

      {/* Header */}
      <LegoBlock id="header" label="Tiêu đề Câu hỏi" kind="title" className="relative z-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded bg-rose-600/20 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider border border-rose-500/30">
              CHECKPOINT QUIZ
            </span>
            <h2 className="text-2xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
          </div>
          <span className="text-sm font-mono text-slate-400">
            {isAnswerRevealed ? 'Đáp án chính xác' : `Đếm ngược giải mã: ${Math.max(0, Math.ceil((answerRevealFrame - frame) / fps))}s`}
          </span>
        </div>
      </LegoBlock>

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

        {/* Options Grid */}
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
                <div
                  className={`p-4 rounded-xl border flex items-center gap-4 transition-all duration-300 ${optionStyle}`}
                >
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

        {/* Explanation Alert when revealed */}
        {isAnswerRevealed && (
          <LegoBlock id="explanation-box" label="Khung Giải thích Đáp án" kind="subtitle">
            <div className={`p-4 rounded-xl ${getExplanationThemeClass()} text-emerald-200 text-sm animate-fade-in flex items-start gap-3`}>
              <span className="text-emerald-400 font-bold font-mono uppercase text-xs px-2 py-0.5 bg-emerald-950 rounded border border-emerald-500/50">
                Giải thích
              </span>
              <p className="text-slate-300" style={{ fontSize: `var(--lego-font-size, ${Math.max(14, Math.round(baseSize * 0.6))}px)` }}>{explanation}</p>
            </div>
          </LegoBlock>
        )}
      </div>

    </FlatStage>
  );
};
