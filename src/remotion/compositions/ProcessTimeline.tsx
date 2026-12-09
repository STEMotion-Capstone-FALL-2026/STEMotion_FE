'use client';

import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ProcessTimelineProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { getSceneDirector, resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

export const ProcessTimeline: React.FC<ProcessTimelineProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title,
    processTitle = 'Chu Trình Nguyên Phân Tế Bào (Mitosis Lifecycle)',
    stages = [
      {
        stageNumber: 1,
        title: 'Kỳ Đầu (Prophase)',
        description: 'Nhiễm sắc thể kép bắt đầu co xoắn, màng nhân và nhân con tiêu biến dần.',
        badge: 'Giai Đoạn 1',
      },
      {
        stageNumber: 2,
        title: 'Kỳ Giữa (Metaphase)',
        description: 'Các NST kép co xoắn cực đại và xếp thành 1 hàng trên mặt phẳng xích đạo.',
        badge: 'Giai Đoạn 2',
      },
      {
        stageNumber: 3,
        title: 'Kỳ Sau (Anaphase)',
        description: 'Mỗi NST kép tách nhau tại tâm động thành 2 NST đơn phân ly về 2 cực.',
        badge: 'Giai Đoạn 3',
      },
      {
        stageNumber: 4,
        title: 'Kỳ Cuối (Telophase)',
        description: 'NST dãn xoắn, màng nhân tái lập, tế bào chất phân chia tạo 2 tế bào con.',
        badge: 'Giai Đoạn 4',
      },
    ],
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

  const safeStages = Array.isArray(stages) && stages.length > 0 ? stages : [
    { stageNumber: 1, title: 'Giai Đoạn 1', description: 'Khởi đầu tiến trình khoa học', badge: 'Pha 1' },
    { stageNumber: 2, title: 'Giai Đoạn 2', description: 'Chuyển hóa và phản ứng trọng tâm', badge: 'Pha 2' },
    { stageNumber: 3, title: 'Giai Đoạn 3', description: 'Phân ly và giải phóng năng lượng', badge: 'Pha 3' },
    { stageNumber: 4, title: 'Giai Đoạn 4', description: 'Hoàn tất và thiết lập trạng thái bền vững', badge: 'Pha 4' },
  ];

  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/90 border border-emerald-500/40 shadow-xl shadow-emerald-950/30';
    }
  };

  const stageGridColsClass =
    safeStages.length <= 1
      ? 'grid-cols-1 max-w-2xl mx-auto w-full'
      : safeStages.length === 2
      ? 'grid-cols-2'
      : safeStages.length === 3 || safeStages.length === 5 || safeStages.length === 6
      ? 'grid-cols-3'
      : 'grid-cols-4';

  const baseSize = customFontSize || 30;
  const stageTitleSize = Math.round(baseSize * 0.65);
  const stageDescSize = Math.max(12, Math.round(baseSize * 0.48));
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lineProgress = interpolate(frame, [0, motionVersion === 1 ? Math.max(1, (durationInFrames - 1) * 0.84) : 45], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const focusEnabled = getSceneDirector(props).focusMode !== 'off';
  const focusedStageIdx = Math.min(
    safeStages.length - 1,
    Math.max(0, Math.floor((frame / Math.max(1, durationInFrames)) * safeStages.length))
  );

  const headerNode = (
    <LegoBlock id="header" label="Tiêu đề Tiến trình" kind="title" className="relative z-10">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider border border-emerald-500/30">
            TIẾN TRÌNH & CHU TRÌNH STEM
          </span>
          <h2 className="text-2xl font-extrabold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
        </div>
        <span className="text-xs text-emerald-300/80 font-mono">Process Dynamic Flow</span>
      </div>
    </LegoBlock>
  );

  if (variant === 'vertical-roadmap') {
    return (
      <FlatStage ambience="ocean" className="flex flex-col justify-between p-14">
        {headerNode}

        <LegoBlock id="process-subheader" label="Chủ đề Chu trình" kind="subtitle" className="relative z-10">
          <div className="my-1 flex items-center gap-3">
            <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest">Lộ trình:</span>
            <h3 className="text-lg font-bold text-slate-200" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.72)}px)` }}>{processTitle}</h3>
          </div>
        </LegoBlock>

        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`flex-1 my-2 ${cardWidthClass('medium', cardWidth)} mx-auto w-full flex flex-col justify-center gap-3 relative z-10`}
        >
          {safeStages.map((stg, idx) => {
            const delay = idx * 10;
            const cardSpring = motionVersion === 1 ? sceneBeat(frame, durationInFrames, idx, safeStages.length) : spring({
              frame: frame - delay,
              fps,
              config: { damping: 14, stiffness: 90 },
            });
            return (
              <LegoBlock key={idx} id={`stage-${idx}`} label={`Giai đoạn #${idx + 1}: ${stg.title}`} kind="step">
                <div
                  style={{
                    transform: `translateX(${(1 - Math.max(0, cardSpring)) * 36}px)`,
                    opacity: Math.max(0, cardSpring),
                  }}
                  className={`${getThemeClass()} rounded-2xl px-6 py-3.5 flex items-center gap-5`}
                >
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 font-mono text-base font-black flex items-center justify-center border border-emerald-400/40 shrink-0">
                    {String(stg.stageNumber || idx + 1).padStart(2, '0')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-0.5">
                      <h4 style={{ fontSize: `var(--lego-font-size, ${stageTitleSize}px)` }} className="font-bold text-slate-100">
                        {stg.title}
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono text-emerald-300 font-semibold">
                        {stg.badge || `Pha ${idx + 1}`}
                      </span>
                    </div>
                    <p style={{ fontSize: `var(--lego-font-size, ${stageDescSize}px)` }} className="text-slate-300 leading-snug">
                      {stg.description}
                    </p>
                  </div>
                </div>
              </LegoBlock>
            );
          })}
        </div>
      </FlatStage>
    );
  }

  if (variant === 'circular-cycle') {
    const count = safeStages.length;
    const rx = 540;
    const ry = 275;
    return (
      <FlatStage ambience="ocean" className="flex flex-col justify-between p-12">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className="flex-1 relative w-full max-w-[1680px] mx-auto my-2 z-10 flex items-center justify-center"
        >
          {/* Circular Orbit Ring SVG */}
          <svg width="1200" height="620" viewBox="0 0 1200 620" className="absolute pointer-events-none overflow-visible">
            <ellipse
              cx="600"
              cy="310"
              rx={rx}
              ry={ry}
              fill="none"
              stroke="rgba(16, 185, 129, 0.35)"
              strokeWidth="4"
              strokeDasharray="12 8"
            />
          </svg>

          {/* Center Hub */}
          <LegoBlock id="process-subheader" label="Tâm Chu trình" kind="subtitle" className="relative z-20">
            <div className="w-72 rounded-full px-6 py-6 bg-emerald-950/90 border-2 border-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.28)] text-center">
              <span className="text-[11px] font-mono text-emerald-300 uppercase tracking-widest block mb-1">
                Chu trình khép kín
              </span>
              <h3 className="font-extrabold text-slate-100 leading-snug" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.65)}px)` }}>
                {processTitle}
              </h3>
            </div>
          </LegoBlock>

          {/* Nodes Positioned Around the Ellipse */}
          {safeStages.map((stg, idx) => {
            const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / Math.max(1, count);
            const cx = Math.round(Math.cos(angle) * rx);
            const cy = Math.round(Math.sin(angle) * ry);
            const delay = idx * 10;
            const cardSpring = motionVersion === 1 ? sceneBeat(frame, durationInFrames, idx, count) : spring({
              frame: frame - delay,
              fps,
              config: { damping: 14, stiffness: 90 },
            });

            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `calc(50% + ${cx}px - 190px)`,
                  top: `calc(50% + ${cy}px - 80px)`,
                  width: 380,
                }}
              >
                <LegoBlock id={`stage-${idx}`} label={`Giai đoạn #${idx + 1}: ${stg.title}`} kind="step">
                  <div
                    style={{
                      opacity: Math.max(0, cardSpring),
                      transform: `scale(${0.8 + 0.2 * Math.max(0, cardSpring)})`,
                    }}
                    className={`${getThemeClass()} rounded-2xl p-4 backdrop-blur-md`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-300 font-mono text-xs font-black">
                        #{stg.stageNumber || idx + 1}
                      </span>
                      <span className="text-[10px] font-mono text-slate-300">{stg.badge || `Bước ${idx + 1}`}</span>
                    </div>
                    <h4 style={{ fontSize: `var(--lego-font-size, ${Math.round(stageTitleSize * 0.92)}px)` }} className="font-bold text-slate-100 mb-1 leading-tight">
                      {stg.title}
                    </h4>
                    <p style={{ fontSize: `var(--lego-font-size, ${Math.round(stageDescSize * 0.92)}px)` }} className="text-slate-300 leading-snug line-clamp-3">
                      {stg.description}
                    </p>
                  </div>
                </LegoBlock>
              </div>
            );
          })}
        </div>
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="ocean" className="flex flex-col justify-between p-14">
      {headerNode}

      {/* Title Subheader */}
      <LegoBlock id="process-subheader" label="Chủ đề Chu trình" kind="subtitle" className="relative z-10">
        <div className="text-center my-2">
          <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest block">
            Chủ Đề Chu Trình
          </span>
          <h3 className="text-xl font-bold text-slate-200 mt-0.5" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.75)}px)` }}>{processTitle}</h3>
        </div>
      </LegoBlock>

      {/* Timeline Pipeline */}
      <div
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center center',
        }}
        className={`flex-1 my-3 ${cardWidthClass('broad', cardWidth)} mx-auto w-full flex flex-col justify-center relative z-10`}
      >
        <div className="relative mb-6">
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 shadow-lg shadow-emerald-500/50"
              style={{ width: `${lineProgress}%` }}
            />
          </div>
        </div>

        <div className={`grid ${stageGridColsClass} gap-4`}>
          {safeStages.map((stg, idx) => {
            const delay = idx * 10;
            const cardSpring = motionVersion === 1 ? sceneBeat(frame, durationInFrames, idx, safeStages.length) : spring({
              frame: frame - delay,
              fps,
              config: { damping: 14, stiffness: 90 },
            });
            const isActive = motionVersion === 1 ? cardSpring > 0 : frame >= delay;
            const isSpotlightStage = focusEnabled && isActive && idx === focusedStageIdx;

            return (
              <LegoBlock key={idx} id={`stage-${idx}`} label={`Giai đoạn #${idx + 1}: ${stg.title}`} kind="step">
                <div
                  style={{
                    transform: `translateY(${(1 - Math.max(0, cardSpring)) * 40}px) scale(${isSpotlightStage ? 1.03 : 1})`,
                    opacity: Math.max(0, cardSpring),
                  }}
                  className={`rounded-2xl p-5 border flex flex-col justify-between backdrop-blur-md h-full ${
                    isActive
                      ? `${getThemeClass()} ${isSpotlightStage ? 'ring-2 ring-emerald-300 shadow-[0_0_28px_rgba(52,211,153,0.28)]' : ''}`
                      : 'bg-slate-900/40 border-slate-800 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 font-mono text-sm font-black flex items-center justify-center border border-emerald-500/30">
                        {String(stg.stageNumber || idx + 1).padStart(2, '0')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono text-slate-300 font-semibold">
                        {stg.badge || `Pha ${idx + 1}`}
                      </span>
                    </div>
                    <h4
                      style={{ fontSize: `var(--lego-font-size, ${stageTitleSize}px)` }}
                      className="font-bold text-slate-100 mb-1 leading-snug"
                    >
                      {stg.title}
                    </h4>
                    {isSpotlightStage && (
                      <HandDrawnHighlight kind="underline" color="#34d399" startFrame={Math.max(6, idx * 14)} width={130} height={10} className="mb-1.5" />
                    )}
                    <p
                      style={{ fontSize: `var(--lego-font-size, ${stageDescSize}px)` }}
                      className="text-slate-300 leading-relaxed"
                    >
                      {stg.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-emerald-400">
                    <span>TRẠNG THÁI</span>
                    <span>● ACTIVE</span>
                  </div>
                </div>
              </LegoBlock>
            );
          })}
        </div>
      </div>
    </FlatStage>
  );
};
