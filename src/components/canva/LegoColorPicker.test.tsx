import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LegoColorPicker } from './LegoColorPicker';
import { patchPieceLayoutInScene } from './legoPatchHelpers';
import { LegoBlock, LegoSceneProvider } from '../../remotion/lego/LegoBlock';
import { LabelTag } from '../../remotion/flat/StemIcon';
import { renderSceneComponent } from '../../remotion/compositions/FullSTEMVideo';
import { createScene } from '../../lib/createScene';
import { getSceneLegoPieces, type LegoPieceDescriptor } from '../../remotion/lego/catalog';
import type { STEMScript, SceneData, SceneType } from '../../types/stem';

const stubScript: STEMScript = {
  id: 'stub-1',
  workspaceId: 'ws-1',
  title: 'Test STEM',
  subject: 'Math',
  gradeLevel: 'Lớp 8',
  scriptStatus: 'APPROVED',
  videoStatus: 'NOT_RENDERED',
  scenes: [],
};

const makeScene = (type: SceneType): SceneData => createScene(stubScript, type);

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 90,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

const ALL_13_SCENE_TYPES: SceneType[] = [
  'TITLE_HERO',
  'MATH_FORMULA',
  'GEOMETRY_SPACE',
  'CHEMICAL_REACTION',
  'ALGORITHM_WALKTHROUGH',
  'DATA_CHART',
  'DIAGRAM_EXPLAINER',
  'COMPARISON_SPLIT',
  'PROCESS_TIMELINE',
  'ILLUSTRATED_EXPLAINER',
  'COMPOSED',
  'STEM_QUIZ',
  'OUTRO',
];

