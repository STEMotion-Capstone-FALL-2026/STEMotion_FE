import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ProcessTimelineProps, STEMQuizProps } from '../../../types/stem';
import { SceneInspector } from './SceneInspector';

const base = { id: 'scene', title: 'Lesson', narration: '', durationInFrames: 150 };

it.each([2, 5])('exposes exactly %i quiz options and edits the last one', count => {
  const options = Array.from({length: count}, (_, i) => String(i + 1));
  const scene: STEMQuizProps = { ...base, type: 'STEM_QUIZ', options, correctIndex: 0,
    question: 'Which one?', hint: '', explanation: '' };
  const update = vi.fn();
  render(<SceneInspector selectedScene={scene} updateSceneProperty={update} />);
  const inputs = screen.getAllByPlaceholderText(/Nội dung phương án/);
  expect(inputs).toHaveLength(count);
  fireEvent.change(inputs[count - 1], {target: {value: 'Last'}});
  const latest = { ...scene, options: ['First', ...options.slice(1)] };
  expect(update.mock.calls[0][0](latest).options).toEqual(['First', ...options.slice(1, -1), 'Last']);
  fireEvent.click(screen.getAllByTitle('Bấm để chọn làm đáp án đúng')[count - 2]);
  expect(update.mock.calls[1][0](latest).correctIndex).toBe(count - 1);
});

it('preserves the original timeline stage and merges its edit with the latest description', () => {
  const scene: ProcessTimelineProps = { ...base, type: 'PROCESS_TIMELINE', processTitle: 'Cycle',
    stages: [{stageNumber: 1, title: 'Original', description: 'Before'}] };
  const update = vi.fn();
  render(<SceneInspector selectedScene={scene} updateSceneProperty={update} />);
  fireEvent.change(screen.getByDisplayValue('Original'), {target: {value: 'Edited'}});
  expect(scene.stages[0].title).toBe('Original');
  const latest = { ...scene, stages: [{ ...scene.stages[0], description: 'Updated elsewhere' }] };
  expect(update.mock.calls[0][0](latest).stages[0]).toEqual({ ...latest.stages[0], title: 'Edited' });
});
