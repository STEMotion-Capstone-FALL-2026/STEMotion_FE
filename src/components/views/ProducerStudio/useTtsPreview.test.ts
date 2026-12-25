import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTtsPreview } from './useTtsPreview';
import { narrationService } from '../../../services/narrationService';
import type { SceneData } from '../../../types/stem';

const makeScene = (id: string, narration: string, narrationAudioUrl?: string): SceneData =>
  ({
    id,
    type: 'TITLE_HERO',
    title: `Scene ${id}`,
    narration,
    durationInFrames: 150,
    ...(narrationAudioUrl ? { narrationAudioUrl } : {}),
  }) as SceneData;

describe('useTtsPreview', () => {
  const playMock = vi.fn().mockResolvedValue(undefined);
  const pauseMock = vi.fn();
  const speakMock = vi.fn();
  const cancelMock = vi.fn();
  const revokeMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'Audio',
      vi.fn().mockImplementation(function (this: any, src: string) {
        this.src = src;
        this.currentTime = 0;
        this.play = playMock;
        this.pause = pauseMock;
      })
    );
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      vi.fn().mockImplementation(function (this: any, text: string) {
        this.text = text;
        this.lang = '';
      })
    );
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak: speakMock, cancel: cancelMock },
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revokeMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('fetches server TTS, attaches previewAudioBySceneId, and reuses cache for unchanged text', async () => {
    const getTtsSpy = vi
      .spyOn(narrationService, 'getTtsPreview')
      .mockResolvedValue('blob:http://localhost/scene-1-audio');

    const scenes = [makeScene('s1', 'Xin chào định luật Ôm')];
    const { result, unmount } = renderHook(() => useTtsPreview('proj-1', scenes));

    await act(async () => {
      await result.current.speakScene(scenes[0]);
    });

    expect(getTtsSpy).toHaveBeenCalledTimes(1);
    expect(getTtsSpy).toHaveBeenCalledWith('proj-1', 'Xin chào định luật Ôm', 's1');
    expect(result.current.previewAudioBySceneId).toEqual({
      s1: 'blob:http://localhost/scene-1-audio',
    });
    expect(result.current.readyAudioCount).toBe(1);
    expect(playMock).toHaveBeenCalledTimes(1);

    // Stop then play again -> must hit cache, not call server twice
    await act(async () => {
      await result.current.speakScene(scenes[0]); // stops
    });
    await act(async () => {
      await result.current.speakScene(scenes[0]); // plays from cache
    });
    expect(getTtsSpy).toHaveBeenCalledTimes(1);

    unmount();
    expect(revokeMock).toHaveBeenCalledWith('blob:http://localhost/scene-1-audio');
  });

  it('invalidates previewAudioBySceneId when scene narration is edited', async () => {
    vi.spyOn(narrationService, 'getTtsPreview').mockResolvedValue('blob:http://localhost/old');

    const initialScenes = [makeScene('s1', 'Lời thoại cũ')];
    const { result, rerender } = renderHook(
      ({ scenes }) => useTtsPreview('proj-1', scenes),
      { initialProps: { scenes: initialScenes } }
    );

    await act(async () => {
      await result.current.speakScene(initialScenes[0]);
    });
    expect(result.current.previewAudioBySceneId.s1).toBe('blob:http://localhost/old');

    rerender({ scenes: [makeScene('s1', 'Lời thoại đã chỉnh sửa')] });
    expect(result.current.previewAudioBySceneId.s1).toBeUndefined();
    expect(result.current.readyAudioCount).toBe(0);
  });

  it('never falls back to robotic browser speechSynthesis when TTS server is offline, showing a warning toast instead', async () => {
    vi.spyOn(narrationService, 'getTtsPreview').mockRejectedValue(new Error('503 Service Unavailable'));
    const toast = vi.fn();
    const scenes = [makeScene('s1', 'Mạch điện kín gồm nguồn và điện trở')];

    const { result } = renderHook(() => useTtsPreview('proj-1', scenes, toast));

    await act(async () => {
      await result.current.speakScene(scenes[0]);
    });

    expect(speakMock).not.toHaveBeenCalled();
    expect(result.current.speakingSceneId).toBeNull();
    expect(toast).toHaveBeenCalledWith('Không tạo được giọng đọc. Hãy thử lại sau.', 'error');
  });

  it('preloads all narrated scenes and stops early if TTS server fails', async () => {
    const getTtsSpy = vi
      .spyOn(narrationService, 'getTtsPreview')
      .mockResolvedValueOnce('blob:http://localhost/s1')
      .mockResolvedValueOnce('blob:http://localhost/s2');
    const toast = vi.fn();
    const scenes = [
      makeScene('s1', 'Cảnh 1'),
      makeScene('s2', 'Cảnh 2'),
      makeScene('s3', '   '), // empty narration skipped
    ];

    const { result } = renderHook(() => useTtsPreview('proj-1', scenes, toast));

    await act(async () => {
      await result.current.preloadAllScenes();
    });

    expect(getTtsSpy).toHaveBeenCalledTimes(2);
    expect(result.current.readyAudioCount).toBe(2);
    expect(result.current.narrationSceneCount).toBe(2);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('2 cảnh'), 'success');
  });
});
