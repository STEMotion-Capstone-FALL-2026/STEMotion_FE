import type { ComponentProps } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProducerStudio, THEME_OPTIONS } from './ProducerStudio';
import { choose } from '../../../test/select';

import { reviewService } from '../../../services';

vi.mock('../../../hooks/useEditLease', () => ({ useEditLease: () => ({ canEdit: true }) }));
vi.mock('../../RemotionPlayerWrapper', () => ({
  RemotionPlayerWrapper: ({ script }: { script: { visualTheme: string } }) =>
    <output aria-label="Player theme">{script.visualTheme}</output>,
}));
vi.mock('../../stem/StemReadOnlySummary', () => ({ StemReadOnlySummary: () => null }));
vi.mock('./SceneListColumn', () => ({ SceneListColumn: () => null }));
vi.mock('./SceneInspector', () => ({ SceneInspector: () => null }));

it('reflects a reloaded composition in both the selector and preview after a local choice', async () => {
  vi.spyOn(reviewService, 'getReviewHistory').mockResolvedValue([]);
  // The studio loads the QA report on mount; unmocked, it hits the network and settles after the test ends.
  const qa = vi.spyOn(reviewService, 'getQaReport').mockRejectedValue(new Error('no QA report yet'));
  const scene = { id: 's', type: 'TITLE_HERO' };
  const onUpdateTheme = vi.fn();
  const props = { script: { id: 'p', visualTheme: 'academic', scenes: [scene] },
    selectedScene: scene, onUpdateTheme } as unknown as ComponentProps<typeof ProducerStudio>;
  const view = render(<ProducerStudio {...props} />);
  const trigger = screen.getByRole('combobox', { name: /^Phong cách hình ảnh/ });
  choose(trigger, 'cyber');
  expect(onUpdateTheme).toHaveBeenCalledWith('cyber');
  view.rerender(<ProducerStudio {...props} script={{ ...props.script, visualTheme: 'sunset' }} />);
  expect(screen.getByRole('combobox', { name: /^Phong cách hình ảnh/ }).textContent).toContain(THEME_OPTIONS.find((theme) => theme.id === 'sunset')!.name);
  expect(screen.getByLabelText('Player theme').textContent).toBe('sunset');
  await waitFor(() => expect(qa).toHaveBeenCalled());
});
