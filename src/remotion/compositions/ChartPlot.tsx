import React from 'react';
import type { DataChartProps } from '../../types/stem';
import { LegoBlock, useLegoScene } from '../lego/LegoBlock';
import { sceneBeat } from './sceneBeat';

type PlotProps = Pick<DataChartProps, 'chartType' | 'dataPoints' | 'durationInFrames'> & {
  frame: number;
  baseSize?: number;
};

export function ChartPlot({ chartType, dataPoints, frame, durationInFrames, baseSize = 30 }: PlotProps) {
  const { componentLayouts } = useLegoScene();
  const labelFontSize = Math.max(12, Math.round(baseSize * 0.45));
  const valueOffset = Math.max(19, labelFontSize + 6);
  const width = 800;
  const height = 240;
  if (dataPoints.length === 0) return null;
  const values = dataPoints.map(point => (Number.isFinite(point.value) ? point.value : 0));
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const magnitude = Math.max(high, -low) || 1;
  // Normalize before subtraction so opposite finite extremes cannot overflow.
  const y = (value: number) => 20 + 180 * ((high / magnitude - value / magnitude) / ((high / magnitude - low / magnitude) || 1));
  const baseline = y(0);
  const column = width / values.length;
  const points = dataPoints.map((point, i) => {
    const id = `data-point-${i}`;
    const layout = componentLayouts[id];
    const safeValue = values[i];
    const top = y(safeValue);
    const scaleY = (layout?.scale ?? 1) * (layout?.scaleY ?? 1);
    return { ...point, id, top, hidden: layout?.hidden,
      x: column * (i + 0.5) + (layout?.dx ?? 0),
      y: height / 2 + (top - height / 2) * scaleY + (layout?.dy ?? 0),
      progress: sceneBeat(frame, durationInFrames, i, dataPoints.length) };
  });

  return (
    <svg className="w-full" viewBox={`0 0 ${width} ${height}`} role="img"
      aria-label={chartType === 'line' ? 'Biểu đồ đường' : 'Biểu đồ cột'}>
      <line x1="0" x2={width} y1={baseline} y2={baseline} stroke="#64748b" />
      {chartType === 'line' && points.map((point, i) => {
        const previous = points[i - 1];
        if (!previous || previous.hidden || point.hidden) return null;
        return <line key={point.id} x1={previous.x} y1={previous.y}
          x2={previous.x + (point.x - previous.x) * point.progress}
          y2={previous.y + (point.y - previous.y) * point.progress} stroke="#34d399" strokeWidth="3" />;
      })}
      {points.map((point, i) => {
        const end = baseline + (point.top - baseline) * point.progress;
        const mark = chartType === 'line' ? point.top : end;
        return (
          <foreignObject key={point.id} x={i * column} width={column} height={height} overflow="visible">
            <LegoBlock id={point.id} label={point.label} kind="step" className="h-full text-center font-mono">
              <div data-chart-bar="true" className="absolute left-1/2 -translate-x-1/2" style={{
                top: chartType === 'line' ? mark - 4 : Math.min(end, baseline),
                height: chartType === 'line' ? 8 : Math.abs(end - baseline),
                width: chartType === 'line' ? 8 : Math.min(48, column * 0.65),
                borderRadius: chartType === 'line' ? '50%' : 2,
                opacity: point.progress, background: `var(--lego-frame-color, ${point.color || '#34d399'})`,
              }} />
              <div className="absolute w-full text-emerald-300" style={{
                top: mark - valueOffset, opacity: point.progress, fontSize: `var(--lego-font-size, ${labelFontSize}px)`,
              }}>{point.value}</div>
              <div className="absolute bottom-0 w-full truncate text-slate-300" style={{ fontSize: `var(--lego-font-size, ${labelFontSize}px)` }}>{point.label}</div>
            </LegoBlock>
          </foreignObject>
        );
      })}
    </svg>
  );
}
