import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './apiClient';
import { reviewService } from './reviewService';

afterEach(() => vi.restoreAllMocks());

it('attaches a note to the scene it belongs to in the current script version', async () => {
  vi.spyOn(apiClient, 'get').mockResolvedValue([
    { id: 'n1', sceneId: 'v1-scene', currentSceneId: 'v2-scene', content: 'Thiếu ví dụ', status: 'OPEN' },
    { id: 'n2', sceneId: 'v1-removed', currentSceneId: null, content: 'Cảnh đã bỏ', status: 'OPEN' },
    { id: 'n3', sceneId: null, currentSceneId: null, timestampSec: 4, content: 'Ghim video', status: 'OPEN' },
  ]);
  const notes = await reviewService.getComments('p');
  expect(notes.map((n) => n.sceneId)).toEqual(['v2-scene', 'v1-removed', undefined]);
});
