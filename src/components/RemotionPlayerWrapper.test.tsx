import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { STEMScript } from '../types/stem';
import { RemotionPlayerWrapper } from './RemotionPlayerWrapper';

vi.mock('@remotion/player', () => ({
  Player: React.forwardRef(({ inputProps }: any, _ref) =>
    <output data-testid="seed">{(inputProps.script ?? inputProps).workspaceId}</output>),
}));

it('previews the saved theme in the full clip and single scene without changing the workspace', () => {
  const script = { id: 'p', workspaceId: 'w', visualTheme: 'academic',
    scenes: [{ id: 's', type: 'TITLE_HERO', durationInFrames: 90 }] } as STEMScript;
  const player = render(<RemotionPlayerWrapper script={script} />);
  expect(screen.getByTestId('seed').textContent).toBe('w::academic');
  fireEvent.click(screen.getByRole('button', { name: /Từng Scene/ }));
  expect(screen.getByTestId('seed').textContent).toBe('w::academic');
  player.rerender(<RemotionPlayerWrapper script={{ ...script, visualTheme: 'default' }} />);
  expect(screen.getByTestId('seed').textContent).toBe('w');
  expect(script.workspaceId).toBe('w');
});
