import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  ChemicalReactionProps,
  ComparisonSplitProps,
  DataChartProps,
  MathFormulaProps,
  OutroProps,
  ProcessTimelineProps,
  STEMQuizProps,
  SceneData,
  TitleHeroProps,
} from '../../types/stem';
import {
  LAYOUT_VARIANTS_BY_SCENE,
  SCENE_DIRECTOR_KEY,
  getSceneDirector,
  patchSceneDirector,
  resolveLayoutVariant,
} from './sceneDirector';
import { cueToFrame, normalizeWords } from '../composed/layout';
import { computeSnapPosition } from '../../components/canva/snapHelpers';
import { LEGO_BLOCK_PRESET_CATALOG, createLegoBlockPreset } from '../lego/catalog';
import { decomposeSceneToComposed, sanitizeComposedBlocks } from '../lego/decompose';
import { assertPresentationIdentity } from '../../services/stemClient';
import { TitleHeroReveal } from '../compositions/TitleHeroReveal';
import { MathFormulaStep } from '../compositions/MathFormulaStep';
import { ComparisonSplit } from '../compositions/ComparisonSplit';
import { ProcessTimeline } from '../compositions/ProcessTimeline';
import { STEMQuizCard } from '../compositions/STEMQuizCard';
import { DataChartVisual } from '../compositions/DataChartVisual';
import { ChemicalReaction } from '../compositions/ChemicalReaction';
import { OutroCard } from '../compositions/OutroCard';
import { LegoSceneProvider } from '../lego/LegoBlock';
import { SceneDirectorControls } from '../../components/views/ProducerStudio/SceneDirectorControls';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 110,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 150, width: 1920, height: 1080 }),
}));

