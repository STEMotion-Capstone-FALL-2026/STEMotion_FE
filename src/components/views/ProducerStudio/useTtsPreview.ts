import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneData } from '../../../types/stem';
import { narrationService } from '../../../services/narrationService';

export type TtsToastFn = (message: string, type?: 'success' | 'info' | 'warn') => void;

interface CachedEntry {
  text: string;
  url: string;
}

export interface UseTtsPreviewResult {
  /** Client-only map of sceneId -> Blob URL valid for each scene's current narration text. */
  previewAudioBySceneId: Record<string, string>;
  /** Scene ID currently playing via the "Nghe thử giọng" button, or null. */
  speakingSceneId: string | null;
  /** Scene ID currently fetching TTS audio from the server, or null. */
  loadingSceneId: string | null;
  /** True while preloading server TTS audio for all scenes. */
  isPreloadingAll: boolean;
  /** Number of scenes that currently have preview or server audio ready. */
  readyAudioCount: number;
  /** Total number of scenes that have non-empty narration text. */
  narrationSceneCount: number;
  /** Stop any active single-scene preview playback. */
  stopSpeaking: () => void;
  /** Play real server TTS for a single scene (caches into Player); never uses browser speechSynthesis. */
  speakScene: (scene: SceneData) => Promise<void>;
  /** Preload real server TTS audio for all narrated scenes so Remotion Player plays with render-identical voice. */
  preloadAllScenes: () => Promise<void>;
}

const makeCacheKey = (sceneId: string, text: string) => `${sceneId}::${text}`;

