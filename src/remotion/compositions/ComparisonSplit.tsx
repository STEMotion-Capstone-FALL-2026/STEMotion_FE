'use client';

import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ComparisonSplitProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

export const ComparisonSplit: React.FC<ComparisonSplitProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title = 'So Sánh & Phân Biệt Đối Chiếu',
    topicA,
    topicB,
    conclusion = 'Cả hai mô hình bổ trợ cho nhau tùy thuộc vào bài toán và điều kiện thực tế.',
    fontSizeScale = 'large',
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

  const safeTopicA: { title: string; badge: string; points: string[]; color: string } = {
    title: topicA?.title || (props as any).leftTitle || 'Khái Niệm A (Mô Hình 1)',
    badge: topicA?.badge || 'Đặc tính A',
    points: Array.isArray(topicA?.points) && topicA.points.length > 0
      ? topicA.points
      : (Array.isArray((props as any).leftPoints) && (props as any).leftPoints.length > 0
          ? (props as any).leftPoints
          : [
              'Đặc trưng cốt lõi của hiện tượng A',
              'Mô hình định lượng và điều kiện áp dụng',
              'Ý nghĩa ứng dụng trong thực tế',
            ]),
    color: topicA?.color || '#3b82f6',
  };

  const safeTopicB: { title: string; badge: string; points: string[]; color: string } = {
    title: topicB?.title || (props as any).rightTitle || 'Khái Niệm B (Mô Hình 2)',
    badge: topicB?.badge || 'Đặc tính B',
    points: Array.isArray(topicB?.points) && topicB.points.length > 0
      ? topicB.points
      : (Array.isArray((props as any).rightPoints) && (props as any).rightPoints.length > 0
          ? (props as any).rightPoints
          : [
              'Đặc trưng tương phản của hiện tượng B',
              'Mô hình biến thiên theo chu kỳ',
              'Ứng dụng tối ưu trong kỹ thuật',
            ]),
    color: topicB?.color || '#f59e0b',
  };

  const getThemeClass = (isTopicA: boolean) => {
    switch (cardTheme) {
      case 'contrast':
        return isTopicA
          ? 'bg-slate-950/95 border-2 border-blue-400 shadow-[0_0_35px_rgba(59,130,246,0.25)]'
          : 'bg-slate-950/95 border-2 border-amber-400 shadow-[0_0_35px_rgba(245,158,11,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return isTopicA
          ? 'bg-gradient-to-b from-blue-950/50 to-slate-900/90 border border-blue-500/30 shadow-2xl'
          : 'bg-gradient-to-b from-amber-950/50 to-slate-900/90 border border-amber-500/30 shadow-2xl';
    }
  };

  const getConclusionThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-lg';
      default:
        return 'bg-slate-900/90 border border-slate-800 shadow-lg';
    }
  };

  const frame = useCurrentFrame();
  const maxPoints = Math.max(safeTopicA.points.length, safeTopicB.points.length);
  const pointStyle = (index: number) =>
    motionVersion === 1
      ? { opacity: sceneBeat(frame, durationInFrames, index, maxPoints) }
      : undefined;
  const { fps } = useVideoConfig();

  const slideLeft = spring({ frame, fps, config: { damping: 15, stiffness: 85 } });
  const slideRight = spring({ frame: frame - 6, fps, config: { damping: 15, stiffness: 85 } });
  const vsBadgeScale = spring({ frame: frame - 12, fps, config: { damping: 10, stiffness: 120 } });

  let baseFontSize = 30;
  if (customFontSize && typeof customFontSize === 'number') {
    baseFontSize = customFontSize;
  } else if (fontSizeScale === 'huge') {
    baseFontSize = 42;
  } else if (fontSizeScale === 'large') {
    baseFontSize = 30;
  } else if (fontSizeScale === 'normal') {
    baseFontSize = 24;
  }

  const topicTitleFontSize = Math.round(baseFontSize * 1.35);
  const badgeFontSize = Math.max(12, Math.round(baseFontSize * 0.45));
  const checkSize = Math.round(baseFontSize * 1.25);
  const gapSize = Math.max(12, Math.round(baseFontSize * 0.65));
  const conclusionFontSize = Math.max(14, Math.round(baseFontSize * 0.7));

  const headerNode = (
    <LegoBlock id="header" label="Tiêu đề So sánh" kind="title" className="relative z-10">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded bg-indigo-500/20 text-indigo-400 font-mono text-xs font-bold uppercase tracking-wider border border-indigo-500/30">
            SO SÁNH & PHÂN BIỆT ĐỐI CHIẾU
          </span>
          <h2 className="text-3xl font-extrabold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseFontSize * 0.95)}px)` }}>{title}</h2>
        </div>
        <span className="text-xs text-indigo-300/80 font-mono">Versus Analytical Engine</span>
      </div>
    </LegoBlock>
  );

  const conclusionNode = (
    <LegoBlock id="conclusion-banner" label="Thanh Kết luận Sư phạm" kind="subtitle" className="relative z-10">
      <div className={`${getConclusionThemeClass()} rounded-xl p-3.5 flex items-center gap-3`}>
        <span className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-400 text-xs font-mono font-bold shrink-0 border border-emerald-500/30">
          KẾT LUẬN SƯ PHẠM
        </span>
        <div className="flex-1 min-w-0">
          <p
            className="text-slate-200 font-medium leading-normal"
            style={{ fontSize: `var(--lego-font-size, ${conclusionFontSize}px)` }}
          >
            {conclusion}
          </p>
          <HandDrawnHighlight
            kind="underline"
            color="#34d399"
            startFrame={Math.max(20, Math.round(durationInFrames * 0.46))}
            width={240}
            height={12}
          />
        </div>
      </div>
    </LegoBlock>
  );

  if (variant === 'criteria-rows') {
    const rowCount = Math.max(safeTopicA.points.length, safeTopicB.points.length);
    return (
      <FlatStage ambience="lab" className="flex flex-col justify-between p-12">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`flex-1 my-4 ${cardWidthClass('broad', cardWidth)} mx-auto w-full flex flex-col justify-center gap-3 relative z-10`}
        >
          {/* Column Headers Row */}
          <div className="grid grid-cols-11 gap-4 items-center">
            <LegoBlock id="left-column" label={`Đầu mục A: ${safeTopicA.title}`} kind="card" className="col-span-5">
              <div className={`${getThemeClass(true)} rounded-xl px-5 py-3 flex items-center justify-between`}>
                <h3 style={{ fontSize: `var(--lego-font-size, ${Math.round(topicTitleFontSize * 0.82)}px)` }} className="font-black text-blue-200">
                  {safeTopicA.title}
                </h3>
                <span className="rounded-full bg-blue-500/20 text-blue-300 font-mono text-xs font-bold border border-blue-500/40 px-3 py-0.5">
                  {safeTopicA.badge}
                </span>
              </div>
            </LegoBlock>

            <div className="col-span-1 flex justify-center">
              <LegoBlock id="vs-badge" label="Huy hiệu VS trung tâm" kind="badge">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 text-white font-black text-sm flex items-center justify-center shadow-md">
                  VS
                </div>
              </LegoBlock>
            </div>

            <LegoBlock id="right-column" label={`Đầu mục B: ${safeTopicB.title}`} kind="card" className="col-span-5">
              <div className={`${getThemeClass(false)} rounded-xl px-5 py-3 flex items-center justify-between`}>
                <h3 style={{ fontSize: `var(--lego-font-size, ${Math.round(topicTitleFontSize * 0.82)}px)` }} className="font-black text-amber-200">
                  {safeTopicB.title}
                </h3>
                <span className="rounded-full bg-amber-500/20 text-amber-300 font-mono text-xs font-bold border border-amber-500/40 px-3 py-0.5">
                  {safeTopicB.badge}
                </span>
              </div>
            </LegoBlock>
          </div>

          {/* Aligned Criteria Rows */}
          {Array.from({ length: rowCount }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-11 gap-4 items-stretch" style={pointStyle(idx)}>
              <div className="col-span-5">
                {safeTopicA.points[idx] && (
                  <LegoBlock id={`left-point-${idx}`} label={`Ý A.${idx + 1}`} kind="step" className="h-full">
                    <div
                      style={{ fontSize: `var(--lego-font-size, ${Math.round(baseFontSize * 0.86)}px)` }}
                      className="h-full rounded-xl bg-slate-900/80 border border-blue-500/25 px-5 py-3.5 text-slate-100 flex items-center gap-3"
                    >
                      <span className="w-6 h-6 rounded-md bg-blue-500/20 text-blue-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-medium leading-snug">{safeTopicA.points[idx]}</span>
                    </div>
                  </LegoBlock>
                )}
              </div>
              <div className="col-span-1 flex items-center justify-center text-slate-400 font-mono text-sm">⇄</div>
              <div className="col-span-5">
                {safeTopicB.points[idx] && (
                  <LegoBlock id={`right-point-${idx}`} label={`Ý B.${idx + 1}`} kind="step" className="h-full">
                    <div
                      style={{ fontSize: `var(--lego-font-size, ${Math.round(baseFontSize * 0.86)}px)` }}
                      className="h-full rounded-xl bg-slate-900/80 border border-amber-500/25 px-5 py-3.5 text-slate-100 flex items-center gap-3"
                    >
                      <span className="w-6 h-6 rounded-md bg-amber-500/20 text-amber-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-medium leading-snug">{safeTopicB.points[idx]}</span>
                    </div>
                  </LegoBlock>
                )}
              </div>
            </div>
          ))}
        </div>

        {conclusionNode}
      </FlatStage>
    );
  }

  if (variant === 'stacked-before-after') {
    return (
      <FlatStage ambience="lab" className="flex flex-col justify-between p-12">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`flex-1 my-4 ${cardWidthClass('broad', cardWidth)} mx-auto w-full flex flex-col justify-center gap-3.5 relative z-10`}
        >
          {/* Top Stage: Before / State A */}
          <LegoBlock id="left-column" label={`Tầng Trên: ${safeTopicA.title}`} kind="card">
            <div className={`${getThemeClass(true)} rounded-2xl p-5`}>
              <div className="flex items-center justify-between mb-3">
                <h3 style={{ fontSize: `var(--lego-font-size, ${Math.round(topicTitleFontSize * 0.85)}px)` }} className="font-black text-blue-200">
                  {safeTopicA.title}
                </h3>
                <span className="rounded-full bg-blue-500/20 text-blue-300 font-mono text-xs font-bold border border-blue-500/40 px-3 py-0.5">
                  {safeTopicA.badge}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {safeTopicA.points.map((pt, idx) => (
                  <LegoBlock key={idx} id={`left-point-${idx}`} style={pointStyle(idx)} label={`Ý A.${idx + 1}`} kind="step">
                    <div
                      style={{ fontSize: `var(--lego-font-size, ${Math.round(baseFontSize * 0.78)}px)` }}
                      className="rounded-xl bg-slate-950/45 border border-blue-400/20 p-3 text-slate-100 leading-snug h-full"
                    >
                      {pt}
                    </div>
                  </LegoBlock>
                ))}
              </div>
            </div>
          </LegoBlock>

          {/* Center Transformation Arrow */}
          <div className="flex justify-center">
            <LegoBlock id="vs-badge" label="Mũi tên chuyển hóa" kind="badge">
              <div className="px-5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-amber-500 text-white font-mono font-black text-sm shadow-md">
                ⬇ CHUYỂN HÓA / ĐỐI CHIẾU ⬇
              </div>
            </LegoBlock>
          </div>

          {/* Bottom Stage: After / State B */}
          <LegoBlock id="right-column" label={`Tầng Dưới: ${safeTopicB.title}`} kind="card">
            <div className={`${getThemeClass(false)} rounded-2xl p-5`}>
              <div className="flex items-center justify-between mb-3">
                <h3 style={{ fontSize: `var(--lego-font-size, ${Math.round(topicTitleFontSize * 0.85)}px)` }} className="font-black text-amber-200">
                  {safeTopicB.title}
                </h3>
                <span className="rounded-full bg-amber-500/20 text-amber-300 font-mono text-xs font-bold border border-amber-500/40 px-3 py-0.5">
                  {safeTopicB.badge}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {safeTopicB.points.map((pt, idx) => (
                  <LegoBlock key={idx} id={`right-point-${idx}`} style={pointStyle(idx)} label={`Ý B.${idx + 1}`} kind="step">
                    <div
                      style={{ fontSize: `var(--lego-font-size, ${Math.round(baseFontSize * 0.78)}px)` }}
                      className="rounded-xl bg-slate-950/45 border border-amber-400/20 p-3 text-slate-100 leading-snug h-full"
                    >
                      {pt}
                    </div>
                  </LegoBlock>
                ))}
              </div>
            </div>
          </LegoBlock>
        </div>

        {conclusionNode}
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="lab" className="flex flex-col justify-between p-12">
      {headerNode}

      {/* Center Versus Arena */}
      <div
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center center',
        }}
        className={`flex-1 my-4 ${cardWidthClass('broad', cardWidth)} mx-auto w-full grid grid-cols-11 gap-4 items-center relative z-10 min-h-0`}
      >
        {/* Left Side: Topic A */}
        <LegoBlock id="left-column" label={`Cột Trái: ${safeTopicA.title}`} kind="card" className="col-span-5 h-full">
          <div
            style={{
              transform: `translateX(${(1 - slideLeft) * -80}px)`,
              opacity: slideLeft,
            }}
            className={`${getThemeClass(true)} rounded-2xl p-6 h-full flex flex-col justify-between shadow-2xl backdrop-blur-md`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span
                  style={{ fontSize: `${badgeFontSize}px` }}
                  className="rounded-full bg-blue-500/20 text-blue-400 font-mono font-bold border border-blue-500/40 px-3 py-0.5"
                >
                  {safeTopicA.badge}
                </span>
                <span className="text-xs text-blue-300/70 font-mono">01</span>
              </div>
              <h3
                style={{ fontSize: `var(--lego-font-size, ${topicTitleFontSize}px)`, lineHeight: 1.25 }}
                className="font-black text-blue-200"
              >
                {safeTopicA.title}
              </h3>
            </div>

            <div className="flex-1 flex flex-col justify-center my-4" style={{ gap: `${gapSize}px` }}>
              {safeTopicA.points.map((pt, idx) => (
                <LegoBlock
                  key={idx}
                  id={`left-point-${idx}`}
                  style={pointStyle(idx)}
                  label={`Ý A.${idx + 1}: ${String(pt).slice(0, 24)}`}
                  kind="step"
                >
                  <div
                    className="flex items-start gap-3.5 text-slate-100"
                    style={{ fontSize: `var(--lego-font-size, ${baseFontSize}px)`, lineHeight: 1.45 }}
                  >
                    <span
                      style={{
                        width: `${checkSize}px`,
                        height: `${checkSize}px`,
                        fontSize: `${Math.round(baseFontSize * 0.55)}px`,
                        marginTop: `${Math.max(2, Math.round(baseFontSize * 0.08))}px`,
                      }}
                      className="rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/40 flex items-center justify-center shrink-0 font-bold"
                    >
                      ✓
                    </span>
                    <span className="leading-snug font-medium">{pt}</span>
                  </div>
                </LegoBlock>
              ))}
            </div>
          </div>
        </LegoBlock>

        {/* Center: VS Badge */}
        <div className="col-span-1 flex justify-center items-center">
          <LegoBlock id="vs-badge" label="Huy hiệu VS trung tâm" kind="badge">
            <div
              style={{ transform: `scale(${Math.max(0, vsBadgeScale)})` }}
              className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-600 to-amber-500 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-rose-500/30 border-2 border-white/20 italic"
            >
              VS
            </div>
          </LegoBlock>
        </div>

        {/* Right Side: Topic B */}
        <LegoBlock id="right-column" label={`Cột Phải: ${safeTopicB.title}`} kind="card" className="col-span-5 h-full">
          <div
            style={{
              transform: `translateX(${(1 - slideRight) * 80}px)`,
              opacity: Math.max(0, slideRight),
            }}
            className={`${getThemeClass(false)} rounded-2xl p-6 h-full flex flex-col justify-between shadow-2xl backdrop-blur-md`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span
                  style={{ fontSize: `${badgeFontSize}px` }}
                  className="rounded-full bg-amber-500/20 text-amber-400 font-mono font-bold border border-amber-500/40 px-3 py-0.5"
                >
                  {safeTopicB.badge}
                </span>
                <span className="text-xs text-amber-300/70 font-mono">02</span>
              </div>
              <h3
                style={{ fontSize: `var(--lego-font-size, ${topicTitleFontSize}px)`, lineHeight: 1.25 }}
                className="font-black text-amber-200"
              >
                {safeTopicB.title}
              </h3>
            </div>

            <div className="flex-1 flex flex-col justify-center my-4" style={{ gap: `${gapSize}px` }}>
              {safeTopicB.points.map((pt, idx) => (
                <LegoBlock
                  key={idx}
                  id={`right-point-${idx}`}
                  style={pointStyle(idx)}
                  label={`Ý B.${idx + 1}: ${String(pt).slice(0, 24)}`}
                  kind="step"
                >
                  <div
                    className="flex items-start gap-3.5 text-slate-100"
                    style={{ fontSize: `var(--lego-font-size, ${baseFontSize}px)`, lineHeight: 1.45 }}
                  >
                    <span
                      style={{
                        width: `${checkSize}px`,
                        height: `${checkSize}px`,
                        fontSize: `${Math.round(baseFontSize * 0.55)}px`,
                        marginTop: `${Math.max(2, Math.round(baseFontSize * 0.08))}px`,
                      }}
                      className="rounded-lg bg-amber-500/25 text-amber-400 font-mono flex items-center justify-center shrink-0 font-bold border border-amber-500/40"
                    >
                      ✓
                    </span>
                    <span className="leading-snug font-medium">{pt}</span>
                  </div>
                </LegoBlock>
              ))}
            </div>
          </div>
        </LegoBlock>
      </div>

      {conclusionNode}
    </FlatStage>
  );
};
