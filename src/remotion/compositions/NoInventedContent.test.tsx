import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SceneData } from '@/types/stem';
import { ChemicalReaction } from './ChemicalReaction';
import { ComparisonSplit } from './ComparisonSplit';
import { DataChartVisual } from './DataChartVisual';
import { DiagramExplainer } from './DiagramExplainer';
import { GeometrySpace } from './GeometrySpace';
import { AlgorithmWalkthrough } from './AlgorithmWalkthrough';
import { IllustratedExplainer } from './IllustratedExplainer';
import { MathFormulaStep } from './MathFormulaStep';
import { OutroCard } from './OutroCard';
import { ProcessTimeline } from './ProcessTimeline';
import { STEMQuizCard } from './STEMQuizCard';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 140,
  useVideoConfig: () => ({ fps: 30, width: 1920, height: 1080, durationInFrames: 150, id: 'test' }),
}));
afterEach(cleanup);

const bare = (type: SceneData['type']) => ({ id: 's', type, title: 'Tên cảnh', narration: '', durationInFrames: 150 }) as any;

describe('a scene shows only what the lesson says', () => {
  it.each([
    ['MATH_FORMULA', MathFormulaStep, /Biệt thức|Nghiệm tổng quát|Đồ thị/],
    ['CHEMICAL_REACTION', ChemicalReaction, /Hydro|phát nổ|500|Điều kiện|°C|%/],
    ['COMPARISON_SPLIT', ComparisonSplit, /Khái Niệm|Đặc tính|hiện tượng|bổ trợ/],
    ['DATA_CHART', DataChartVisual, /Mẫu A|Infinity|NaN/],
    ['DIAGRAM_EXPLAINER', DiagramExplainer, /Cấu trúc trọng tâm|Trường lực/],
    ['GEOMETRY_SPACE', GeometrySpace, /Pytago|cạnh huyền bằng|Đẳng thức chuẩn/],
    ['PROCESS_TIMELINE', ProcessTimeline, /Nguyên Phân|Kỳ Đầu|Giai Đoạn/],
    ['ALGORITHM_WALKTHROUGH', AlgorithmWalkthrough, /bubble_sort|Hoán đổi|Khởi tạo/],
    ['ILLUSTRATED_EXPLAINER', IllustratedExplainer, /tế bào|Khái niệm/],
    ['STEM_QUIZ', STEMQuizCard, /Phương án|Ghi nhớ bản chất/],
    ['OUTRO', OutroCard, /STEMotion Academy|HỌC TIẾP|LMS|chuyên đề/],
  ] as const)('%s without content', (type, Scene: React.FC<any>, invented) => {
    const { container } = render(<Scene {...bare(type)} />);
    expect(container.textContent).not.toMatch(invented);
  });

  it('draws the graph of the formula itself, and none for a physics formula', () => {
    const scene = { ...bare('MATH_FORMULA'), steps: [] };
    expect(render(<MathFormulaStep {...scene} latex="y = x^2 - 4" />).container.querySelector('[data-live-plot]')).not.toBeNull();
    cleanup();
    expect(render(<MathFormulaStep {...scene} latex="Q = mc\\Delta t" />).container.querySelector('[data-live-plot]')).toBeNull();
  });

  it('shows the temperature the scene states', () => {
    const { container } = render(<ChemicalReaction {...bare('CHEMICAL_REACTION')} equation="A" condition="Đun ở 80°C" />);
    expect(container.textContent).toMatch(/80\s*°C/);
  });

  it('claims a right triangle only when the sides make one', () => {
    const sides = (c: number) => render(<GeometrySpace {...bare('GEOMETRY_SPACE')} dimensions={{ a: 3, b: 4, c }} />).container.textContent;
    expect(sides(5)).toContain('9 + 16 = 25');
    cleanup();
    expect(sides(6)).not.toContain('9 + 16 = 36');
  });
});
