import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChemicalReactionProps, STEMQuizProps, SceneData, TitleHeroProps } from '../../types/stem';
import {
  computeAutoDuckedBgmVolume,
  computeSceneSfxCues,
  getSoundDataUri,
} from '../audio/soundDesign';
import { HandDrawnHighlight } from '../flat/HandDrawnHighlight';
import { patchSceneDirector } from '../flat/sceneDirector';
import { LegoSceneProvider } from '../lego/LegoBlock';
import {
  StemMascotCompanion,
  computeLipSyncOpenness,
  resolveMascotMood,
} from '../mascot/StemMascotCompanion';
import { ChemicalReaction } from './ChemicalReaction';
import { DiagramGraphic } from './DiagramGraphic';
import { LiveFunctionPlot, detectMathCurveMode } from './LiveFunctionPlot';
import { STEMQuizCard } from './STEMQuizCard';
import { TitleHeroReveal } from './TitleHeroReveal';

const clock = vi.hoisted(() => ({ frame: 36 }));

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

describe('Captivating 5-Package STEM Video Output Upgrades', () => {
  it('1. synthesizes offline WAV audio URIs, auto-ducks BGM under narration, and schedules quiz/formula SFX cues', () => {
    expect(getSoundDataUri('ambientPad').startsWith('data:audio/wav;base64,')).toBe(true);
    expect(getSoundDataUri('whoosh').startsWith('data:audio/wav;base64,')).toBe(true);
    expect(getSoundDataUri('ding').startsWith('data:audio/wav;base64,')).toBe(true);

    const voicedScene: SceneData = {
      id: 's1',
      type: 'MATH_FORMULA',
      title: 'Hàm bậc hai',
      latex: 'y = ax^2 + bx + c',
      steps: [],
      narration: 'Giải phương trình bậc hai trên mặt phẳng tọa độ.',
      durationInFrames: 120,
    };
    const silentScene: SceneData = {
      ...voicedScene,
      id: 's2',
      narration: '',
    };

    const duckedVol = computeAutoDuckedBgmVolume([voicedScene, silentScene], 50, 240, () => 'auto');
    const fullVol = computeAutoDuckedBgmVolume([voicedScene, silentScene], 170, 240, () => 'auto');
    const mutedVol = computeAutoDuckedBgmVolume([voicedScene], 50, 120, () => 'muted');

    expect(duckedVol).toBeGreaterThan(0);
    expect(fullVol).toBeGreaterThan(duckedVol);
    expect(mutedVol).toBe(0);

    const quizScene: STEMQuizProps = {
      id: 'q1',
      type: 'STEM_QUIZ',
      title: 'Quiz',
      question: 'Định luật Ôm là gì?',
      options: ['I = U/R', 'I = U*R'],
      correctIndex: 0,
      hint: 'Tỉ lệ thuận với U',
      explanation: 'I = U/R',
      narration: '',
      durationInFrames: 180,
      motionVersion: 1,
    };
    const cues = computeSceneSfxCues(quizScene, 1, 30);
    expect(cues.some((c) => c.id === 'whoosh')).toBe(true);
    expect(cues.some((c) => c.id === 'tick')).toBe(true);
    expect(cues.some((c) => c.id === 'ding')).toBe(true);
  });

  it('2. renders live 3B1B math plots, color-morphing heated chemistry flask with thermometer, and optics/wave physics diagrams', () => {
    expect(detectMathCurveMode('f(x) = ax^2 + bx + c')).toBe('parabola');
    expect(detectMathCurveMode('u = A\\cos(\\omega t + \\varphi)')).toBe('wave');

    const plot = render(<LiveFunctionPlot latex="y = x^2 - 4" frame={60} durationInFrames={150} />);
    expect(plot.getByRole('img', { name: 'Đồ thị hàm số động' })).toBeTruthy();

    clock.frame = 75;
    const chemScene: ChemicalReactionProps = {
      id: 'chem-1',
      type: 'CHEMICAL_REACTION',
      title: 'Đốt cháy Hydro',
      equation: '2H_2 + O_2 \\rightarrow 2H_2O',
      reactants: 'H2 + O2',
      products: 'H2O kết tủa nhẹ',
      condition: 'Đốt nóng 500°C',
      observation: 'Tỏa nhiệt mạnh',
      flaskColor: '#38bdf8',
      narration: '',
      durationInFrames: 150,
    };
    const chem = render(
      <LegoSceneProvider scene={chemScene}>
        <ChemicalReaction {...chemScene} />
      </LegoSceneProvider>
    );
    const liveFlask = chem.container.querySelector('[data-live-reaction="true"]');
    expect(liveFlask).not.toBeNull();
    expect(liveFlask?.textContent).toContain('°C');

    const optics = render(<DiagramGraphic type="optics" frame={30} fps={30} />);
    expect(optics.getByRole('img', { name: 'Thấu kính hội tụ' })).toBeTruthy();

    const wave = render(<DiagramGraphic type="wave" frame={30} fps={30} />);
    expect(wave.getByRole('img', { name: 'Giao thoa sóng' }).textContent).toContain('λ');
  });

  it('3. draws hand-sketched neon highlights and respects focusMode: off', () => {
    clock.frame = 45;
    const baseScene: SceneData = {
      id: 'm1',
      type: 'MATH_FORMULA',
      title: 'Công thức',
      latex: 'E = mc^2',
      steps: [],
      narration: '',
      durationInFrames: 150,
    };

    const active = render(
      <LegoSceneProvider scene={baseScene}>
        <HandDrawnHighlight kind="underline" startFrame={10} />
      </LegoSceneProvider>
    );
    expect(active.container.querySelector('[data-hand-highlight="underline"]')).not.toBeNull();

    const disabledScene = patchSceneDirector(baseScene, { focusMode: 'off' });
    const disabled = render(
      <LegoSceneProvider scene={disabledScene}>
        <HandDrawnHighlight kind="underline" startFrame={10} />
      </LegoSceneProvider>
    );
    expect(disabled.container.querySelector('[data-hand-highlight="underline"]')).toBeNull();
  });

  it('4. animates lip-synced STEM mascot poses and fires quiz hint + confetti on reveal', () => {
    const quizScene: STEMQuizProps = {
      id: 'q2',
      type: 'STEM_QUIZ',
      title: 'Thử thách Vật lý',
      question: 'Đơn vị của điện trở là gì?',
      options: ['Ohm (Ω)', 'Volt (V)'],
      correctIndex: 0,
      hint: 'Ký hiệu là chữ Hy Lạp Ω',
      explanation: 'Điện trở đo bằng Ohm.',
      narration: 'Đơn vị của điện trở là gì?',
      captionWords: [{ text: 'Đơn', start: 0.4, end: 0.9 }],
      durationInFrames: 150,
      motionVersion: 1,
    };

    // Frame 18 = 0.6s -> inside spoken word [0.4, 0.9] and before quiz reveal (~97)
    expect(computeLipSyncOpenness(quizScene, 18, 30, 150)).toBeGreaterThan(0.2);
    expect(computeLipSyncOpenness(quizScene, 3, 30, 150)).toBeLessThan(0.15);
    expect(resolveMascotMood(quizScene, 50, 150)).toBe('thinking');
    expect(resolveMascotMood(quizScene, 115, 150)).toBe('cheering');

    clock.frame = 60; // ~60% of countdown -> hint should appear, mascot thinking
    const quizBefore = render(
      <LegoSceneProvider scene={quizScene}>
        <STEMQuizCard {...quizScene} />
        <StemMascotCompanion scene={quizScene} overlay={null} durationInFrames={150} isFirst={false} isLast={false} />
      </LegoSceneProvider>
    );
    expect(screen.getByText('Ký hiệu là chữ Hy Lạp Ω')).toBeTruthy();
    expect(quizBefore.container.querySelector('[data-stem-mascot="thinking"]')).not.toBeNull();
    expect(quizBefore.container.querySelector('[data-quiz-confetti="true"]')).toBeNull();

    clock.frame = 110; // After revealFrame (~97) -> confetti bursts & mascot cheers
    quizBefore.rerender(
      <LegoSceneProvider scene={quizScene}>
        <STEMQuizCard {...quizScene} />
        <StemMascotCompanion scene={quizScene} overlay={null} durationInFrames={150} isFirst={false} isLast={false} />
      </LegoSceneProvider>
    );
    expect(quizBefore.container.querySelector('[data-stem-mascot="cheering"]')).not.toBeNull();
    expect(quizBefore.container.querySelector('[data-quiz-confetti="true"]')).not.toBeNull();
  });

  it('5. renders 2.5D parallax hook and word-by-word kinetic typography on TitleHeroReveal', () => {
    clock.frame = 24;
    const hero: TitleHeroProps = {
      id: 'hero-1',
      type: 'TITLE_HERO',
      title: 'Khám Phá Lực Đẩy Ác-si-mét',
      subtitle: 'Vì sao tàu thép khổng lồ nổi trên mặt biển?',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      badgeText: 'STEM Vật Lý',
      narration: '',
      durationInFrames: 150,
    };

    const view = render(
      <LegoSceneProvider scene={hero}>
        <TitleHeroReveal {...hero} />
      </LegoSceneProvider>
    );
    expect(view.container.querySelector('[data-parallax-hook="2.5d"]')).not.toBeNull();
    expect(view.container.querySelectorAll('[data-kinetic-word]').length).toBe(5);
    expect(view.container.querySelector('[data-lego-id="title"]')?.textContent).toContain(
      'Khám Phá Lực Đẩy Ác-si-mét'
    );
  });
});
