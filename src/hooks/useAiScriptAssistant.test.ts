import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useAiScriptAssistant } from './useAiScriptAssistant';
import { scriptService } from '../services';
import { sceneSaveQueue } from '../services/sceneSaveQueue';
import type { STEMScript } from '../types/stem';

afterEach(() => { vi.restoreAllMocks(); sceneSaveQueue.clearSession(); });

async function preview() {
  const script = {id: 'tower', draftRevision: 3, title: 'Hai tháp', scenes: [
    {id: 'old', type: 'COMPARISON_SPLIT', title: 'Hai tháp', narration: 'Cùng số khối', durationInFrames: 2250, conclusion: 'Cùng 12 khối'},
  ]} as STEMScript;
  sceneSaveQueue.setDraftRevision(script.id, 3);
  const run = vi.spyOn(scriptService, 'runAiAction').mockResolvedValue({
    requestId: 'proposal', action: 'resegment', model: 'test', elapsedMs: 100, result: {scenes: [
      {title: '[1] So sánh', narration: 'Tháp A cao hơn.', suggestedDurationSec: 35},
      {title: 'Dự đoán', narration: 'Tháp nào lật trước?', suggestedDurationSec: 40},
    ]},
  });
  const save = vi.spyOn(sceneSaveQueue, 'saveNow').mockImplementation(async (_, scenes) => ({...script, scenes, draftRevision: 4}));
  const decide = vi.spyOn(scriptService, 'decideAiRequest').mockResolvedValue(undefined);
  const onSaved = vi.fn();
  const { result } = renderHook(() => useAiScriptAssistant({script, onSaved, activeProjectIdRef: {current: script.id}, showToast: vi.fn()}));
  await act(() => result.current.handleTriggerAiAction('resegment'));
  expect(run.mock.calls[0][1]).toContain('75 giây');
  expect(save).not.toHaveBeenCalled();
  return {save, decide, result, onSaved};
}

it('applies the previewed scenes to the draft before accepting, retaining linked template data', async () => {
  const {save, decide, result, onSaved} = await preview();
  await act(() => result.current.handleAiDecision('ACCEPTED'));
  expect(save).toHaveBeenCalledWith('tower', [
    expect.objectContaining({id: 'old', title: 'So sánh', durationInFrames: 1050, conclusion: 'Cùng 12 khối'}),
    expect.objectContaining({title: 'Dự đoán', type: 'ILLUSTRATED_EXPLAINER', durationInFrames: 1200}),
  ], 3);
  expect(onSaved).toHaveBeenCalledOnce();
  expect(decide).toHaveBeenCalledWith('proposal', 'ACCEPTED');
});

it('includes slide formulas and title alongside narration for scientific term checks', async () => {
  vi.spyOn(scriptService, 'getStemTarget').mockRejectedValue(Object.assign(new Error('no STEM module'), { status: 404 }));
  const script = {
    id: 'ohm',
    title: 'Định luật Ôm',
    subject: 'Physics',
    gradeLevel: 'Lớp 9',
    scenes: [
      { id: 's1', type: 'MATH_FORMULA', title: 'Công thức Ôm', narration: 'Tính cường độ dòng điện.', latex: 'I = \\frac{U}{R}', steps: [], durationInFrames: 150 },
    ],
  } as unknown as STEMScript;
  const run = vi.spyOn(scriptService, 'runAiAction').mockResolvedValue({
    requestId: 'terms-1', action: 'terms', model: 'test', elapsedMs: 80, result: { issues: [] },
  });
  const { result } = renderHook(() =>
    useAiScriptAssistant({ script, onSaved: vi.fn(), activeProjectIdRef: { current: script.id }, showToast: vi.fn() })
  );
  await act(() => result.current.handleTriggerAiAction('terms'));
  expect(run).toHaveBeenCalledWith('terms', expect.stringContaining('I = \\frac{U}{R}'), 'Physics', 'Lớp 9');
});

it('keeps a stale proposal from overwriting the current draft', async () => {
  const {save, decide, result} = await preview();
  sceneSaveQueue.setDraftRevision('tower', 4);
  await act(() => result.current.handleAiDecision('ACCEPTED'));
  expect(save).not.toHaveBeenCalled();
  expect(decide).not.toHaveBeenCalled();
});

it('retries a failed decision without writing the draft twice', async () => {
  const {save, decide, result} = await preview();
  decide.mockRejectedValueOnce(new Error('offline'));
  await act(() => result.current.handleAiDecision('ACCEPTED'));
  await act(() => result.current.handleAiDecision('ACCEPTED'));
  expect(save).toHaveBeenCalledOnce();
  expect(decide).toHaveBeenCalledTimes(2);
});
