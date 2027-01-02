import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SceneCaptionStyle, SceneData } from '../../types/stem';
import { createScene } from '../../lib/createScene';
import { DEFAULT_SAMPLE_SCRIPT } from '../../lib/sampleData';
import { LegoSceneProvider } from '../lego/LegoBlock';
import { FlatStage } from '../flat/FlatStage';
import { FitFormula } from './FitFormula';
import { renderSceneComponent } from './FullSTEMVideo';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 60,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

/** jsdom has no layout, so the two widths the component reads are given here. */
const measure = (available: number, needed: number) => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(available);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(needed);
};
const scaleOf = (root: HTMLElement) =>
  parseFloat((root.querySelector('[data-fit-formula]') as HTMLElement).style.fontSize || '1');

afterEach(() => vi.restoreAllMocks());

describe('formulas always show in full', () => {
  it('shrinks a formula that is wider than its card', () => {
    measure(500, 1000);
    const { container } = render(<FitFormula latex="Fe + 2HCl \rightarrow FeCl_2 + H_2\uparrow" />);
    expect(scaleOf(container)).toBeGreaterThan(0.4);
    expect(scaleOf(container)).toBeLessThanOrEqual(0.5);
  });

  it('keeps the chosen size when the formula already fits', () => {
    measure(500, 500);
    const { container } = render(<FitFormula latex="I = \frac{U}{R}" />);
    expect(scaleOf(container)).toBe(1);
  });

  it.each(['CHEMICAL_REACTION', 'GEOMETRY_SPACE', 'MATH_FORMULA'] as const)('leaves no scrolling formula box in %s', (type) => {
    const scene = createScene(DEFAULT_SAMPLE_SCRIPT, type);
    const { container } = render(<>{renderSceneComponent(scene)}</>);
    expect(container.querySelector('.katex')).not.toBeNull();
    expect(container.querySelector('.overflow-x-auto')).toBeNull();
  });
});

describe('scenes leave room for the captions', () => {
  const stage = (captionStyle?: SceneCaptionStyle, reserveCaptionSpace?: boolean) => {
    const scene = {
      ...createScene(DEFAULT_SAMPLE_SCRIPT, 'COMPARISON_SPLIT'),
      componentLayouts: { __scene__: { captionStyle } },
    } as SceneData;
    const { container } = render(
      <LegoSceneProvider scene={scene}>
        <FlatStage ambience="lab" className="p-12" reserveCaptionSpace={reserveCaptionSpace}>nội dung</FlatStage>
      </LegoSceneProvider>
    );
    return (container.querySelector('.flat-stage') as HTMLElement).style;
  };

  it.each([undefined, 'default', 'karaoke-pill', 'cinema-bar'] as const)('at the bottom for %s captions', (style) => {
    expect(parseInt(stage(style).paddingBottom, 10)).toBeGreaterThan(140);
    expect(stage(style).paddingTop).toBe('');
  });

  it('at the top for a top banner', () => {
    expect(parseInt(stage('top-banner').paddingTop, 10)).toBeGreaterThan(90);
    expect(stage('top-banner').paddingBottom).toBe('');
  });

  it('and none when captions are off or the scene is centred on the frame', () => {
    expect(stage('hidden').paddingBottom).toBe('');
    expect(stage('default', false).paddingBottom).toBe('');
  });
});
