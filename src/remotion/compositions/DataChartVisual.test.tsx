import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DataChartProps } from '../../types/stem';
import { DataChartVisual } from './DataChartVisual';

const clock = vi.hoisted(() => ({ frame: 149 }));
vi.mock('remotion', async load => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 150, width: 1920, height: 1080 }),
}));

const scene: DataChartProps = {
  id: 'temperatures', type: 'DATA_CHART', title: 'Nhiệt độ', narration: '', durationInFrames: 150,
  chartType: 'line', xAxisLabel: 'Ngày', yAxisLabel: '°C', motionVersion: 1,
  dataPoints: [{ label: 'A', value: -10 }, { label: 'B', value: 10 }],
};

it('draws a rising segment and restores its earlier position when seeking', () => {
  clock.frame = 149;
  const player = render(<DataChartVisual {...scene} />);
  const segment = () => screen.getByRole('img', {name: 'Biểu đồ đường'}).querySelectorAll('line')[1];
  expect(Number(segment().getAttribute('y2'))).toBeLessThan(Number(segment().getAttribute('y1')));
  clock.frame = 0;
  player.rerender(<DataChartVisual {...scene} />);
  expect(segment().getAttribute('x2')).toBe(segment().getAttribute('x1'));
  player.rerender(<DataChartVisual {...scene} motionVersion={undefined} />);
  expect(screen.queryByRole('img', {name: 'Biểu đồ đường'})).toBeNull();
});

it('places negative bars below zero and positive bars above it', () => {
  clock.frame = 149;
  render(<DataChartVisual {...scene} chartType="bar" />);
  const chart = screen.getByRole('img', { name: 'Biểu đồ cột' });
  const zero = Number(chart.querySelector('line')!.getAttribute('y1'));
  const bar = (i: number) => chart.querySelector<HTMLElement>(`[data-lego-id="data-point-${i}"] > div`)!.style;
  expect(parseFloat(bar(0).top)).toBe(zero);
  expect(parseFloat(bar(0).height)).toBeGreaterThan(0);
  expect(parseFloat(bar(1).top) + parseFloat(bar(1).height)).toBe(zero);
});

it('keeps bar heights in proportion, with room left for the value and the label', () => {
  clock.frame = 149;
  const { container } = render(<DataChartVisual {...scene} chartType="bar" dataPoints={[
    { label: 't=3s', value: 10.5 },
    { label: 't=4s', value: 14 },
  ]} />);
  const bars = [...container.querySelectorAll<HTMLElement>('[data-chart-bar]')];
  const shares = bars.map((bar) => Number(/([\d.]+) \* \(100% - \d+px\)/.exec(bar.style.height)?.[1]));
  expect(shares[0] / shares[1]).toBeCloseTo(0.75);
  // A bar that may shrink loses height only when it is the tallest, which hides the difference.
  bars.forEach((bar) => expect(bar.className).toContain('shrink-0'));
});
