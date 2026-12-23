import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { STEMScript } from '../types/stem';
import { RemotionPlayerWrapper } from './RemotionPlayerWrapper';

const playback = vi.hoisted(() => ({
  getCurrentFrame: vi.fn(() => 24),
  isPlaying: vi.fn(() => false),
  play: vi.fn(),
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
  fireEvent.click(screen.getByRole('button', { name: /Từng cảnh/ }));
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
  fireEvent.click(screen.getByRole('button', { name: /Từng cảnh/ }));
  expect(playback.seekTo).toHaveBeenLastCalledWith(0);
});

it('handles a project whose last scene disappears during single preview', () => {
  const script = { id: 'p', scenes: [{ id: 'a', type: 'TITLE_HERO', durationInFrames: 60 }] } as STEMScript;
  const player = render(<RemotionPlayerWrapper script={script} />);
  fireEvent.click(screen.getByRole('button', { name: /Từng cảnh/ }));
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
  fireEvent.click(screen.getByRole('button', { name: /Từng cảnh/ }));
  fireEvent.click(screen.getByRole('button', { name: /2.*Biểu đồ Số liệu/ }));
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
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();
  const timeline = screen.getByRole('slider');
  fireEvent.change(timeline, { target: { value: '90' } });
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();
  fireEvent.change(timeline, { target: { value: '89' } });
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();
});

it('syncs the active scene and shows Lego Mode when pausing in a later scene during full playback', () => {
  const script = {
    id: 'p',
    fps: 30,
    scenes: [
      { id: 'scene-1', type: 'TITLE_HERO', title: 'Cảnh 1', durationInFrames: 540 }, // 0s..18s
      { id: 'scene-2', type: 'TITLE_HERO', title: 'Cảnh 2', durationInFrames: 510 }, // 18s..35s
    ],
  } as STEMScript;

  const ControlledWrapper = () => {
    const [activeSceneId, setActiveSceneId] = React.useState('scene-1');
    return (
      <>
        <span data-testid="active-scene">{activeSceneId}</span>
        <RemotionPlayerWrapper
          script={script}
          activeSceneId={activeSceneId}
          onSceneChange={setActiveSceneId}
          updateSceneProperty={vi.fn()}
        />
      </>
    );
  };

  let playing = false;
  let frame = 0;
  playback.isPlaying.mockImplementation(() => playing);
  playback.getCurrentFrame.mockImplementation(() => frame);
  playback.play.mockImplementation(() => {
    playing = true;
  });
  playback.pause.mockImplementation(() => {
    playing = false;
  });
  playback.seekTo.mockImplementation((nextFrame: number) => {
    frame = nextFrame;
  });

  render(<ControlledWrapper />);
  expect(screen.getByTestId('active-scene').textContent).toBe('scene-1');

  // Play from scene 1 and advance into scene 2 (25s = frame 750)
  fireEvent.click(screen.getByRole('button', { name: 'Phát video' }));
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();
  playback.seekTo.mockClear();
  playback.pause.mockClear();

  frame = 750;
  const frameListeners = playback.addEventListener.mock.calls.filter(([event]) => event === 'frameupdate');
  act(() => frameListeners[frameListeners.length - 1][1]());

  // While still playing in scene 2, active scene already advances live without pausing or seeking
  expect(screen.getByTestId('active-scene').textContent).toBe('scene-2');
  expect(playback.pause).not.toHaveBeenCalled();
  expect(playback.seekTo).not.toHaveBeenCalled();
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();

  // Pause at 25s (inside scene 2) -> stays on scene-2 at frame 750, Lego Mode appears
  fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }));

  expect(screen.getByTestId('active-scene').textContent).toBe('scene-2');
  expect(playback.seekTo).not.toHaveBeenCalled();
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();
});

it('syncs the active scene and keeps Lego Mode when scrubbing into another scene with onSceneChange', () => {
  const script = {
    id: 'p',
    fps: 30,
    scenes: [
      { id: 'scene-1', type: 'TITLE_HERO', title: 'Cảnh 1', durationInFrames: 90 },
      { id: 'scene-2', type: 'TITLE_HERO', title: 'Cảnh 2', durationInFrames: 90 },
    ],
  } as STEMScript;

  const ControlledWrapper = () => {
    const [activeSceneId, setActiveSceneId] = React.useState('scene-1');
    return (
      <>
        <span data-testid="active-scene-scrub">{activeSceneId}</span>
        <RemotionPlayerWrapper
          script={script}
          activeSceneId={activeSceneId}
          onSceneChange={setActiveSceneId}
          updateSceneProperty={vi.fn()}
        />
      </>
    );
  };

  render(<ControlledWrapper />);
  playback.seekTo.mockClear();

  const timeline = screen.getByRole('slider');
  fireEvent.change(timeline, { target: { value: '120' } });

  expect(screen.getByTestId('active-scene-scrub').textContent).toBe('scene-2');
  expect(playback.seekTo).toHaveBeenLastCalledWith(120);
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();
});

it('keeps a fixed-height empty Lego toolbar slot while playing or dragging the timeline to prevent layout shift', () => {
  const script = {
    id: 'p',
    fps: 30,
    scenes: [
      { id: 'scene-1', type: 'TITLE_HERO', title: 'Cảnh 1', durationInFrames: 90 },
      { id: 'scene-2', type: 'TITLE_HERO', title: 'Cảnh 2', durationInFrames: 90 },
    ],
  } as STEMScript;

  const ControlledWrapper = () => {
    const [activeSceneId, setActiveSceneId] = React.useState('scene-1');
    return (
      <RemotionPlayerWrapper
        script={script}
        activeSceneId={activeSceneId}
        onSceneChange={setActiveSceneId}
        updateSceneProperty={vi.fn()}
      />
    );
  };

  let playing = false;
  playback.isPlaying.mockImplementation(() => playing);
  playback.play.mockImplementation(() => {
    playing = true;
  });
  playback.pause.mockImplementation(() => {
    playing = false;
  });

  render(<ControlledWrapper />);

  const slot = screen.getByTestId('lego-toolbar-slot');
  expect(slot.className).toContain('h-10');
  expect(slot.className).not.toContain('empty:hidden');
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();

  // Playing hides Lego Mode controls while preserving the fixed-height empty slot
  fireEvent.click(screen.getByRole('button', { name: 'Phát video' }));
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();
  expect(screen.getByTestId('lego-toolbar-slot').childElementCount).toBe(0);

  // Pausing restores Lego Mode inside the same fixed-height slot
  fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }));
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();

  // Dragging timeline hides Lego Mode smoothly during scrub, then restores on pointerup
  const timeline = screen.getByRole('slider');
  fireEvent.pointerDown(timeline);
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();
  expect(screen.getByTestId('lego-toolbar-slot').childElementCount).toBe(0);

  fireEvent.change(timeline, { target: { value: '120' } });
  expect(screen.queryByText(/Sửa trực tiếp trên hình \(/)).toBeNull();

  fireEvent.pointerUp(window);
  expect(screen.getByText(/Sửa trực tiếp trên hình \(/)).toBeDefined();
});
