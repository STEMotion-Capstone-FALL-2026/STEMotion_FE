'use client';

import { ChartPlot } from './ChartPlot';
import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DataChartProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { LegoBlock } from '../lego/LegoBlock';

export const DataChartVisual: React.FC<DataChartProps> = ({
  motionVersion,
  chartType = 'bar',
  durationInFrames = 150,
  title = 'Biểu Đồ Số Liệu Trực Quan',
  xAxisLabel = 'Biến số độc lập (X)',
  yAxisLabel = 'Giá trị đo lường (Y)',
  dataPoints,
  customFontSize,
  cardScale,
  cardTheme = 'dark',
  cardWidth = 'standard',
}) => {
  const baseSize = customFontSize || 30;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeDataPoints = Array.isArray(dataPoints) && dataPoints.length > 0 ? dataPoints : [
    { label: 'Mẫu A', value: 12, color: 'linear-gradient(to top, #3b82f6, #60a5fa)' },
    { label: 'Mẫu B', value: 24, color: 'linear-gradient(to top, #6366f1, #818cf8)' },
    { label: 'Mẫu C', value: 38, color: 'linear-gradient(to top, #10b981, #34d399)' },
  ];

  const rawMax = Math.max(...safeDataPoints.map((d) => (Number.isFinite(d.value) ? d.value : 0)), 0);
  const maxValue = rawMax > 0 ? rawMax : 1;

  // Dynamic theme styling for the inner card
  const getThemeClass = () => {
    switch (cardTheme) {
      case 'contrast':
        return 'bg-slate-950/95 border-2 border-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.25)]';
      case 'glass':
        return 'bg-slate-900/40 backdrop-blur-xl border border-white/20 shadow-2xl';
      case 'light':
        return 'bg-slate-800/90 border border-slate-600/70 shadow-xl';
      case 'cyan':
        return 'bg-cyan-950/85 border border-cyan-500/50 shadow-2xl';
      case 'purple':
        return 'bg-purple-950/85 border border-purple-500/50 shadow-2xl';
      case 'amber':
        return 'bg-amber-950/85 border border-amber-500/50 shadow-2xl';
      case 'emerald':
        return 'bg-emerald-950/85 border border-emerald-500/50 shadow-2xl';
      case 'dark':
      default:
        return 'bg-slate-900/85 border border-emerald-500/30 shadow-2xl';
    }
  };


  return (
    <FlatStage ambience="ocean" className="flex flex-col justify-between p-16">

      {/* Header */}
      <LegoBlock id="header" label="Tiêu đề Biểu đồ" kind="title" className="relative z-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded bg-emerald-600/20 text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider border border-emerald-500/30">
              DATA CHART VISUAL
            </span>
            <h2 className="text-2xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
          </div>
          <span className="text-sm text-slate-400 font-mono">Dynamic Bar & Trend Simulation</span>
        </div>
      </LegoBlock>

      {/* Main Chart Graphic - Inner Component Card */}
      <LegoBlock id="chart-canvas" label="Khung Biểu đồ Chính" kind="chart" className={`my-auto ${cardWidthClass('narrow', cardWidth)} w-full mx-auto relative z-10`}>
        <div 
          style={{
            transform: `scale(${cardScale || 1.0})`,
            transformOrigin: 'center center',
            transition: 'transform 0.2s ease',
          }}
          className={`w-full ${getThemeClass()} rounded-2xl p-8`}
        >
          <div className="flex justify-between items-center mb-6 text-xs text-slate-400 font-mono" style={{ fontSize: `${Math.max(12, Math.round(baseSize * 0.45))}px` }}>
            <span>Y-Axis: {yAxisLabel}</span>
            <span>X-Axis: {xAxisLabel}</span>
          </div>

          {motionVersion === 1 && (chartType === 'line' || safeDataPoints.some(point => point.value < 0)) ? (
            <ChartPlot chartType={chartType} dataPoints={safeDataPoints} frame={frame} durationInFrames={durationInFrames} baseSize={baseSize} />
          ) : (
          <div className="h-72 flex items-end justify-around gap-6 border-b border-l border-slate-700 p-4">
            {safeDataPoints.map((point, idx) => {
              const barDelay = 15 + idx * 8;
              const barSpring = motionVersion === 1 ? sceneBeat(frame, durationInFrames, idx, safeDataPoints.length) : spring({
                frame: frame - barDelay,
                fps,
                config: { damping: 12, stiffness: 100 },
              });

              const heightPercent = Math.min((point.value / maxValue) * 100, 100);
              const animatedHeight = Math.max(0, barSpring * heightPercent);

              return (
                <LegoBlock
                  key={idx}
                  id={`data-point-${idx}`}
                  label={`Cột dữ liệu #${idx + 1}: ${point.label}`}
                  kind="step"
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  {/* Value tooltip on top */}
                  <div 
                    style={{ opacity: barSpring, fontSize: `var(--lego-font-size, ${Math.max(11, Math.round(baseSize * 0.45))}px)` }}
                    className="text-xs font-mono font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/40"
                  >
                    {point.value}
                  </div>

                  {/* Bar */}
                  <div 
                    style={{
                      height: `${animatedHeight}%`,
                      background: point.color || 'linear-gradient(to top, #059669, #34d399)',
                    }}
                    className={`w-full max-w-[64px] rounded-t-lg shadow-lg relative group ${motionVersion === 1 ? '' : 'transition-all'}`}
                  />

                  {/* Label */}
                  <span className="text-xs font-medium text-slate-300 font-mono mt-2 text-center truncate w-full" style={{ fontSize: `var(--lego-font-size, ${Math.max(12, Math.round(baseSize * 0.45))}px)` }}>
                    {point.label}
                  </span>
                </LegoBlock>
              );
            })}
          </div>
          )}
        </div>
      </LegoBlock>

    </FlatStage>
  );
};
