import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { projectService } from '../services';
import { renderService, type RenderJobStatus } from '../services/renderService';
import type { STEMScript } from '../types/stem';
import { useRenderJobController } from './useRenderJobController';

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const job = (id: string, status: RenderJobStatus['status'], patch: Partial<RenderJobStatus> = {}): RenderJobStatus => ({
  id, projectId: 'p', status, progressPercentage: 40, resolution: '1080p', fps: 30, createdAt: '', ...patch,
});
const script = (videoStatus: STEMScript['videoStatus'], id = 'p') => ({ id, videoStatus, scenes: [] }) as unknown as STEMScript;
const open = (first: STEMScript, inProduction = true) => {
  const setScript = vi.fn();
  const showToast = vi.fn();
  const view = renderHook(
    (props: { script: STEMScript }) => useRenderJobController({
      script: props.script, inProduction, flushComposition: async () => {}, isBusy: () => false, setScript, showToast,
    }),
    { initialProps: { script: first } },
  );
  return { ...view, setScript, showToast };
};
const pass = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

it('follows a render that was already running when the page opened', async () => {
  vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j1', status: 'PROCESSING' }]);
  vi.spyOn(renderService, 'getRenderStatus')
    .mockResolvedValueOnce(job('j1', 'RENDERING'))
    .mockResolvedValueOnce(job('j1', 'COMPLETED', { progressPercentage: 100, outputUrl: 'http://x/j1.mp4' }));
  const start = vi.spyOn(renderService, 'requestRender');
  const done = script('IN_QA');
  vi.spyOn(projectService, 'getProjectById').mockResolvedValue(done);
  const { result, setScript } = open(script('RENDERING'));

  await pass();
  expect(result.current.isRendering).toBe(true);
  expect(result.current.renderPercentageText).toBe('40%');
  await pass(3000);
  expect(setScript).toHaveBeenCalledWith(done);
  expect(result.current.isRendering).toBe(false);
  expect(start).not.toHaveBeenCalled();
});

it('follows the automatic retry instead of reporting a failure', async () => {
  vi.spyOn(renderService, 'requestRender').mockResolvedValue(job('j1', 'QUEUED'));
  vi.spyOn(renderService, 'getHistory').mockResolvedValue([
    { jobId: 'j2', status: 'QUEUED' }, { jobId: 'j1', status: 'FAILED' },
  ]);
  const status = vi.spyOn(renderService, 'getRenderStatus').mockImplementation(async (id) =>
    id === 'j1' ? job('j1', 'FAILED', { errorMessage: 'Chromium died' }) : job('j2', 'RENDERING', { progressPercentage: 15 }));
  const { result, showToast } = open(script('NOT_RENDERED'));

  await act(async () => { void result.current.startRender(); });
  await pass(3000);
  await pass(3000);
  expect(status).toHaveBeenLastCalledWith('j2');
  expect(result.current.isRendering).toBe(true);
  expect(result.current.renderError).toBe('');
  expect(showToast).not.toHaveBeenCalledWith(expect.anything(), 'error');
});

it('unlocks the project when the render it was following failed for good', async () => {
  const history = vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j1', status: 'PROCESSING' }]);
  vi.spyOn(renderService, 'getRenderStatus')
    .mockResolvedValueOnce(job('j1', 'RENDERING'))
    .mockResolvedValue(job('j1', 'FAILED', { errorMessage: 'Máy kết xuất không trả lời hơn 30 phút.' }));
  const freed = script('NOT_RENDERED');
  vi.spyOn(projectService, 'getProjectById').mockResolvedValue(freed);
  const { result, setScript } = open(script('RENDERING'));
  await pass();
  history.mockResolvedValue([{ jobId: 'j1', status: 'FAILED' }]);

  await pass(3000);
  expect(setScript).toHaveBeenCalledWith(freed);
  expect(result.current.renderError).toContain('không trả lời');
  expect(result.current.isRendering).toBe(false);
});

it('keeps following through a short loss of connection', async () => {
  vi.spyOn(renderService, 'requestRender').mockResolvedValue(job('j1', 'QUEUED'));
  vi.spyOn(renderService, 'getRenderStatus')
    .mockRejectedValueOnce(new Error('Failed to fetch'))
    .mockRejectedValueOnce(new Error('Failed to fetch'))
    .mockResolvedValue(job('j1', 'RENDERING', { progressPercentage: 60 }));
  const { result } = open(script('NOT_RENDERED'));

  await act(async () => { void result.current.startRender(); });
  await pass(9000);
  expect(result.current.renderPercentageText).toBe('60%');
  expect(result.current.renderError).toBe('');
});

it('does not follow for somebody who only reads the project', async () => {
  const history = vi.spyOn(renderService, 'getHistory').mockResolvedValue([]);
  open(script('RENDERING'), false);
  await pass();
  expect(history).not.toHaveBeenCalled();
});

it('follows the other project when the Producer moves from one running render to the next', async () => {
  vi.spyOn(renderService, 'getHistory').mockImplementation(async (id) => [{ jobId: `job-${id}`, status: 'PROCESSING' }]);
  const status = vi.spyOn(renderService, 'getRenderStatus').mockImplementation(async (id) => job(id, 'RENDERING'));
  const { rerender } = open(script('RENDERING', 'a'));
  await pass();
  for (const next of ['b', 'a']) {
    rerender({ script: script('RENDERING', next) });
    await pass();
    expect(status).toHaveBeenLastCalledWith(`job-${next}`);
  }
  status.mockClear();
  await pass(3000);
  expect(status.mock.calls).toEqual([['job-a']]);
});
