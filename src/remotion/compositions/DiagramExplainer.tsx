'use client';

import { DiagramGraphic } from './DiagramGraphic';
import { sceneReveal } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DiagramExplainerProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

export const DiagramExplainer: React.FC<DiagramExplainerProps> = (props) => {
  const {
    motionVersion,
    durationInFrames = 150,
    title = 'Sơ đồ cơ chế khoa học',
    diagramTitle = 'Mô hình trực quan',
    labels,
    svgType,
    circuits,
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const isDiagramRight = resolveLayoutVariant(props) === 'diagram-right';
  const safeLabels = Array.isArray(labels) && labels.length > 0 ? labels : [
    { name: 'Cấu trúc trọng tâm', description: 'Phần tử tương tác chính của hệ thống' },
    { name: 'Trường lực / Môi trường', description: 'Tác nhân kích hoạt phản ứng hoặc chuyển động' },
  ];

  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-purple-400 shadow-[0_0_35px_rgba(168,85,247,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      default:
        return 'bg-slate-900/80 border border-purple-500/30 shadow-2xl';
    }
  };

  const getLabelCardThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-purple-400/80 shadow-[0_0_24px_rgba(168,85,247,0.2)]';
      case 'glass':
        return 'bg-slate-900/35 backdrop-blur-xl border border-white/20 shadow-xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-lg';
      default:
        return 'bg-slate-900/60 border border-slate-800 backdrop-blur-sm';
    }
  };

  const baseSize = customFontSize || 30;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const diagramScale = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 80 },
  });

  return (
    <FlatStage ambience="lab" className="flex flex-col justify-between p-16">

      {/* Header */}
      <LegoBlock id="header" label="Tiêu đề Sơ đồ" kind="title" className="relative z-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded bg-purple-600/20 text-purple-400 font-mono text-xs font-bold uppercase tracking-wider border border-purple-500/30">
              DIAGRAM EXPLAINER
            </span>
            <h2 className="text-2xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
          </div>
          <span className="text-sm text-slate-400 font-mono" style={{ fontSize: `${Math.max(12, Math.round(baseSize * 0.5))}px` }}>{diagramTitle}</span>
        </div>
      </LegoBlock>

      {/* Main Diagram Area with Interactive Pins / Annotations */}
      <div 
        style={{
          transform: `scale(${cardScale || 1.0})`,
          transformOrigin: 'center center',
          transition: 'transform 0.2s ease',
        }}
        className={`my-auto ${cardWidthClass('medium', cardWidth)} w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 items-center relative z-10`}
      >
        {/* SVG Schematic Area */}
        <LegoBlock id="center-diagram" label={`Khung Sơ đồ (${diagramTitle})`} kind="diagram" className={isDiagramRight ? 'md:order-2' : undefined}>
          <div 
            style={{ transform: `scale(${diagramScale})` }}
            className={`w-full h-80 ${getThemeClass()} rounded-2xl relative flex items-center justify-center p-6 shadow-2xl overflow-hidden`}
          >
            <DiagramGraphic
              type={motionVersion === 1 ? svgType : 'pendulum'}
              circuits={motionVersion === 1 ? circuits : undefined}
              frame={frame}
              fps={fps}
            />
          </div>
        </LegoBlock>

        {/* Labels and Descriptions List */}
        <div className="flex flex-col gap-4">
          {safeLabels.map((item, idx) => {
            const labelDelay = 20 + idx * 20;
            const labelOpacity = sceneReveal(frame, durationInFrames, motionVersion, idx, safeLabels.length, [labelDelay, labelDelay + 12]);
            const labelX = 20 * (1 - labelOpacity);

            return (
              <LegoBlock key={idx} id={`label-${idx}`} label={`Nhãn chú thích #${idx + 1}: ${item.name}`} kind="card">
                <div
                  style={{
                    opacity: labelOpacity,
                    transform: `translateX(${labelX}px)`,
                  }}
                  className={`p-4 rounded-xl ${getLabelCardThemeClass()} flex items-start gap-4 hover:border-purple-500/50 transition-colors`}
                >
                  <div className="w-8 h-8 rounded-lg bg-purple-600/30 border border-purple-500/40 text-purple-300 font-bold flex items-center justify-center shrink-0 text-sm">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-100 text-base" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.65)}px)` }}>{item.name}</h4>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed" style={{ fontSize: `var(--lego-font-size, ${Math.max(13, Math.round(baseSize * 0.5))}px)` }}>{item.description}</p>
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
