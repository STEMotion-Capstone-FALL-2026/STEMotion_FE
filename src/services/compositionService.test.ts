import { describe, expect, it, vi } from 'vitest';
import { createCompositionSaver, type Composition } from './compositionService';

const scenes = (label: string) => [{ id: 's1', title: label }] as any;
const saved = (revision: number): Composition =>
  ({ projectId: 'p', scriptVersionNo: 1, revision, editable: true, scenes: [] }) as Composition;

describe('createCompositionSaver', () => {
  it('does not replay a failed edit after a newer queued edit succeeds', async () => {
    let rejectFirst!: (error: Error) => void;
    const save = vi.fn()
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectFirst = reject; }))
      .mockResolvedValue(saved(1));
    const saver = createCompositionSaver('p', 0, { onSaved: vi.fn(), onError: vi.fn() }, { save });
    saver.schedule(scenes('A'));
    const first = expect(saver.flush()).rejects.toThrow('offline');
    await Promise.resolve();
    saver.schedule(scenes('B'));
    const second = saver.flush();
    rejectFirst(new Error('offline'));
    await first;
    await second;
    await saver.flush();
    expect(save.mock.calls).toEqual([['p', 0, scenes('A')], ['p', 0, scenes('B')]]);
    expect(saver.isDirty?.()).toBe(false);
    saver.dispose();
  });
  it('keeps the latest theme when a subsequent scene edit is coalesced, and tracks dirty state', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(saved(1));
    const saver = createCompositionSaver('p', 0, { onSaved: vi.fn(), onError: vi.fn() }, { delayMs: 10000, save });
    saver.schedule(scenes('theme'), 'cyber');
    saver.schedule(scenes('latest scene'));
    expect(saver.isDirty?.()).toBe(true);
    await expect(saver.flush()).rejects.toThrow('Offline');
    expect(saver.isDirty?.()).toBe(true);
    saver.schedule(scenes('retry scene'));
    await saver.flush();
    expect(save).toHaveBeenLastCalledWith('p', 0, scenes('retry scene'), 'cyber');
    expect(saver.isDirty?.()).toBe(false);
    saver.dispose();
  });
  it('coalesces edits and chains revisions, so a second save starts from the first one', async () => {
    const save = vi.fn()
      .mockResolvedValueOnce(saved(1))
      .mockResolvedValueOnce(saved(2));
    const onSaved = vi.fn();
    const saver = createCompositionSaver('p', 0, { onSaved, onError: vi.fn() }, { delayMs: 10_000, save });

    saver.schedule(scenes('a'));
    saver.schedule(scenes('ab'));
    await expect(saver.flush()).resolves.toBe(1);
    saver.schedule(scenes('abc'));
    await saver.flush();

    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0]).toEqual(['p', 0, scenes('ab')]);
    expect(save.mock.calls[1]).toEqual(['p', 1, scenes('abc')]);
    expect(onSaved).toHaveBeenLastCalledWith(saved(2));
  });

  it('reports a conflict and does not send anything after being disposed', async () => {
    const conflict = Object.assign(new Error('revision 3'), { status: 409 });
    const save = vi.fn().mockRejectedValue(conflict);
    const onError = vi.fn();
    const saver = createCompositionSaver('p', 2, { onSaved: vi.fn(), onError }, { delayMs: 10_000, save });

    saver.schedule(scenes('a'));
    await expect(saver.flush()).rejects.toBe(conflict);
    expect(onError).toHaveBeenCalledWith(conflict);

    saver.dispose();
    saver.schedule(scenes('b'));
    await expect(saver.flush()).rejects.toBe(conflict);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('flush with nothing pending resolves without saving', async () => {
    const save = vi.fn();
    const saver = createCompositionSaver('p', 0, { onSaved: vi.fn(), onError: vi.fn() }, { save });
    await saver.flush();
    expect(save).not.toHaveBeenCalled();
  });
});

it('returns the revision containing edits made while a render is waiting for the draft', async () => {
  let finish!: (value: Composition) => void;
  const save = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(saved(2));
  const saver = createCompositionSaver('p', 0, { onSaved: vi.fn(), onError: vi.fn() }, { save });
  saver.schedule(scenes('first'));
  const beforeRender = saver.flush();
  await Promise.resolve();
  saver.schedule(scenes('last edit'));
  finish(saved(1));
  await expect(beforeRender).resolves.toBe(2);
  expect(save).toHaveBeenLastCalledWith('p', 1, scenes('last edit'));
  expect(saver.isDirty?.()).toBe(false);
  saver.dispose();
});
