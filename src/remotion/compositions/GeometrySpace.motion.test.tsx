import React from 'react';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { GeometrySpaceProps } from '../../types/stem';
import { GeometrySpace } from './GeometrySpace';

const clock = vi.hoisted(() => ({ frame: 0 }));
vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 301, width: 1920, height: 1080 }),
}));

it('builds the areas in order, supports seeking, and preserves saved scenes', () => {
  const scene: GeometrySpaceProps = { id: 'triangle', type: 'GEOMETRY_SPACE', title: 'Triangle',
    narration: '', durationInFrames: 301, theoremName: 'Pythagoras', formulaLatex: 'a^2+b^2=c^2',
    shapeType: 'pythagoras_triangle', dimensions: { a: 3, b: 4, c: 5 }, explanation: '' };
  const player = render(<GeometrySpace {...scene} motionVersion={1} />);
  const areas = () => Array.from(player.container.querySelectorAll('[data-lego-id="shape-stage"] svg g'))
    .map(group => Number(group.getAttribute('opacity')));
  const seek = (frame: number) => {
    clock.frame = frame;
    player.rerender(<GeometrySpace {...scene} motionVersion={1} />);
    return areas();
  };
  expect(seek(0)).toEqual([0, 0, 0]);
  const middle = seek(120);
  expect(middle[0]).toBe(1);
  expect(middle[1]).toBeGreaterThan(0);
  expect(middle[1]).toBeLessThan(1);
  expect(middle[2]).toBe(0);
  expect(seek(300)).toEqual([1, 1, 1]);
  expect(seek(120)).toEqual(middle);
  clock.frame = 0;
  player.rerender(<GeometrySpace {...scene} />);
  expect(areas()).toEqual([1, 1, 1]);
});
