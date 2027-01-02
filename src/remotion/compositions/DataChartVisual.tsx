'use client';

import { ChartPlot } from './ChartPlot';
import { sceneBeat } from './sceneBeat';
import { cardWidthClass } from './cardWidth';
import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DataChartProps } from '@/types/stem';
import { FlatStage } from '../flat/FlatStage';
import { resolveLayoutVariant } from '../flat/sceneDirector';
import { LegoBlock } from '../lego/LegoBlock';

/** Height of a bar's value badge and the gap below it, in pixels. */
const VALUE_ROW = 30;

export const DataChartVisual: React.FC<DataChartProps> = (props) => {
  const {
    motionVersion,
    chartType = 'bar',
    durationInFrames = 150,
    title,
    xAxisLabel,
    yAxisLabel,
    dataPoints,
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;
  const variant = resolveLayoutVariant(props);

  const baseSize = customFontSize || 30;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeDataPoints = Array.isArray(dataPoints) && dataPoints.length > 0 ? dataPoints : [];

  const numericValues = safeDataPoints.map((d) => (Number.isFinite(d.value) ? d.value : 0));
  const rawMax = Math.max(...numericValues.map((v) => Math.abs(v)), 0);
  const maxValue = rawMax > 0 ? rawMax : 1;
  const highestVal = Math.max(...numericValues);
  const lowestVal = Math.min(...numericValues);
  const avgVal = numericValues.reduce((sum, v) => sum + v, 0) / Math.max(1, numericValues.length);
  const highestPoint = safeDataPoints.find((d) => d.value === highestVal) || safeDataPoints[0];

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

  const headerNode = (
    <LegoBlock id="header" label="Tiêu đề Biểu đồ" kind="title" className="relative z-10">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded bg-emerald-600/20 text-emerald-400 text-xs font-bold uppercase tracking-wider border border-emerald-500/30">
            BIỂU ĐỒ SỐ LIỆU
          </span>
          <h2 className="text-2xl font-bold text-slate-100" style={{ fontSize: `var(--lego-font-size, ${Math.round(baseSize * 0.95)}px)` }}>{title}</h2>
        </div>
        <span className="text-sm text-slate-400">Trực quan hóa số liệu thực nghiệm</span>
      </div>
    </LegoBlock>
  );

  if (safeDataPoints.length === 0) {
    return (
      <FlatStage ambience="ocean" className="flex flex-col justify-between p-16">
        {headerNode}
        <p className="my-auto text-center text-3xl text-slate-300">Cảnh này chưa có số liệu</p>
      </FlatStage>
    );
  }

  const renderChartBody = () =>
    motionVersion === 1 && (chartType === 'line' || safeDataPoints.some((point) => point.value < 0)) ? (
      <ChartPlot chartType={chartType} dataPoints={safeDataPoints} frame={frame} durationInFrames={durationInFrames} baseSize={baseSize} />
    ) : (
      <div className="h-72 flex items-end justify-around gap-6 border-b border-l border-slate-700 p-4">
        {safeDataPoints.map((point, idx) => {
          const barDelay = 15 + idx * 8;
          const barSpring = motionVersion === 1
            ? sceneBeat(frame, durationInFrames, idx, safeDataPoints.length)
            : spring({ frame: frame - barDelay, fps, config: { damping: 12, stiffness: 100 } });

          const heightShare = Math.max(0, barSpring * Math.min(Math.abs(point.value) / maxValue, 1));

          return (
            <LegoBlock
              key={idx}
              id={`data-point-${idx}`}
              label={`Cột dữ liệu #${idx + 1}: ${point.label}`}
              kind="step"
              className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
            >
              {/* Bars are measured against the space above the label, less the value's own row, so the tallest one keeps its full height. */}
              <div className="w-full flex-1 min-h-0 flex flex-col items-center justify-end gap-2">
                <div
                  style={{ opacity: barSpring, fontSize: `var(--lego-font-size, ${Math.max(11, Math.round(baseSize * 0.45))}px)` }}
                  className="shrink-0 text-xs font-mono font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/40"
                >
                  {point.value}
                </div>
                <div
                  data-chart-bar="true"
                  style={{
                    height: `calc((100% - ${VALUE_ROW}px) * ${heightShare.toFixed(4)})`,
                    background: `var(--lego-frame-color, ${point.color || 'linear-gradient(to top, #059669, #34d399)'})`,
                  }}
                  className="shrink-0 w-full max-w-[64px] rounded-t-lg shadow-lg relative"
                />
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-300 font-mono mt-2 text-center truncate w-full" style={{ fontSize: `var(--lego-font-size, ${Math.max(12, Math.round(baseSize * 0.45))}px)` }}>
                {point.label}
              </span>
            </LegoBlock>
          );
        })}
      </div>
    );

  if (variant === 'horizontal-bars') {
    return (
      <FlatStage ambience="ocean" className="flex flex-col justify-between p-16">
        {headerNode}

        <LegoBlock id="chart-canvas" label="Khung Biểu đồ Thanh ngang" kind="chart" className={`my-auto ${cardWidthClass('medium', cardWidth)} w-full mx-auto relative z-10`}>
          <div
            style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
            className={`w-full ${getThemeClass()} rounded-2xl p-8 space-y-5`}
          >
            <div className="flex justify-between items-center text-xs text-slate-400 font-mono">
              <span>Đối tượng: {xAxisLabel}</span>
              <span>Đơn vị đo: {yAxisLabel}</span>
            </div>

            <div className="space-y-4">
              {safeDataPoints.map((point, idx) => {
                const barDelay = 12 + idx * 8;
                const barSpring = motionVersion === 1
                  ? sceneBeat(frame, durationInFrames, idx, safeDataPoints.length)
                  : spring({ frame: frame - barDelay, fps, config: { damping: 14, stiffness: 95 } });
                const widthPct = Math.min(100, (Math.abs(point.value) / maxValue) * 100);
                const animatedWidth = Math.max(4, barSpring * widthPct);

                return (
                  <LegoBlock key={idx} id={`data-point-${idx}`} label={`Thanh dữ liệu #${idx + 1}: ${point.label}`} kind="step">
                    <div className="grid grid-cols-12 gap-4 items-center">
                      <span
                        style={{ fontSize: `var(--lego-font-size, ${Math.max(13, Math.round(baseSize * 0.52))}px)` }}
                        className="col-span-3 font-semibold text-slate-200 truncate text-right"
                      >
                        {point.label}
                      </span>
                      <div className="col-span-7 h-9 rounded-xl bg-slate-950/55 border border-slate-800 overflow-hidden p-1">
                        <div
                          data-chart-bar="true"
                          style={{
                            width: `${animatedWidth}%`,
                            background: `var(--lego-frame-color, ${point.color || 'linear-gradient(90deg, #059669, #34d399)'})`,
                          }}
                          className="h-full rounded-lg shadow-md"
                        />
                      </div>
                      <span
                        style={{ fontSize: `var(--lego-font-size, ${Math.max(13, Math.round(baseSize * 0.52))}px)` }}
                        className="col-span-2 font-mono font-black text-emerald-300"
                      >
                        {point.value}
                      </span>
                    </div>
                  </LegoBlock>
                );
              })}
            </div>
          </div>
        </LegoBlock>
      </FlatStage>
    );
  }

  if (variant === 'chart-with-summary') {
    return (
      <FlatStage ambience="ocean" className="flex flex-col justify-between p-14">
        {headerNode}

        <div
          style={{ transform: `scale(${cardScale || 1.0})`, transformOrigin: 'center center' }}
          className={`my-auto ${cardWidthClass('broad', cardWidth)} w-full mx-auto relative z-10 grid grid-cols-12 gap-7 items-stretch`}
        >
          <LegoBlock id="chart-canvas" label="Khung Biểu đồ Chính" kind="chart" className="col-span-8">
            <div className={`w-full h-full ${getThemeClass()} rounded-2xl p-7 flex flex-col justify-between`}>
              <div className="flex justify-between items-center mb-4 text-xs text-slate-400">
                <span>Trục tung: {yAxisLabel}</span>
                <span>Trục hoành: {xAxisLabel}</span>
              </div>
              {renderChartBody()}
            </div>
          </LegoBlock>

          {/* Right 4 cols: Auto-computed STEM Summary Cards */}
          <div className="col-span-4 flex flex-col justify-between gap-4">
            <div className={`${getThemeClass()} rounded-2xl p-5`}>
              <span className="text-[11px] font-mono uppercase text-emerald-400 block mb-1">Giá trị Cao nhất (Max)</span>
              <div className="text-3xl font-black text-emerald-200 font-mono">{highestVal}</div>
              <span className="text-xs text-slate-300 mt-1 block truncate">Mẫu: {highestPoint?.label}</span>
            </div>

            <div className={`${getThemeClass()} rounded-2xl p-5`}>
              <span className="text-[11px] font-mono uppercase text-cyan-400 block mb-1">Trung bình Thực nghiệm (Avg)</span>
              <div className="text-3xl font-black text-cyan-200 font-mono">{Number.isInteger(avgVal) ? avgVal : avgVal.toFixed(2)}</div>
              <span className="text-xs text-slate-300 mt-1 block">Trên {safeDataPoints.length} mẫu khảo sát</span>
            </div>

            <div className={`${getThemeClass()} rounded-2xl p-5`}>
              <span className="text-[11px] font-mono uppercase text-amber-400 block mb-1">Biên độ Chênh lệch (Δ)</span>
              <div className="text-3xl font-black text-amber-200 font-mono">
                {Number.isInteger(highestVal - lowestVal) ? highestVal - lowestVal : (highestVal - lowestVal).toFixed(2)}
              </div>
              <span className="text-xs text-slate-300 mt-1 block">Min: {lowestVal} ➔ Max: {highestVal}</span>
            </div>
          </div>
        </div>
      </FlatStage>
    );
  }

  return (
    <FlatStage ambience="ocean" className="flex flex-col justify-between p-16">
      {headerNode}

      {/* Main Chart Graphic - Inner Component Card */}
      <LegoBlock id="chart-canvas" label="Khung Biểu đồ Chính" kind="chart" className={`my-auto ${cardWidthClass('narrow', cardWidth)} w-full mx-auto relative z-10`}>
        <div
          style={{
            transform: `scale(${cardScale || 1.0})`,
            transformOrigin: 'center center',
          }}
          className={`w-full ${getThemeClass()} rounded-2xl p-8`}
        >
          <div className="flex justify-between items-center mb-6 text-xs text-slate-400" style={{ fontSize: `${Math.max(12, Math.round(baseSize * 0.45))}px` }}>
            <span>Trục tung: {yAxisLabel}</span>
            <span>Trục hoành: {xAxisLabel}</span>
          </div>

          {renderChartBody()}
        </div>
      </LegoBlock>
    </FlatStage>
  );
};
