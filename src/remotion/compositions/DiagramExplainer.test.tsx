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

it('preserves single-source single-bulb legacy circuit when circuits[] is omitted', () => {
  const legacyScene: DiagramExplainerProps = {
    type: 'DIAGRAM_EXPLAINER',
    id: 'legacy-circuit',
    title: 'Mạch điện cơ bản',
    diagramTitle: 'Mạch điện 1 bóng',
    svgType: 'circuit',
    durationInFrames: 180,
    narration: '',
    labels: [],
  };
  render(<DiagramExplainer {...legacyScene} motionVersion={1} />);
  const svg = screen.getByRole('img', { name: 'Mạch điện kín' });
  expect(svg.getAttribute('data-multi-circuit')).toBeNull();
  expect(svg.querySelectorAll('circle').length).toBe(1);
});

it('renders two independent side-by-side circuits (A: 1 branch 2 bulbs; B: 2 parallel branches 2+1 bulbs) in isolated regions', () => {
  const multiScene: DiagramExplainerProps = {
    type: 'DIAGRAM_EXPLAINER',
    id: 'compare-circuits',
    title: 'So sánh mạch nối tiếp và song song',
    diagramTitle: 'Hai sơ đồ độc lập',
    svgType: 'circuit',
    durationInFrames: 180,
    narration: '',
    labels: [],
    circuits: [
      { id: 'circuit-a', label: 'Sơ đồ A', branches: [{ id: 'a-1', bulbs: 2 }] },
      {
        id: 'circuit-b',
        label: 'Sơ đồ B',
        branches: [
          { id: 'b-1', bulbs: 2 },
          { id: 'b-2', bulbs: 1 },
        ],
      },
    ],
  };

  render(<DiagramExplainer {...multiScene} motionVersion={1} />);
  const svg = screen.getByRole('img', { name: 'Mạch điện kín' });
  expect(svg.getAttribute('data-multi-circuit')).toBe('true');

  const groupA = svg.querySelector('[data-circuit-id="circuit-a"]')!;
  const groupB = svg.querySelector('[data-circuit-id="circuit-b"]')!;
  expect(groupA).toBeTruthy();
  expect(groupB).toBeTruthy();

  // Each circuit has its own independent power source and label inside its own region
  expect(groupA.querySelector('[data-circuit-source="circuit-a"]')).toBeTruthy();
  expect(groupB.querySelector('[data-circuit-source="circuit-b"]')).toBeTruthy();
  expect(groupA.querySelector('[data-circuit-heading="circuit-a"]')?.textContent).toBe('Sơ đồ A');
  expect(groupB.querySelector('[data-circuit-heading="circuit-b"]')?.textContent).toBe('Sơ đồ B');

  // Disjoint horizontal regions so wires & labels never overlap
  const ax = Number(groupA.getAttribute('data-region-x'));
  const aw = Number(groupA.getAttribute('data-region-width'));
  const bx = Number(groupB.getAttribute('data-region-x'));
  expect(ax + aw).toBeLessThan(bx);

  // Circuit A: 1 branch with 2 bulbs in series
  const branchesA = groupA.querySelectorAll('[data-branch-index]');
  expect(branchesA.length).toBe(1);
  expect(branchesA[0].querySelectorAll('[data-bulb-index]').length).toBe(2);

  // Circuit B: 2 parallel branches — top branch 2 bulbs, bottom branch 1 bulb
  const branchesB = groupB.querySelectorAll('[data-branch-index]');
  expect(branchesB.length).toBe(2);
  expect(branchesB[0].querySelectorAll('[data-bulb-index]').length).toBe(2);
  expect(branchesB[1].querySelectorAll('[data-bulb-index]').length).toBe(1);
});