describe('Package 1 & 2: SceneDirector, Layout Variants, Snap Guides & Cue Timing', () => {
  const baseMath: MathFormulaProps = {
    id: 'sc-math-1',
    type: 'MATH_FORMULA',
    title: 'Định luật Pascal',
    narration: 'Áp suất chất lỏng truyền nguyên vẹn theo mọi hướng tới bóng đèn.',
    durationInFrames: 150,
    latex: 'p = \\frac{F}{S}',
    steps: [
      { label: 'Bước 1', latexSnippet: 'p_1 = p_2', explanation: 'Áp suất bằng nhau' },
      { label: 'Bước 2', latexSnippet: 'F_2 = F_1 \\cdot \\frac{S_2}{S_1}', explanation: 'Khuếch đại lực nâng' },
    ],
  };

  it('stores director overrides inside componentLayouts.__scene__ while preserving BR-ST13 identity and cleaning up defaults', () => {
    expect(resolveLayoutVariant(baseMath)).toBe('top-down');

    const patched = patchSceneDirector(baseMath, {
      layoutVariant: 'sidebar-derivation',
      ambienceOverride: 'ocean',
      backdropPattern: 'blueprint',
      cameraOverride: 'static',
      transitionIn: 'zoom',
      captionStyle: 'karaoke-pill',
    });

    expect(() => assertPresentationIdentity(baseMath, patched)).not.toThrow();
    expect(patched.componentLayouts?.[SCENE_DIRECTOR_KEY]).toBeDefined();
    expect(resolveLayoutVariant(patched)).toBe('sidebar-derivation');
    expect(getSceneDirector(patched)).toMatchObject({
      layoutVariant: 'sidebar-derivation',
      ambienceOverride: 'ocean',
      backdropPattern: 'blueprint',
      cameraOverride: 'static',
      transitionIn: 'zoom',
      captionStyle: 'karaoke-pill',
    });

    const reset = patchSceneDirector(patched, {
      layoutVariant: 'top-down',
      ambienceOverride: undefined,
      backdropPattern: 'none',
      cameraOverride: 'auto',
      transitionIn: 'none',
      captionStyle: 'default',
    });
    expect(reset.componentLayouts).toBeUndefined();
  });

  it('renders every new layout variant while preserving addressable [data-lego-id] nodes', () => {
    const hero: TitleHeroProps = {
      id: 'h1',
      type: 'TITLE_HERO',
      title: 'Cầu nâng thủy lực',
      subtitle: 'Ứng dụng nguyên lí Pascal',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      badgeText: 'STEM KHTN 8',
      narration: '',
      durationInFrames: 150,
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.TITLE_HERO!) {
      const s = patchSceneDirector(hero, { layoutVariant: v.id }) as TitleHeroProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <TitleHeroReveal {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="badge"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="title"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="subtitle"]')).not.toBeNull();
      unmount();
    }

    for (const v of LAYOUT_VARIANTS_BY_SCENE.MATH_FORMULA!) {
      const s = patchSceneDirector(baseMath, { layoutVariant: v.id }) as MathFormulaProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <MathFormulaStep {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="header"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="formula-card"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="step-0"]')).not.toBeNull();
      unmount();
    }

    const comp: ComparisonSplitProps = {
      id: 'c1',
      type: 'COMPARISON_SPLIT',
      title: 'Nối tiếp vs Song song',
      narration: '',
      durationInFrames: 150,
      topicA: { title: 'Nối tiếp', badge: 'Mạch A', points: ['Cùng cường độ I'] },
      topicB: { title: 'Song song', badge: 'Mạch B', points: ['Cùng hiệu điện thế U'] },
      conclusion: 'Tùy mục đích sử dụng',
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.COMPARISON_SPLIT!) {
      const s = patchSceneDirector(comp, { layoutVariant: v.id }) as ComparisonSplitProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <ComparisonSplit {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="left-column"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="right-column"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="conclusion-banner"]')).not.toBeNull();
      unmount();
    }

    const proc: ProcessTimelineProps = {
      id: 'p1',
      type: 'PROCESS_TIMELINE',
      title: 'Quy trình Kỹ thuật',
      processTitle: '5 Bước Thiết Kế',
      narration: '',
      durationInFrames: 150,
      stages: [
        { stageNumber: 1, title: 'Xác định vấn đề', description: 'Nêu yêu cầu' },
        { stageNumber: 2, title: 'Chế tạo thử nghiệm', description: 'Đo đạc kết quả' },
      ],
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.PROCESS_TIMELINE!) {
      const s = patchSceneDirector(proc, { layoutVariant: v.id }) as ProcessTimelineProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <ProcessTimeline {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="process-subheader"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="stage-0"]')).not.toBeNull();
      unmount();
    }

    const quiz: STEMQuizProps = {
      id: 'q1',
      type: 'STEM_QUIZ',
      title: 'Câu hỏi nhanh',
      question: 'Tăng diện tích S2 gấp 4 lần S1 thì lực F2 thay đổi thế nào?',
      options: ['Tăng 4 lần', 'Giảm 4 lần', 'Không đổi', 'Tăng 2 lần'],
      correctIndex: 0,
      hint: 'F2/F1 = S2/S1',
      explanation: 'Theo nguyên lí Pascal, lực tỉ lệ thuận với tiết diện.',
      narration: '',
      durationInFrames: 150,
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.STEM_QUIZ!) {
      const s = patchSceneDirector(quiz, { layoutVariant: v.id }) as STEMQuizProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <STEMQuizCard {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="question-box"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="option-0"]')).not.toBeNull();
      unmount();
    }

    const chart: DataChartProps = {
      id: 'd1',
      type: 'DATA_CHART',
      title: 'Thực nghiệm đo lực',
      chartType: 'bar',
      xAxisLabel: 'Mẫu',
      yAxisLabel: 'N',
      dataPoints: [
        { label: 'Ống 5ml', value: 5 },
        { label: 'Ống 20ml', value: 20 },
      ],
      narration: '',
      durationInFrames: 150,
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.DATA_CHART!) {
      const s = patchSceneDirector(chart, { layoutVariant: v.id }) as DataChartProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <DataChartVisual {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="chart-canvas"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="data-point-0"]')).not.toBeNull();
      unmount();
    }

    const chem: ChemicalReactionProps = {
      id: 'ch1',
      type: 'CHEMICAL_REACTION',
      title: 'Phản ứng điện phân',
      equation: '2H_2O \\rightarrow 2H_2 + O_2',
      reactants: 'Nước',
      products: 'Hydro và Oxy',
      condition: 'Dòng điện một chiều',
      observation: 'Sủi bọt khí ở hai điện cực',
      narration: '',
      durationInFrames: 150,
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.CHEMICAL_REACTION!) {
      const s = patchSceneDirector(chem, { layoutVariant: v.id }) as ChemicalReactionProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <ChemicalReaction {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="equation-card"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="flask-card"]')).not.toBeNull();
      unmount();
    }

    const outro: OutroProps = {
      id: 'o1',
      type: 'OUTRO',
      title: 'Tổng kết',
      summaryPoints: ['Điểm 1', 'Điểm 2'],
      nextLessonSuggestion: 'Áp suất khí quyển',
      instructorName: 'Tổ KHTN',
      narration: '',
      durationInFrames: 150,
    };
    for (const v of LAYOUT_VARIANTS_BY_SCENE.OUTRO!) {
      const s = patchSceneDirector(outro, { layoutVariant: v.id }) as OutroProps;
      const { container, unmount } = render(
        <LegoSceneProvider scene={s}>
          <OutroCard {...s} />
        </LegoSceneProvider>
      );
      expect(container.querySelector('[data-lego-id="takeaways-list"]')).not.toBeNull();
      expect(container.querySelector('[data-lego-id="cta-banner"]')).not.toBeNull();
      unmount();
    }
  });

  it('supports numeric second cues (e.g. 2.5s) as well as narration word cues', () => {
    const words = normalizeWords(baseMath.narration);
    expect(cueToFrame(words, '2.5s', 180)).toBe(75);
    expect(cueToFrame(words, '@1s', 180)).toBe(30);
    expect(cueToFrame(words, 'bóng đèn', 180)).toBeGreaterThan(90);
  });

  it('snaps dragged blocks to canvas center (960, 540) and sibling edges', () => {
    const res = computeSnapPosition({ x: 554, y: 416, w: 800, h: 240 }, []);
    // Center of 800x240 at (554, 416) is (954, 536) -> within 14px of (960, 540)!
    expect(res.x).toBe(560);
    expect(res.y).toBe(420);
    expect(res.guides).toEqual([
      { orientation: 'vertical', position: 960, kind: 'center' },
      { orientation: 'horizontal', position: 540, kind: 'center' },
    ]);
  });

  it('creates valid presets and sanitizes decomposed blocks to backend ComposedSceneValidator bounds', () => {
    for (const item of LEGO_BLOCK_PRESET_CATALOG) {
      const blk = createLegoBlockPreset(item.id, 1);
      expect(blk.id).toBeTruthy();
    }

    const oversized = Array.from({ length: 16 }, (_, idx) => ({
      id: 'dup',
      kind: 'text' as const,
      text: 'A'.repeat(300),
      x: idx * 20,
    }));
    const clean = sanitizeComposedBlocks(oversized);
    expect(clean.length).toBe(12);
    expect(new Set(clean.map((b) => b.id)).size).toBe(12);
    expect(clean[0].text!.length).toBeLessThanOrEqual(220);

    const decomposed = decomposeSceneToComposed(baseMath);
    expect(decomposed.type).toBe('COMPOSED');
    expect(decomposed.blocks.length).toBeGreaterThanOrEqual(3);
    expect(decomposed.blocks.length).toBeLessThanOrEqual(12);
  });

  it('updates variant and director settings via SceneDirectorControls UI', () => {
    let current: SceneData = baseMath;
    const { rerender } = render(
      <SceneDirectorControls
        selectedScene={current}
        updateSceneProperty={(updater) => {
          current = updater(current);
        }}
      />
    );

    fireEvent.click(screen.getByText('Bảng biến đổi 2 cột'));
    expect(resolveLayoutVariant(current)).toBe('sidebar-derivation');

    rerender(
      <SceneDirectorControls
        selectedScene={current}
        updateSceneProperty={(updater) => {
          current = updater(current);
        }}
      />
    );
    fireEvent.change(screen.getByLabelText('Họa tiết lớp học'), { target: { value: 'grid' } });
    expect(getSceneDirector(current).backdropPattern).toBe('grid');
  });
});
