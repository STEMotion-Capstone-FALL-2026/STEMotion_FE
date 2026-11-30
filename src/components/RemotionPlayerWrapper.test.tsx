import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { STEMScript } from '../types/stem';
import { RemotionPlayerWrapper } from './RemotionPlayerWrapper';

const playback = vi.hoisted(() => ({
  getCurrentFrame: vi.fn(() => 24),
  seekTo: vi.fn(), pause: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));

vi.mock('@remotion/player', () => ({
  Player: React.forwardRef(({ inputProps, fps }: any, ref) => {
    React.useImperativeHandle(ref, () => playback);
    return <output data-scene={inputProps.scene?.id} data-fps={fps} data-testid="seed">{(inputProps.script ?? inputProps).workspaceId}</output>;
  }),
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

it('starts a read-only preview at the scene boundary and uses the script frame rate', () => {
  const script = { id: 'p', fps: 24, scenes: [
    { id: 'a', type: 'TITLE_HERO', durationInFrames: 96 },
    { id: 'b', type: 'TITLE_HERO', durationInFrames: 120 },
  ] } as STEMScript;
  render(<RemotionPlayerWrapper script={script} activeSceneId="b" />);
  expect(playback.seekTo).toHaveBeenLastCalledWith(96);
  expect(screen.getByTestId('seed').dataset.fps).toBe('24');
  fireEvent.click(screen.getByRole('button', { name: /Từng Scene/ }));
  expect(playback.seekTo).toHaveBeenLastCalledWith(0);
});

it('handles a project whose last scene disappears during single preview', () => {
  const script = { id: 'p', scenes: [{ id: 'a', type: 'TITLE_HERO', durationInFrames: 60 }] } as STEMScript;
  const player = render(<RemotionPlayerWrapper script={script} />);
  fireEvent.click(screen.getByRole('button', { name: /Từng Scene/ }));
  player.rerender(<RemotionPlayerWrapper script={{ ...script, scenes: [] }} />);
  expect(screen.getByText('Chưa có phân cảnh để xem trước.')).toBeDefined();
});

it('keeps reviewer timestamps on the full timeline when navigating individual scenes', () => {
  const script = { id: 'p', fps: 24, scenes: [
    { id: 'a', type: 'TITLE_HERO', durationInFrames: 96 },
    { id: 'b', type: 'DATA_CHART', durationInFrames: 120 },
  ] } as STEMScript;
  const report = vi.fn();
  const handled = vi.fn();
  const props = { script, onFrameUpdate: report, onSeekHandled: handled };
  const player = render(<RemotionPlayerWrapper {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /Từng Scene/ }));
  fireEvent.click(screen.getByRole('button', { name: /2.*DATA CHART/ }));
  expect(screen.getByTestId('seed').dataset.scene).toBe('b');
  const events = playback.addEventListener.mock.calls.filter(([event]) => event === 'frameupdate');
  act(() => events[events.length - 1][1]());
  expect(report).toHaveBeenLastCalledWith(120, 5);

  player.rerender(<RemotionPlayerWrapper {...props} seekTimestampSec={5} />);
  expect(playback.seekTo).toHaveBeenLastCalledWith(24);
  player.rerender(<RemotionPlayerWrapper {...props} seekTimestampSec={1} />);
  expect(screen.getByTestId('seed').dataset.scene).toBeUndefined();
  expect(playback.seekTo).toHaveBeenLastCalledWith(24);
  expect(handled).toHaveBeenCalledTimes(2);
});

it('only exposes canvas editing handles while the selected scene is on screen', () => {
  const script = { id: 'p', scenes: [
    { id: 'a', type: 'TITLE_HERO', title: 'First', durationInFrames: 90 },
    { id: 'b', type: 'TITLE_HERO', title: 'Second', durationInFrames: 90 },
  ] } as STEMScript;
  render(<RemotionPlayerWrapper script={script} activeSceneId="a" updateSceneProperty={vi.fn()} />);
  expect(screen.getByText(/Lego Mode \(/)).toBeDefined();
  const timeline = screen.getByRole('slider');
  fireEvent.change(timeline, { target: { value: '90' } });
  expect(screen.queryByText(/Lego Mode \(/)).toBeNull();
  fireEvent.change(timeline, { target: { value: '89' } });
  expect(screen.getByText(/Lego Mode \(/)).toBeDefined();
});