describe('LegoColorPicker (16.7M text colors + 16.7M frame colors across all 13 templates)', () => {
  it('supports swatch selection, custom hex input, and reset for BOTH textColor and frameColor in inline mode', () => {
    const onChange = vi.fn();
    const { rerender } = render(<LegoColorPicker variant="inline" onChange={onChange} />);

    const trigger = screen.getByRole('button', { name: 'Mở bảng màu chữ và khung' });
    expect(trigger.textContent).toContain('Mặc định');
    fireEvent.click(trigger);

    // Tab 1: Text color swatch + custom HEX
    fireEvent.click(screen.getByRole('button', { name: 'Chọn màu chữ Vàng rực' }));
    expect(onChange).toHaveBeenCalledWith({ textColor: '#FDE047' });

    const textHex = screen.getByLabelText('Mã màu HEX của chữ');
    fireEvent.change(textHex, { target: { value: '12ab34' } });
    expect(onChange).toHaveBeenCalledWith({ textColor: '#12AB34' });

    // Tab 2: Frame color swatch + custom HEX (16.7M picker)
    fireEvent.click(screen.getByRole('tab', { name: 'Màu khung' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chọn màu khung Tím đậm' }));
    expect(onChange).toHaveBeenCalledWith({ frameColor: '#7C3AED', theme: undefined });

    const frameHex = screen.getByLabelText('Mã màu HEX của khung');
    fireEvent.change(frameHex, { target: { value: '9333ea' } });
    expect(onChange).toHaveBeenCalledWith({ frameColor: '#9333EA', theme: undefined });

    // Rerender with both custom colors and reset all
    rerender(
      <LegoColorPicker
        variant="inline"
        textColor="#12AB34"
        frameColor="#9333EA"
        onChange={onChange}
      />
    );
    expect(trigger.textContent).toContain('#12AB34');
    fireEvent.click(screen.getByRole('button', { name: 'Đặt lại màu mặc định' }));
    expect(onChange).toHaveBeenCalledWith({ textColor: undefined, frameColor: undefined, theme: undefined });
  });

  it('opens a dark panel above the toolbar and closes on Escape in popover-up mode', () => {
    const onChange = vi.fn();
    render(<LegoColorPicker variant="popover-up" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mở bảng màu chữ và khung' }));
    const dialog = screen.getByRole('dialog', { name: 'Bảng chọn màu' }) as HTMLElement;
    expect(dialog.className).toContain('bg-slate-900');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Bảng chọn màu' })).toBeNull();
  });

  it('persists and clears BOTH textColor and frameColor across COMPOSED blocks and extraBlocks', () => {
    const composedScene = makeScene('COMPOSED');
    const composedPieces = getSceneLegoPieces(composedScene);
    const firstComposed = composedPieces[0];

    const colored = patchPieceLayoutInScene(composedScene, firstComposed, {
      textColor: '#FF5733',
      frameColor: '#7C3AED',
    });
    expect(colored.componentLayouts?.[firstComposed.id]?.textColor).toBe('#FF5733');
    expect(colored.componentLayouts?.[firstComposed.id]?.frameColor).toBe('#7C3AED');

    const cleared = patchPieceLayoutInScene(colored, firstComposed, {
      textColor: undefined,
      frameColor: undefined,
    });
    expect(cleared.componentLayouts?.[firstComposed.id]?.textColor).toBeUndefined();
    expect(cleared.componentLayouts?.[firstComposed.id]?.frameColor).toBeUndefined();

    const templateScene: SceneData = {
      ...makeScene('TITLE_HERO'),
      extraBlocks: [{ id: 'ex-1', kind: 'text', text: 'Ghi chú' }],
    };
    const extraPiece: LegoPieceDescriptor = {
      id: 'ex-1',
      label: 'Ghi chú',
      kind: 'extra',
      defaultRect: { x: 0, y: 0, w: 300, h: 80 },
      isExtraBlock: true,
      blockIndex: 0,
    };
    const extraColored = patchPieceLayoutInScene(templateScene, extraPiece, {
      textColor: '#38BDF8',
      frameColor: '#1E293B',
    });
    expect(extraColored.componentLayouts?.['ex-1']?.textColor).toBe('#38BDF8');
    expect(extraColored.componentLayouts?.['ex-1']?.frameColor).toBe('#1E293B');
  });

  it('computes frame CSS variables and auto-contrast text on LegoBlock', () => {
    const scene: SceneData = {
      ...makeScene('TITLE_HERO'),
      componentLayouts: {
        title: { textColor: '#FF5733', frameColor: '#7C3AED' },
        subtitle: { frameColor: '#FDE047' },
      },
    };
    const { container } = render(
      <LegoSceneProvider scene={scene}>
        <LegoBlock id="title" label="Tiêu đề" kind="title">
          <h1>Tiêu đề</h1>
        </LegoBlock>
        <LegoBlock id="subtitle" label="Phụ đề" kind="subtitle">
          <p>Phụ đề</p>
        </LegoBlock>
      </LegoSceneProvider>
    );

    const titleEl = container.querySelector<HTMLElement>('[data-lego-id="title"]')!;
    expect(titleEl.getAttribute('data-lego-text-color')).toBe('true');
    expect(titleEl.getAttribute('data-lego-frame-color')).toBe('true');
    expect(titleEl.style.getPropertyValue('--lego-text-color')).toBe('#FF5733');
    expect(titleEl.style.getPropertyValue('--lego-frame-color')).toBe('#7C3AED');
    expect(titleEl.style.getPropertyValue('--lego-frame-auto-text')).toBe('#FFFFFF');

    const subEl = container.querySelector<HTMLElement>('[data-lego-id="subtitle"]')!;
    expect(subEl.getAttribute('data-lego-frame-color')).toBe('true');
    expect(subEl.style.getPropertyValue('--lego-frame-color')).toBe('#FDE047');
    expect(subEl.style.getPropertyValue('--lego-frame-auto-text')).toBe('#0F172A');
  });

  it('applies BOTH custom textColor and custom frameColor to StemIcon LabelTag', () => {
    const scene: SceneData = {
      ...makeScene('ILLUSTRATED_EXPLAINER'),
      componentLayouts: {
        'icon-0': { textColor: '#34D399', frameColor: '#7C3AED' },
      },
    };
    render(
      <LegoSceneProvider scene={scene}>
        <LegoBlock id="icon-0" label="Khối Icon #1" kind="diagram">
          <LabelTag text="tam giác vuông" color="#f59e0b" />
        </LegoBlock>
      </LegoSceneProvider>
    );
    const labelEl = screen.getByText('tam giác vuông') as HTMLElement;
    expect(labelEl.style.color).toBe('rgb(52, 211, 153)');
    expect(labelEl.style.background).toBe('rgb(124, 58, 237)');
  });

  it('applies textColor and frameColor cleanly to LegoBlocks across ALL 13 STEM templates', () => {
    for (const sceneType of ALL_13_SCENE_TYPES) {
      const base = makeScene(sceneType);
      const pieces = getSceneLegoPieces(base);
      expect(pieces.length, `${sceneType} should expose Lego pieces`).toBeGreaterThan(0);

      const layouts: Record<string, { textColor: string; frameColor: string }> = {};
      for (const p of pieces) {
        layouts[p.id] = { textColor: '#34D399', frameColor: '#7C3AED' };
      }
      const themedScene: SceneData = { ...base, componentLayouts: layouts };

      const { container, unmount } = render(
        <LegoSceneProvider scene={themedScene}>
          {renderSceneComponent(themedScene)}
        </LegoSceneProvider>
      );

      const textColored = container.querySelectorAll('[data-lego-text-color="true"]');
      const frameColored = container.querySelectorAll('[data-lego-frame-color="true"]');
      expect(textColored.length, `${sceneType} must render text-colored LegoBlocks`).toBeGreaterThan(0);
      expect(frameColored.length, `${sceneType} must render frame-colored LegoBlocks`).toBeGreaterThan(0);
      unmount();
    }
  });
});

describe('the palette of the bar over the picture', () => {
  it('is laid over the page, where the player cannot cut it off, and stays open while it is used', () => {
    const onChange = vi.fn();
    const { container } = render(<LegoColorPicker variant="popover-up" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mở bảng màu chữ và khung' }));
    const dialog = screen.getByRole('dialog', { name: 'Bảng chọn màu' });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.style.position).toBe('fixed');

    const white = screen.getByRole('button', { name: 'Chọn màu chữ Trắng tinh' });
    fireEvent.mouseDown(white);
    fireEvent.click(white);
    expect(onChange).toHaveBeenCalledWith({ textColor: '#FFFFFF' });
    expect(screen.getByRole('dialog', { name: 'Bảng chọn màu' })).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog', { name: 'Bảng chọn màu' })).toBeNull();
  });
});
