import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Backdrop } from './Backdrop';
import { VideoSeedContext, extractVisualTheme } from './variation';
import { accentAt, paletteFor } from './theme';
import { CaptionTrack } from '../captions/CaptionTrack';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 15,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 300, width: 1920, height: 1080 }),
}));

it('"Sổ tay STEM" is a light paper theme with ink text', () => {
  expect(extractVisualTheme('ws::notebook')).toBe('notebook');
  const p = paletteFor('space', 12, 'notebook');
  expect(p.light).toBe(true);
  expect(p.text).toBe('#1c1917');
  expect(accentAt(0, 'notebook')).toBe('#7048e8');
});

it('draws plain notebook paper: dot grid and four inked stickers, no specks or glows', () => {
  const { container } = render(<Backdrop ambience="lab" theme="notebook" />);
  expect(container.querySelector('pattern#notebook-dots')).not.toBeNull();
  const stickers = container.querySelectorAll('circle[stroke="#1c1917"]');
  expect(stickers.length).toBe(4);
  expect(container.querySelectorAll('svg').length).toBe(1);
});

it('marks the spoken word with a yellow marker on notebook paper', () => {
  const words = [{ text: 'Chu', start: 0, end: 0.4 }, { text: 'kì', start: 0.4, end: 0.8 }];
  render(
    <VideoSeedContext.Provider value="ws::notebook">
      <CaptionTrack words={words} />
    </VideoSeedContext.Provider>
  );
  expect(screen.getByText('kì').getAttribute('style')).toContain('background: rgb(255, 224, 102)');
  expect(screen.getByText('Chu').getAttribute('style') ?? '').not.toContain('background');
});
