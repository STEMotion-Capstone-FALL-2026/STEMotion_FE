import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { choose, chooseMenu } from '../../../test/select';
import { SceneListColumn } from './SceneListColumn';

const scenes = [
  { id: 'a', title: 'Mở đầu', type: 'TITLE_HERO', durationInFrames: 150 },
  { id: 'b', title: 'Công thức', type: 'MATH_FORMULA', durationInFrames: 180 },
] as any;

function props(extra: Partial<ComponentProps<typeof SceneListColumn>> = {}): ComponentProps<typeof SceneListColumn> {
  return {
    scenes, activeSceneId: 'a', onSelectScene: vi.fn(), onDeleteScene: vi.fn(),
    onReorderScenes: vi.fn(), onDuplicateScene: vi.fn(), onChangeDuration: vi.fn(),
    onOpenTemplateCatalog: vi.fn(), ...extra,
  };
}
afterEach(cleanup);


it('hides add, reorder, duplicate and delete when the approved script fixes the scene list', () => {
  const input = props({ structureLocked: true });
  const { container } = render(<SceneListColumn {...input} />);
  expect(screen.queryByRole('button', { name: /Thao tác với cảnh/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Thêm cảnh/ })).toBeNull();
  expect(container.querySelector('[draggable="true"]')).toBeNull();
  expect(screen.getByTestId('scene-order-locked').textContent).toContain('Thứ tự theo kịch bản đã duyệt');

  // What a producer may still change: the scene's length, and which scene is open.
  choose(screen.getByRole('combobox', { name: /Thời lượng cảnh Mở đầu/ }), '8');
  expect(input.onChangeDuration).toHaveBeenCalledWith('a', 8);
  fireEvent.click(screen.getByText('Công thức'));
  expect(input.onSelectScene).toHaveBeenCalledWith('b');
});

it('keeps the structure tools where the scene list may change', () => {
  const input = props();
  render(<SceneListColumn {...input} />);
  chooseMenu('Thao tác với cảnh 1', 'Nhân bản cảnh');
  expect(input.onDuplicateScene).toHaveBeenCalledWith(scenes[0]);
  fireEvent.click(screen.getByRole('button', { name: /Thêm cảnh/ }));
  expect(input.onOpenTemplateCatalog).toHaveBeenCalled();
  expect(screen.queryByTestId('scene-order-locked')).toBeNull();
});
