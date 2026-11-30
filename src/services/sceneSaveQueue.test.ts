import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const put = vi.fn();
vi.mock('./apiClient', () => ({ apiClient: { put: (...args: unknown[]) => put(...args) } }));

import { SAVE_DEBOUNCE_MS, sceneSaveQueue } from './sceneSaveQueue';

const scenes = (label: string) => [{ id: 's1', title: label }] as any;

/** Lets queued promise callbacks run between fake-timer steps. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('sceneSaveQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    put.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('drops debounced and queued edits and ignores a late save after logout', async () => {
    let finish!: (value: unknown) => void;
    put.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const first = sceneSaveQueue.saveNow('p', scenes('first'));
    const second = sceneSaveQueue.saveNow('p', scenes('second'));
    sceneSaveQueue.schedule('other', scenes('pending'));
    await settle();
    sceneSaveQueue.clearSession();
    finish({ draftRevision: 5 });
    await expect(first).rejects.toThrow();
    await expect(second).rejects.toThrow();
    await vi.runAllTimersAsync();
    expect(put).toHaveBeenCalledTimes(1);
    expect(sceneSaveQueue.getDraftRevision('p')).toBeUndefined();
    expect(sceneSaveQueue.isDirty('other')).toBe(false);
  });

  it('coalesces a burst of edits into one save of the latest scenes', async () => {
    put.mockResolvedValue({});
    for (const label of ['a', 'ab', 'abc', 'abcd']) {
      sceneSaveQueue.schedule('script-1', scenes(label));
      vi.advanceTimersByTime(100);
    }
    expect(put).not.toHaveBeenCalled();

    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    await settle();

    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith('/scripts/script-1', { scenes: scenes('abcd') });
  });

  it('never runs two saves for the same script at once', async () => {
    let release!: () => void;
    put.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    put.mockResolvedValue({});

    const first = sceneSaveQueue.saveNow('script-2', scenes('first'));
    const second = sceneSaveQueue.saveNow('script-2', scenes('second'));
    await settle();
    expect(put).toHaveBeenCalledTimes(1);

    release();
    await first;
    await second;
    expect(put).toHaveBeenCalledTimes(2);
    expect(put.mock.calls[1][1]).toEqual({ scenes: scenes('second') });
  });

  it('drops a pending edit when an immediate save already carries the latest state', async () => {
    put.mockResolvedValue({});
    sceneSaveQueue.schedule('script-3', scenes('stale edit'));
    await sceneSaveQueue.saveNow('script-3', scenes('after add scene'));

    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS * 2);
    await settle();

    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith('/scripts/script-3', { scenes: scenes('after add scene') });
  });

  it('keeps going after a failed save', async () => {
    put.mockRejectedValueOnce(new Error('network')).mockResolvedValue({});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    sceneSaveQueue.schedule('script-4', scenes('one'));
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    await settle();
    sceneSaveQueue.schedule('script-4', scenes('two'));
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    await settle();

    expect(put).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('replaces a temporary identity in a queued save with the first persisted ID', async () => {
    let release!: (value: any) => void;
    put.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    put.mockResolvedValue({ scenes: [{ id: 'server-id', title: 'newer edit' }] });
    const first = sceneSaveQueue.saveNow('identity-script', [{ id: 'scene_new', title: 'initial' }] as any);
    const second = sceneSaveQueue.saveNow('identity-script', [{ id: 'scene_new', title: 'newer edit' }] as any);
    await settle();
    release({ scenes: [{ id: 'server-id', title: 'initial' }] });
    await first; await second;
    expect(put.mock.calls[1][1].scenes).toEqual([{ id: 'server-id', title: 'newer edit' }]);
    expect(sceneSaveQueue.resolveId('identity-script', 'scene_new')).toBe('server-id');
  });

  it('notifies the UI of a rejected save instead of signaling persistence', async () => {
    const listener = vi.fn();
    const unsubscribe = sceneSaveQueue.subscribe(listener);
    const failure = new Error('Scene has feedback');
    put.mockRejectedValue(failure);
    await expect(sceneSaveQueue.saveNow('feedback-script', scenes('delete'))).rejects.toThrow('feedback');
    expect(listener).toHaveBeenCalledWith({ scriptId: 'feedback-script', error: failure });
    unsubscribe();
  });

  it('flushes a pending edit before navigation and keeps failed saves dirty until explicit retry', async () => {
    put.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ id: 'nav-script', scenes: scenes('retry') });
    sceneSaveQueue.schedule('nav-script', scenes('pending'));
    expect(sceneSaveQueue.isDirty('nav-script')).toBe(true);
    await expect(sceneSaveQueue.flush('nav-script')).rejects.toThrow('Offline');
    expect(sceneSaveQueue.isDirty('nav-script')).toBe(true);
    await sceneSaveQueue.saveNow('nav-script', scenes('retry'));
    await sceneSaveQueue.flush('nav-script');
    expect(sceneSaveQueue.isDirty('nav-script')).toBe(false);
  });

  it('sends baseRevision when tracked, updates draftRevision from response, and notifies listeners', async () => {
    const listener = vi.fn();
    const unsubscribe = sceneSaveQueue.subscribe(listener);
    sceneSaveQueue.setDraftRevision('rev-script', 2);
    put.mockResolvedValue({ id: 'rev-script', scenes: scenes('revised'), draftRevision: 3 });

    await sceneSaveQueue.saveNow('rev-script', scenes('revised'));
    expect(put).toHaveBeenCalledWith('/scripts/rev-script', {
      scenes: scenes('revised'),
      baseRevision: 2,
    });
    expect(sceneSaveQueue.getDraftRevision('rev-script')).toBe(3);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ scriptId: 'rev-script', draftRevision: 3 })
    );

    // Subsequent save sends the new revision
    put.mockResolvedValue({ id: 'rev-script', scenes: scenes('revised 2'), draftRevision: 4 });
    await sceneSaveQueue.saveNow('rev-script', scenes('revised 2'));
    expect(put).toHaveBeenCalledWith('/scripts/rev-script', {
      scenes: scenes('revised 2'),
      baseRevision: 3,
    });
    expect(sceneSaveQueue.getDraftRevision('rev-script')).toBe(4);

    unsubscribe();
  });

  it('notifies listeners of 409 conflict when baseRevision is stale', async () => {
    const listener = vi.fn();
    const unsubscribe = sceneSaveQueue.subscribe(listener);
    sceneSaveQueue.setDraftRevision('conflict-script', 1);
    const conflictError = Object.assign(new Error('Draft conflict'), { status: 409 });
    put.mockRejectedValue(conflictError);

    await expect(sceneSaveQueue.saveNow('conflict-script', scenes('edit'))).rejects.toThrow('Draft conflict');
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ scriptId: 'conflict-script', error: conflictError })
    );

    unsubscribe();
  });
});

it('flush waits for edits scheduled while the previous script save is in flight', async () => {
  let finish!: () => void;
  put.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ draftRevision: 2 });
  sceneSaveQueue.schedule('flush-late', scenes('first'));
  const leaving = sceneSaveQueue.flush('flush-late');
  await settle();
  sceneSaveQueue.schedule('flush-late', scenes('last edit'));
  finish();
  await leaving;
  expect(put).toHaveBeenLastCalledWith('/scripts/flush-late', { scenes: scenes('last edit') });
  expect(sceneSaveQueue.isDirty('flush-late')).toBe(false);
});

it('clears a failed save only after the confirmed server reload succeeds', async () => {
  const id = 'reload-after-conflict';
  put.mockRejectedValueOnce(new Error('conflict'));
  await expect(sceneSaveQueue.saveNow(id, scenes('local'))).rejects.toThrow();
  await expect(sceneSaveQueue.reloadDraft(id, vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow();
  expect(sceneSaveQueue.isDirty(id)).toBe(true);
  const server = { id, draftRevision: 8, scenes: scenes('server') };
  await sceneSaveQueue.reloadDraft(id, vi.fn().mockResolvedValue(server));
  await sceneSaveQueue.flush(id);
  expect(sceneSaveQueue.isDirty(id)).toBe(false);
  expect(sceneSaveQueue.getDraftRevision(id)).toBe(8);
});

it('preserves edits made while fetching a replacement draft', async () => {
  const id = 'editing-during-reload';
  let release!: (value: any) => void;
  const reload = sceneSaveQueue.reloadDraft(id, () => new Promise(resolve => { release = resolve; }));
  await settle();
  sceneSaveQueue.schedule(id, scenes('new edit'));
  release({ id, scenes: scenes('older snapshot') });
  await expect(reload).rejects.toThrow('đã thay đổi');
  put.mockResolvedValueOnce({ id, scenes: scenes('new edit') });
  await sceneSaveQueue.flush(id);
  expect(put).toHaveBeenLastCalledWith('/scripts/' + id, { scenes: scenes('new edit') });
});
