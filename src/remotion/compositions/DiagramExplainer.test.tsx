import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DiagramExplainer } from './DiagramExplainer';
import type { DiagramExplainerProps } from '../../types/stem';

const clock = vi.hoisted(() => ({ frame: 0 }));
vi.mock('remotion', async load => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

it('animates the selected diagram and preserves previews of unversioned scenes', () => {
  const scene: DiagramExplainerProps = {
    type: 'DIAGRAM_EXPLAINER', id: 'diagram', title: 'Sơ đồ', diagramTitle: 'Mạch điện',
    svgType: 'circuit', durationInFrames: 180, narration: '', labels: [],
  };
  const player = render(<DiagramExplainer {...scene} motionVersion={1} />);
  const current = () => screen.getByRole('img', {name: 'Mạch điện kín'}).querySelector('[stroke-dashoffset]')!.getAttribute('stroke-dashoffset');
  const first = current();
  clock.frame = 30;
  player.rerender(<DiagramExplainer {...scene} motionVersion={1} />);
  expect(current()).not.toBe(first);
  player.rerender(<DiagramExplainer {...scene} />);
  expect(screen.getByRole('img', {name: 'Con lắc'})).toBeDefined();
});
