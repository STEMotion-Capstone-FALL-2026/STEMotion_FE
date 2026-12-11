import { useRef, useState } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useCompositionEditor } from './useCompositionEditor';
import { compositionService } from '../services/compositionService';
import { sceneSaveQueue } from '../services/sceneSaveQueue';
import type { AppView, STEMScript, SceneData } from '../types/stem';
import { scenesDurationSeconds } from '../utils/duration';

const scene = (id: string, frames: number): SceneData =>
  ({ id, title: id, narration: 'Hello', type: 'TITLE_HERO', durationInFrames: frames }) as SceneData;

const showToast = vi.fn();

/** Holds the shared script state the way App does, so the hook's writes are observable. */
function useHarness(initial: STEMScript, role: AppView) {
  const [script, setScript] = useState(initial);
  const [activeSceneId, setActiveSceneId] = useState(initial.scenes[0]?.id ?? '');
  const activeProjectIdRef = useRef(initial.id);
  activeProjectIdRef.current = script.id;
  const editor = useCompositionEditor({
    script,
    setScript,
    activeProjectIdRef,
    activeSceneId,
    setActiveSceneId,
    currentRole: role,
    showToast, // stable like App's, so the composition is not reloaded on every render
  });
  return { script, editor };
}

afterEach(() => {
  vi.restoreAllMocks();
  sceneSaveQueue.clearSession();
});

it('computes the clip length from frames and fps like the backend', () => {
  expect(scenesDurationSeconds([scene('a', 150), scene('b', 75)], 30)).toBe(8);
  expect(scenesDurationSeconds([scene('a', 120)], 24)).toBe(5);
  expect(scenesDurationSeconds([], undefined)).toBe(0);
});

it('a draft duration edit updates the shared total that the dashboard card mirrors', async () => {
  vi.spyOn(sceneSaveQueue, 'schedule').mockImplementation(() => undefined);
  const draft = {
    id: 'p', title: 'Project', scriptStatus: 'DRAFT', fps: 30,
    scenes: [scene('s1', 300), scene('s2', 300)], totalDurationSeconds: 20,
  } as unknown as STEMScript;
  const { result } = renderHook(() => useHarness(draft, 'writer'));

  act(() => {
    result.current.editor.updateSceneProperty((s) => ({ ...s, durationInFrames: 90 }), 's1');
  });

  await waitFor(() => expect(result.current.script.totalDurationSeconds).toBe(13));
  expect(result.current.editor.viewScript.totalDurationSeconds).toBe(13);
});

it('in production the header and shared total follow the composition, not the cached project value', async () => {
  const approved = {
    id: 'p', title: 'Project', scriptStatus: 'APPROVED', videoStatus: 'NOT_RENDERED', fps: 30,
    scenes: [scene('s1', 600)], totalDurationSeconds: 20,
  } as unknown as STEMScript;
  vi.spyOn(compositionService, 'get').mockResolvedValue({
    projectId: 'p', scriptVersionNo: 1, revision: 1, editable: true,
    scenes: [scene('s1', 240)], visualTheme: 'default',
  });
  vi.spyOn(compositionService, 'save').mockImplementation(async (projectId, baseRevision, scenes) => ({
    projectId, scriptVersionNo: 1, revision: baseRevision + 1, editable: true, scenes, visualTheme: 'default',
  }));
  const { result } = renderHook(() => useHarness(approved, 'producer'));

  await waitFor(() => expect(result.current.editor.composition).not.toBeNull());
  expect(result.current.editor.viewScript.totalDurationSeconds).toBe(8);
  await waitFor(() => expect(result.current.script.totalDurationSeconds).toBe(8));

  act(() => result.current.editor.handleChangeDuration('s1', 5));
  expect(result.current.editor.viewScript.totalDurationSeconds).toBe(5);
  await waitFor(() => expect(result.current.script.totalDurationSeconds).toBe(5));
});

it('leaves a submitted script total alone while nothing is editable', async () => {
  const inReview = {
    id: 'p', title: 'Project', scriptStatus: 'IN_REVIEW', fps: 30,
    scenes: [scene('s1', 300)], totalDurationSeconds: 10,
  } as unknown as STEMScript;
  const { result } = renderHook(() => useHarness(inReview, 'reviewer'));
  expect(result.current.script.totalDurationSeconds).toBe(10);
  expect(result.current.editor.viewScript).toBe(result.current.script);
});
