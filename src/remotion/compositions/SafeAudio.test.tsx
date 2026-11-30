import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SafeAudio } from './FullSTEMVideo';

vi.mock('remotion', async load => ({
  ...(await load<typeof import('remotion')>()),
  Audio: (props: React.ComponentProps<'audio'>) => <audio {...props} />,
}));

it('plays a new narration source after an earlier source failed', () => {
  const player = render(<SafeAudio src="/first.mp3" />);
  fireEvent.error(player.container.querySelector('audio')!);
  expect(player.container.querySelector('audio')).toBeNull();
  player.rerender(<SafeAudio src="/second.mp3" />);
  expect(player.container.querySelector('audio')?.getAttribute('src')).toBe('/second.mp3');
});
