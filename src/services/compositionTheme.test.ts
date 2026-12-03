import { beforeEach, describe, expect, it, vi } from 'vitest';

const put = vi.hoisted(() => vi.fn());
vi.mock('./apiClient', async (load) => {
  const real = await load<typeof import('./apiClient')>();
  return { ...real, apiClient: { ...real.apiClient, put, get: vi.fn() } };
});

import { ApiError } from './apiClient';
import { compositionService } from './compositionService';

const draft = (visualTheme: string) => ({ projectId: 'p', scriptVersionNo: 1, revision: 2, editable: true, scenes: [], visualTheme });

describe('compositionService.save visual theme', () => {
  beforeEach(() => {
    put.mockReset();
    window.localStorage.clear();
  });

  it('sends the real theme so the render draws what the producer picked', async () => {
    put.mockResolvedValue(draft('notebook'));
    const saved = await compositionService.save('p', 1, [], 'notebook');
    expect(put).toHaveBeenCalledWith('/scripts/p/composition', { baseRevision: 1, scenes: [], visualTheme: 'notebook' });
    expect(saved.visualTheme).toBe('notebook');
    expect(window.localStorage.getItem('stemotion_ext_theme_p')).toBeNull();
  });

  it('falls back on a backend without the theme and keeps the choice for the preview', async () => {
    put.mockRejectedValueOnce(new ApiError('bad theme', 'INVALID_VISUAL_THEME', 400)).mockResolvedValueOnce(draft('sunset'));
    const saved = await compositionService.save('p', 1, [], 'notebook');
    expect(put).toHaveBeenLastCalledWith('/scripts/p/composition', { baseRevision: 1, scenes: [], visualTheme: 'sunset' });
    expect(saved.visualTheme).toBe('notebook');
    expect(window.localStorage.getItem('stemotion_ext_theme_p')).toBe('notebook');
  });

  it('does not hide other save errors', async () => {
    put.mockRejectedValue(new ApiError('stale', 'STALE_REVISION', 409));
    await expect(compositionService.save('p', 1, [], 'notebook')).rejects.toThrow('stale');
    expect(put).toHaveBeenCalledTimes(1);
  });
});
