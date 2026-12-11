import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SceneListColumn } from './SceneListColumn';

const scenes = [
  { id: 'a', title: 'Mở đầu', type: 'TITLE_HERO', durationInFrames: 150 },
  { id: 'b', title: 'Công thức', type: 'MATH_FORMULA', durationInFrames: 180 },
] as any;

function props(extra: Partial<ComponentProps<typeof SceneListColumn>> = {}): ComponentProps<typeof SceneListColumn> {
  return {
    scenes, activeSceneId: 'a', onSelectScene: vi.fn(), onDeleteScene: vi.fn(), onMoveScene: vi.fn(),
    onReorderScenes: vi.fn(), onDuplicateScene: vi.fn(), onChangeDuration: vi.fn(), onUpdateSceneTitle: vi.fn(),
    onOpenTemplateCatalog: vi.fn(), ...extra,
  };
}
afterEach(cleanup);

const structureButtons = ['Di chuyển phân cảnh lên trước', 'Di chuyển phân cảnh xuống sau', 'Nhân bản phân cảnh này', 'Xóa phân cảnh này'];

it('hides add, reorder, duplicate and delete when the approved script fixes the scene list', () => {
  const input = props({ structureLocked: true });
  const { container } = render(<SceneListColumn {...input} />);
  for (const title of structureButtons) expect(screen.queryByTitle(title)).toBeNull();
  expect(screen.queryByRole('button', { name: /Thêm Cảnh/ })).toBeNull();
  expect(container.querySelector('[draggable="true"]')).toBeNull();
  expect(screen.getByTestId('scene-order-locked').textContent).toContain('Thứ tự theo kịch bản đã duyệt');

  // What a producer may still change: the scene's length, and which scene is open.
  fireEvent.change(screen.getAllByTitle('Thời lượng phân cảnh')[0], { target: { value: '8' } });
  expect(input.onChangeDuration).toHaveBeenCalledWith('a', 8);
  fireEvent.click(screen.getByText('Công thức'));
  expect(input.onSelectScene).toHaveBeenCalledWith('b');
});

it('keeps the structure tools where the scene list may change', () => {
  const input = props();
  render(<SceneListColumn {...input} />);
  fireEvent.click(screen.getAllByTitle('Nhân bản phân cảnh này')[0]);
  expect(input.onDuplicateScene).toHaveBeenCalledWith(scenes[0]);
  fireEvent.click(screen.getByRole('button', { name: /Thêm Cảnh/ }));
  expect(input.onOpenTemplateCatalog).toHaveBeenCalled();
  expect(screen.queryByTestId('scene-order-locked')).toBeNull();
});
