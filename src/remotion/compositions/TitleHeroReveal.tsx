'use client';

import { sceneReveal } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { TitleHeroProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { LegoBlock } from '../lego/LegoBlock';
import { formatSubjectByGrade } from '../../lib/stemCurriculum';

export const TitleHeroReveal: React.FC<TitleHeroProps> = ({
  motionVersion,
  durationInFrames = 150,
  title,
  subtitle,
  subject,
  gradeLevel,
  badgeText,
  customFontSize,
  cardScale,
  cardTheme = 'dark',
  cardWidth = 'standard',
}) => {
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
        return 'bg-slate-900/90 border border-slate-700/80 shadow-2xl';
    }
  };

  const getHeroPanelClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/92 border-2 border-blue-400 shadow-[0_0_50px_rgba(59,130,246,0.3)] backdrop-blur-md';
      case 'glass':
        return 'bg-slate-900/30 backdrop-blur-xl border border-white/25 shadow-2xl';
      case 'light':
        return 'bg-slate-800/85 border border-slate-500/70 shadow-xl backdrop-blur-md';
      default:
        return 'bg-slate-900/45 border border-slate-700/50 shadow-2xl backdrop-blur-md';
    }
  };

  const badgeScale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });

  const titleOpacity = sceneReveal(frame, durationInFrames, motionVersion, 0, 2, [10, 25]);
  const titleY = 30 * (1 - titleOpacity);

  const subtitleOpacity = sceneReveal(frame, durationInFrames, motionVersion, 1, 2, [25, 40]);

  const subjectColorMap: Record<string, { bg: string; border: string; text: string; gradient: string }> = {
    Math: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-500', gradient: 'from-blue-600 to-indigo-600' },
    Physics: { bg: 'bg-purple-500/10', border: 'border-purple-500/30', text: 'text-purple-500', gradient: 'from-purple-600 to-pink-600' },
    Chemistry: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-500', gradient: 'from-emerald-600 to-teal-600' },
    Biology: { bg: 'bg-green-500/10', border: 'border-green-500/30', text: 'text-green-500', gradient: 'from-green-600 to-emerald-600' },
    ComputerScience: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-500', gradient: 'from-amber-600 to-orange-600' },
  };

  const currentTheme = subjectColorMap[subject] || subjectColorMap.Math;

  // Tính cỡ chữ theo customFontSize người dùng kéo slider
  const baseSize = customFontSize || 30;
  const heroTitleFontSize = Math.round(baseSize * 2.1); // e.g. 30px -> 63px, 38px -> 80px, 48px -> 101px
  const subtitleFontSize = Math.round(baseSize * 0.85); // e.g. 30px -> 25px, 38px -> 32px

  return (
    <FlatStage ambience="space" className="flex flex-col items-center justify-center p-16">

      {/* Glowing Orb */}
      <div 
        className="absolute w-[600px] h-[600px] rounded-full blur-3xl opacity-25 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(59,130,246,0.8) 0%, rgba(147,51,234,0.4) 50%, transparent 70%)',
          transform: `scale(${1 + Math.sin(frame / 20) * 0.05})`,
        }}
      />

      {/* Main Inner Hero Box with Card Scale & Theme */}
      <div
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center center',
          transition: 'transform 0.2s ease',
        }}
        className={`flex flex-col items-center justify-center relative z-10 w-full ${cardWidthClass('narrow', cardWidth)} ${getHeroPanelClass()} rounded-3xl px-12 py-10`}
      >
        {/* Top Badge: Subject & Grade */}
        <LegoBlock id="badge" label="Nhãn mở đầu (Badge)" kind="badge">
          <div 
            style={{ transform: `scale(${badgeScale})` }}
            className={`flex items-center gap-3 px-5 py-2 rounded-full ${getThemeClass()} backdrop-blur-md mb-8`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-semibold tracking-wider uppercase text-slate-300">
              {formatSubjectByGrade(subject, gradeLevel)} • {gradeLevel}
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-mono font-medium">
              {badgeText || 'STEMotion Studio'}
            </span>
          </div>
        </LegoBlock>

        {/* Main Title with Spring Slide */}
        <LegoBlock id="title" label="Tiêu đề chính (Title)" kind="title" className="w-full">
          <h1
            style={{
              opacity: titleOpacity,
              transform: `translateY(${titleY}px)`,
              fontSize: `var(--lego-font-size, ${heroTitleFontSize}px)`,
              lineHeight: 1.15,
            }}
            className="font-extrabold text-center tracking-tight w-full mb-6 transition-all"
          >
            <span className={`bg-clip-text text-transparent bg-gradient-to-r ${currentTheme.gradient}`}>
              {title}
            </span>
          </h1>
        </LegoBlock>

        {/* Subtitle / Key Concept Hook */}
        <LegoBlock id="subtitle" label="Phụ đề (Subtitle)" kind="subtitle" className="w-full">
          <p
            style={{
              opacity: subtitleOpacity,
              fontSize: `var(--lego-font-size, ${subtitleFontSize}px)`,
              lineHeight: 1.5,
            }}
            className="text-slate-300 text-center w-full max-w-[92%] mx-auto font-light transition-all"
          >
            {subtitle}
          </p>
        </LegoBlock>
      </div>

    </FlatStage>
  );
};
