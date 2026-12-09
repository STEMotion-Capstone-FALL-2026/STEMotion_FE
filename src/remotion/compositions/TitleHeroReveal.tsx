'use client';

import { sceneReveal } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { noise2D } from '@remotion/noise';
import { TitleHeroProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';
import { formatSubjectByGrade } from '../../lib/stemCurriculum';

const SUBJECT_GLYPHS: Record<string, string[]> = {
  Math: ['∑', 'π', '∫', '√x', 'Δ', '∞'],
  Physics: ['⚛', '⚡', 'λ', 'F=ma', 'Ω', 'ℏ'],
  Chemistry: ['⬡', 'H₂O', '⚗', 'e⁻', 'pH', 'ΔH'],
  Biology: ['🧬', '❖', 'ATP', 'O₂', '🌿', '🔬'],
  ComputerScience: ['{ }', '01', '⚙', '</>', 'AI', 'λ'],
};

export const TitleHeroReveal: React.FC<TitleHeroProps> = (props) => {
  const {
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
  } = props;
  const variant = resolveLayoutVariant(props);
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

  const subtitleOpacity = sceneReveal(frame, durationInFrames, motionVersion, 1, 2, [25, 40]);

  const subjectColorMap: Record<string, { bg: string; border: string; text: string; gradient: string; accentHex: string }> = {
    Math: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400', gradient: 'from-blue-400 via-indigo-400 to-cyan-300', accentHex: '#3b82f6' },
    Physics: { bg: 'bg-purple-500/10', border: 'border-purple-500/30', text: 'text-purple-400', gradient: 'from-purple-400 via-pink-400 to-indigo-300', accentHex: '#a855f7' },
    Chemistry: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', gradient: 'from-emerald-400 via-teal-300 to-cyan-300', accentHex: '#10b981' },
    Biology: { bg: 'bg-green-500/10', border: 'border-green-500/30', text: 'text-green-400', gradient: 'from-green-400 via-emerald-300 to-lime-300', accentHex: '#22c55e' },
    ComputerScience: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', gradient: 'from-amber-400 via-orange-400 to-yellow-300', accentHex: '#f59e0b' },
  };

  const currentTheme = subjectColorMap[subject] || subjectColorMap.Math;
  const formattedSubject = formatSubjectByGrade(subject, gradeLevel);

  const baseSize = customFontSize || 30;
  const heroTitleFontSize = Math.round(baseSize * 2.1);
  const subtitleFontSize = Math.round(baseSize * 0.85);

  // 3-Second Hook: 2.5D Portal Zoom-Through (frames 0..38)
  const portalSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 85, mass: 0.9 },
  });
  const portalZoom = interpolate(portalSpring, [0, 1], [1.46, 1.0]);
  const glyphs = SUBJECT_GLYPHS[subject] || SUBJECT_GLYPHS.Math;

  const parallaxDepthLayer = (
    <AbsoluteFill
      data-parallax-hook="2.5d"
      style={{ pointerEvents: 'none', overflow: 'hidden' }}
    >
      {/* Mid-ground Cosmic Portal Rings & Subject STEM Glyphs */}
      <AbsoluteFill
        style={{
          transform: `scale(${portalZoom.toFixed(3)})`,
          transformOrigin: 'center center',
        }}
      >
        <svg viewBox="0 0 1920 1080" className="w-full h-full">
          <circle
            cx="960"
            cy="540"
            r={390 + Math.sin(frame * 0.04) * 12}
            fill="none"
            stroke={currentTheme.accentHex}
            strokeWidth="1.6"
            strokeDasharray="10 16"
            opacity="0.24"
            transform={`rotate(${frame * 0.25} 960 540)`}
          />
          <circle
            cx="960"
            cy="540"
            r={540 + Math.cos(frame * 0.03) * 14}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="6 22"
            opacity="0.18"
            transform={`rotate(${-frame * 0.18} 960 540)`}
          />
          {glyphs.map((glyph, idx) => {
            const angle = (idx / glyphs.length) * Math.PI * 2 + frame * 0.004;
            const rx = 670 + (idx % 2) * 110;
            const ry = 350 + (idx % 3) * 48;
            const gx = 960 + Math.cos(angle) * rx + noise2D(`gx-${idx}`, frame * 0.012, idx) * 22;
            const gy = 540 + Math.sin(angle) * ry + noise2D(`gy-${idx}`, idx, frame * 0.012) * 18;
            const gEnter = spring({
              frame: Math.max(0, frame - idx * 2),
              fps,
              config: { damping: 14, stiffness: 110 },
            });
            return (
              <g
                key={idx}
                transform={`translate(${gx.toFixed(1)} ${gy.toFixed(1)}) scale(${(0.7 + 0.3 * gEnter).toFixed(2)})`}
                opacity={0.22 * gEnter}
              >
                <circle r="34" fill={currentTheme.accentHex} opacity="0.18" />
                <text
                  x="0"
                  y="8"
                  fill="#f8fafc"
                  fontSize="24"
                  fontFamily="monospace"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {glyph}
                </text>
              </g>
            );
          })}
        </svg>
      </AbsoluteFill>

      {/* Near-Camera Foreground Bokeh Orbs (Counter-Parallax) */}
      <AbsoluteFill
        style={{
          transform: `scale(${(1 + (portalZoom - 1) * 1.45).toFixed(3)})`,
          transformOrigin: 'center center',
        }}
      >
        {[
          { x: 140, y: 160, r: 64, c: currentTheme.accentHex },
          { x: 1770, y: 190, r: 78, c: '#38bdf8' },
          { x: 185, y: 900, r: 72, c: '#c084fc' },
          { x: 1740, y: 880, r: 68, c: currentTheme.accentHex },
        ].map((orb, i) => {
          const dx = noise2D(`bkx-${i}`, frame * 0.015, i * 2) * 34;
          const dy = noise2D(`bky-${i}`, i * 2, frame * 0.015) * 28;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: orb.x - orb.r + dx,
                top: orb.y - orb.r + dy,
                width: orb.r * 2,
                height: orb.r * 2,
                borderRadius: '9999px',
                background: `radial-gradient(circle, ${orb.c}44 0%, transparent 72%)`,
              }}
            />
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );

  const renderKineticWords = (text: string, plainLight = false) => {
    const words = (text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    return words.map((word, idx) => {
      const wordDelay = 5 + idx * 2.4;
      const wPop = spring({
        frame: Math.max(0, frame - wordDelay),
        fps,
        config: { damping: 13, stiffness: 165, mass: 0.75 },
      });
      const wy = (1 - wPop) * 26;
      const wScale = 0.76 + 0.24 * wPop;
      return (
        <React.Fragment key={idx}>
          <span
            data-kinetic-word={idx}
            style={{
              display: 'inline-block',
              opacity: Math.min(1, wPop * 1.15),
              transform: `translateY(${wy.toFixed(1)}px) scale(${wScale.toFixed(3)})`,
            }}
            className={
              plainLight
                ? 'text-slate-50'
                : `bg-clip-text text-transparent bg-gradient-to-r ${currentTheme.gradient}`
            }
          >
            {word}
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      );
    });
  };

  if (variant === 'split-poster') {
    return (
      <FlatStage ambience="space" className="flex items-center justify-center p-16">
        {parallaxDepthLayer}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`relative z-10 w-full ${cardWidthClass('broad', cardWidth)} grid grid-cols-12 gap-10 items-center`}
        >
          {/* Left 8 cols: Left-aligned bold editorial hero */}
          <div className={`col-span-8 ${getHeroPanelClass()} rounded-3xl p-12 border-l-8 flex flex-col items-start justify-center`} style={{ borderLeftColor: currentTheme.accentHex }}>
            <LegoBlock id="badge" label="Nhãn mở đầu (Badge)" kind="badge">
              <div
                style={{ transform: `scale(${badgeScale})` }}
                className={`inline-flex items-center gap-3 px-4 py-1.5 rounded-full ${getThemeClass()} mb-6`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-xs font-mono font-bold uppercase tracking-widest text-slate-200">
                  {badgeText || 'STEMotion Studio'}
                </span>
              </div>
            </LegoBlock>

            <LegoBlock id="title" label="Tiêu đề chính (Title)" kind="title" className="w-full">
              <h1
                style={{
                  fontSize: `var(--lego-font-size, ${Math.round(heroTitleFontSize * 0.92)}px)`,
                  lineHeight: 1.12,
                }}
                className="font-black text-left tracking-tight w-full mb-2"
              >
                {renderKineticWords(title)}
              </h1>
              <HandDrawnHighlight kind="underline" color={currentTheme.accentHex} startFrame={18} width={280} height={14} className="mb-4" />
            </LegoBlock>

            <LegoBlock id="subtitle" label="Phụ đề (Subtitle)" kind="subtitle" className="w-full">
              <p
                style={{
                  opacity: subtitleOpacity,
                  fontSize: `var(--lego-font-size, ${subtitleFontSize}px)`,
                  lineHeight: 1.5,
                }}
                className="text-slate-300 text-left w-full font-normal"
              >
                {subtitle}
              </p>
            </LegoBlock>
          </div>

          {/* Right 4 cols: Subject & Grade Emblem Card */}
          <div className={`col-span-4 ${getThemeClass()} rounded-3xl p-10 flex flex-col items-center justify-center text-center h-full relative overflow-hidden`}>
            <svg width="160" height="160" viewBox="0 0 160 160" className="mb-6">
              <circle cx="80" cy="80" r="64" fill="none" stroke={currentTheme.accentHex} strokeWidth="2.5" strokeDasharray="8 6" opacity="0.55" transform={`rotate(${frame * 0.6} 80 80)`} />
              <ellipse cx="80" cy="80" rx="58" ry="24" fill="none" stroke={currentTheme.accentHex} strokeWidth="2.5" opacity="0.75" transform={`rotate(${30 + frame * 0.4} 80 80)`} />
              <ellipse cx="80" cy="80" rx="58" ry="24" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.75" transform={`rotate(${-30 - frame * 0.4} 80 80)`} />
              <circle cx="80" cy="80" r="14" fill={currentTheme.accentHex} />
            </svg>
            <span className="text-xs font-mono uppercase tracking-widest text-slate-400 mb-2">Chuyên đề Học liệu</span>
            <div className="text-2xl font-extrabold text-slate-100 mb-2">{formattedSubject}</div>
            <div className="px-4 py-1.5 rounded-xl bg-slate-800/90 border border-slate-600/60 text-sm font-mono font-bold text-cyan-300">
              {gradeLevel}
            </div>
          </div>
        </div>
      </FlatStage>
    );
  }

  if (variant === 'magazine-editorial') {
    return (
      <FlatStage ambience="space" className="flex flex-col justify-between p-16">
        {parallaxDepthLayer}
        {/* Giant watermark label in background */}
        <div
          className="absolute right-12 top-12 font-black uppercase tracking-tighter pointer-events-none select-none opacity-10"
          style={{ fontSize: '180px', lineHeight: 0.9, color: currentTheme.accentHex }}
        >
          STEM
        </div>

        {/* Top Bar Metadata */}
        <LegoBlock id="badge" label="Nhãn mở đầu (Badge)" kind="badge" className="relative z-10">
          <div className="flex items-center justify-between border-b border-white/15 pb-5">
            <div className="flex items-center gap-3">
              <span className="px-3.5 py-1.5 rounded-lg font-mono text-xs font-extrabold uppercase tracking-wider text-white" style={{ backgroundColor: currentTheme.accentHex }}>
                {badgeText || 'STEMotion Studio'}
              </span>
              <span className="text-base font-semibold text-slate-200">
                {formattedSubject}
              </span>
            </div>
            <span className="px-4 py-1 rounded-full bg-slate-900/70 border border-slate-700 font-mono text-sm font-bold text-slate-300">
              {gradeLevel}
            </span>
          </div>
        </LegoBlock>

        {/* Bottom-left Magazine Cover Headline */}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'left bottom' }}
          className={`relative z-10 w-full ${cardWidthClass('broad', cardWidth)} ${getHeroPanelClass()} rounded-3xl p-12 mt-auto`}
        >
          <LegoBlock id="title" label="Tiêu đề chính (Title)" kind="title" className="w-full">
            <h1
              style={{
                fontSize: `var(--lego-font-size, ${Math.round(heroTitleFontSize * 0.98)}px)`,
                lineHeight: 1.1,
              }}
              className="font-black text-left tracking-tight w-full mb-5"
            >
              {renderKineticWords(title)}
            </h1>
          </LegoBlock>

          <LegoBlock id="subtitle" label="Phụ đề (Subtitle)" kind="subtitle" className="w-full">
            <div className="flex items-start gap-4 pt-4 border-t border-white/10">
              <span className="w-10 h-1.5 rounded-full mt-3 shrink-0" style={{ backgroundColor: currentTheme.accentHex }} />
              <p
                style={{
                  opacity: subtitleOpacity,
                  fontSize: `var(--lego-font-size, ${subtitleFontSize}px)`,
                  lineHeight: 1.5,
                }}
                className="text-slate-200 text-left w-full font-normal"
              >
                {subtitle}
              </p>
            </div>
          </LegoBlock>
        </div>
      </FlatStage>
    );
  }

  if (variant === 'chalk-banner') {
    return (
      <FlatStage ambience="lab" className="flex items-center justify-center p-14">
        {parallaxDepthLayer}
        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`relative z-10 w-full ${cardWidthClass('broad', cardWidth)} ${getThemeClass()} rounded-2xl p-3`}
        >
          <div className="border-2 border-dashed border-amber-300/45 rounded-xl px-14 py-12 flex flex-col items-center justify-center text-center relative">
            <LegoBlock id="badge" label="Nhãn mở đầu (Badge)" kind="badge">
              <div
                style={{ transform: `scale(${badgeScale})` }}
                className="inline-flex items-center gap-3 px-5 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 mb-7"
              >
                <span className="font-mono text-sm font-bold uppercase tracking-widest">
                  📚 {formattedSubject} • {gradeLevel}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded bg-slate-900/80 text-cyan-300 font-mono">
                  {badgeText || 'Bài học STEM'}
                </span>
              </div>
            </LegoBlock>

            <LegoBlock id="title" label="Tiêu đề chính (Title)" kind="title" className="w-full">
              <h1
                style={{
                  fontSize: `var(--lego-font-size, ${Math.round(heroTitleFontSize * 0.94)}px)`,
                  lineHeight: 1.16,
                }}
                className="font-extrabold text-center text-slate-50 tracking-tight w-full mb-5"
              >
                {renderKineticWords(title, true)}
              </h1>
            </LegoBlock>

            <div className="w-44 h-1 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent mb-5" />

            <LegoBlock id="subtitle" label="Phụ đề (Subtitle)" kind="subtitle" className="w-full">
              <p
                style={{
                  opacity: subtitleOpacity,
                  fontSize: `var(--lego-font-size, ${subtitleFontSize}px)`,
                  lineHeight: 1.5,
                }}
                className="text-slate-300 text-center w-full max-w-[88%] mx-auto"
              >
                {subtitle}
              </p>
            </LegoBlock>
          </div>
        </div>
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="space" className="flex flex-col items-center justify-center p-16">
      {parallaxDepthLayer}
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
              {formattedSubject} • {gradeLevel}
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-mono font-medium">
              {badgeText || 'STEMotion Studio'}
            </span>
          </div>
        </LegoBlock>

        {/* Main Title with Kinetic Word-by-Word Pop */}
        <LegoBlock id="title" label="Tiêu đề chính (Title)" kind="title" className="w-full flex flex-col items-center">
          <h1
            style={{
              fontSize: `var(--lego-font-size, ${heroTitleFontSize}px)`,
              lineHeight: 1.15,
            }}
            className="font-extrabold text-center tracking-tight w-full mb-2"
          >
            {renderKineticWords(title)}
          </h1>
          <HandDrawnHighlight kind="underline" color={currentTheme.accentHex} startFrame={18} width={310} height={15} className="mb-4" />
        </LegoBlock>

        {/* Subtitle / Key Concept Hook */}
        <LegoBlock id="subtitle" label="Phụ đề (Subtitle)" kind="subtitle" className="w-full">
          <p
            style={{
              opacity: subtitleOpacity,
              fontSize: `var(--lego-font-size, ${subtitleFontSize}px)`,
              lineHeight: 1.5,
            }}
            className="text-slate-300 text-center w-full max-w-[92%] mx-auto font-light"
          >
            {subtitle}
          </p>
        </LegoBlock>
      </div>
    </FlatStage>
  );
};