export function useTtsPreview(
  projectId: string | undefined,
  scenes: SceneData[],
  showToast?: TtsToastFn
): UseTtsPreviewResult {
  const [entriesBySceneId, setEntriesBySceneId] = useState<Record<string, CachedEntry>>({});
  const [speakingSceneId, setSpeakingSceneId] = useState<string | null>(null);
  const [loadingSceneId, setLoadingSceneId] = useState<string | null>(null);
  const [isPreloadingAll, setIsPreloadingAll] = useState(false);

  const cacheRef = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeakingSceneId(null);
  }, []);

  // Reset cache when switching projects and revoke all object URLs on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeaking();
      cacheRef.current.forEach((url) => {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(url);
        }
      });
      cacheRef.current.clear();
    };
  }, [projectId, stopSpeaking]);

  // Only expose cached Blob URLs whose text still matches the scene's current narration
  const previewAudioBySceneId = useMemo(() => {
    const valid: Record<string, string> = {};
    for (const scene of scenes) {
      const currentText = scene.narration?.trim() ?? '';
      if (!currentText) continue;
      const entry = entriesBySceneId[scene.id];
      if (entry && entry.text === currentText) {
        valid[scene.id] = entry.url;
      }
    }
    return valid;
  }, [scenes, entriesBySceneId]);

  const { narrationSceneCount, readyAudioCount } = useMemo(() => {
    let narrationCount = 0;
    let readyCount = 0;
    for (const scene of scenes) {
      const hasNarration = Boolean(scene.narration?.trim());
      if (!hasNarration) continue;
      narrationCount += 1;
      if (scene.narrationAudioUrl || previewAudioBySceneId[scene.id]) {
        readyCount += 1;
      }
    }
    return { narrationSceneCount: narrationCount, readyAudioCount: readyCount };
  }, [scenes, previewAudioBySceneId]);

  const fetchOrGetCachedTts = useCallback(
    async (sceneId: string, text: string): Promise<string> => {
      const key = makeCacheKey(sceneId, text);
      const cached = cacheRef.current.get(key);
      if (cached) {
        setEntriesBySceneId((prev) =>
          prev[sceneId]?.url === cached && prev[sceneId]?.text === text
            ? prev
            : { ...prev, [sceneId]: { text, url: cached } }
        );
        return cached;
      }
      if (!projectId) {
        throw new Error('Thiếu mã dự án để tải giọng đọc TTS.');
      }
      const blobUrl = await narrationService.getTtsPreview(projectId, text, sceneId);
      if (!mountedRef.current) {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(blobUrl);
        }
        return blobUrl;
      }
      cacheRef.current.set(key, blobUrl);
      setEntriesBySceneId((prev) => ({ ...prev, [sceneId]: { text, url: blobUrl } }));
      return blobUrl;
    },
    [projectId]
  );

  const speakScene = useCallback(
    async (scene: SceneData) => {
      const text = scene.narration?.trim();
      if (!text) {
        showToast?.('Phân cảnh này chưa có lời thoại đọc.', 'info');
        return;
      }
      if (speakingSceneId === scene.id) {
        stopSpeaking();
        return;
      }

      stopSpeaking();
      const seq = ++requestSeqRef.current;

      // Prefer existing server-rendered URL if present on the scene
      if (scene.narrationAudioUrl) {
        const audio = new Audio(scene.narrationAudioUrl);
        audioRef.current = audio;
        audio.onended = () => {
          if (mountedRef.current) setSpeakingSceneId((cur) => (cur === scene.id ? null : cur));
        };
        audio.onerror = () => {
          if (mountedRef.current) setSpeakingSceneId((cur) => (cur === scene.id ? null : cur));
        };
        setSpeakingSceneId(scene.id);
        await audio.play().catch(() => {
          if (mountedRef.current) setSpeakingSceneId(null);
        });
        return;
      }

      setLoadingSceneId(scene.id);
      try {
        const blobUrl = await fetchOrGetCachedTts(scene.id, text);
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setLoadingSceneId(null);

        const audio = new Audio(blobUrl);
        audioRef.current = audio;
        audio.onended = () => {
          if (mountedRef.current) setSpeakingSceneId((cur) => (cur === scene.id ? null : cur));
        };
        audio.onerror = () => {
          if (mountedRef.current) setSpeakingSceneId((cur) => (cur === scene.id ? null : cur));
        };
        setSpeakingSceneId(scene.id);
        await audio.play().catch(() => {
          if (mountedRef.current) setSpeakingSceneId(null);
        });
      } catch {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setLoadingSceneId(null);
        setSpeakingSceneId(null);
        showToast?.('Máy chủ TTS hiện chưa phản hồi để tải giọng đọc.', 'warn');
      }
    },
    [speakingSceneId, stopSpeaking, fetchOrGetCachedTts, showToast]
  );

  const preloadAllScenes = useCallback(async () => {
    if (isPreloadingAll) return;
    const targets = scenes.filter((sc) => {
      const text = sc.narration?.trim();
      if (!text) return false;
      if (sc.narrationAudioUrl) return false;
      return !cacheRef.current.has(makeCacheKey(sc.id, text));
    });

    if (targets.length === 0) {
      if (narrationSceneCount === 0) {
        showToast?.('Chưa có phân cảnh nào có lời thoại để tải giọng đọc.', 'info');
      } else {
        showToast?.('Toàn bộ giọng đọc TTS thật đã sẵn sàng trên trình phát.', 'success');
      }
      return;
    }

    setIsPreloadingAll(true);
    let loaded = 0;
    let failed = false;

    for (const sc of targets) {
      if (!mountedRef.current) break;
      const text = sc.narration.trim();
      try {
        await fetchOrGetCachedTts(sc.id, text);
        loaded += 1;
      } catch {
        failed = true;
        break;
      }
    }

    if (!mountedRef.current) return;
    setIsPreloadingAll(false);

    if (failed) {
      if (loaded > 0) {
        showToast?.(
          `Đã tải ${loaded}/${targets.length} cảnh thì mất kết nối máy chủ TTS. Vui lòng thử lại sau.`,
          'warn'
        );
      } else {
        showToast?.(
          'Máy chủ TTS/Render hiện không phản hồi nên chưa thể tải giọng đọc thật vào trình phát.',
          'warn'
        );
      }
      return;
    }

    showToast?.(
      `Đã tải giọng đọc TTS thật cho ${loaded} phân cảnh — bấm Play để nghe đồng bộ với bản render!`,
      'success'
    );
  }, [isPreloadingAll, scenes, narrationSceneCount, fetchOrGetCachedTts, showToast]);

  return {
    previewAudioBySceneId,
    speakingSceneId,
    loadingSceneId,
    isPreloadingAll,
    readyAudioCount,
    narrationSceneCount,
    stopSpeaking,
    speakScene,
    preloadAllScenes,
  };
}
