import { ApiError, apiClient } from './apiClient';
import { SAVE_DEBOUNCE_MS } from './sceneSaveQueue';
import type { SceneData } from '../types/stem';

/**
 * Production Workspace (proposal): the producer opens an approved script as
 * an auto-generated draft and edits each scene's properties. The approved
 * script stays as the reviewer saw it; renders take this draft.
 */
export interface Composition {
  projectId: string;
  /** Script version the draft was made from. */
  scriptVersionNo: number;
  /** 0 until the first save, then +1 per save. A render records it. */
  revision: number;
  editable: boolean;
  /** Why the draft cannot change now (rendering, in review, approved). */
  lockedReason?: string | null;
  scenes: SceneData[];
  updatedAt?: string | null;
  updatedByName?: string | null;
  visualTheme?: string | null;
}

/**
 * Themes a backend from before V29 does not accept, with the theme it stores instead. Saves send
 * the real theme; only when the backend refuses it (INVALID_VISUAL_THEME) does the draft fall back
 * to this map and remember the real choice in the browser, so the preview keeps it.
 */
const EXT_THEME_FALLBACK: Record<string, string> = {
  chalkboard: 'academic',
  daylight: 'sunset',
  blueprint: 'cyber',
  solar: 'emerald',
  notebook: 'sunset',
};

const extThemeStorageKey = (projectId: string) => `stemotion_ext_theme_${projectId}`;

const readExtendedTheme = (projectId: string, serverTheme?: string | null): string | null | undefined => {
  try {
    const local = window.localStorage?.getItem(extThemeStorageKey(projectId));
    if (local && EXT_THEME_FALLBACK[local] && (!serverTheme || serverTheme === EXT_THEME_FALLBACK[local])) {
      return local;
    }
  } catch {
    // ignore storage access errors
  }
  return serverTheme;
};

const rememberExtendedTheme = (projectId: string, theme?: string | null) => {
  try {
    if (!theme) return;
    if (EXT_THEME_FALLBACK[theme]) {
      window.localStorage?.setItem(extThemeStorageKey(projectId), theme);
    } else {
      window.localStorage?.removeItem(extThemeStorageKey(projectId));
    }
  } catch {
    // ignore storage access errors
  }
};

export const compositionService = {
  async get(projectId: string): Promise<Composition> {
    const res = await apiClient.get<Composition>(`/scripts/${projectId}/composition`);
    const resolvedTheme = readExtendedTheme(projectId, res.visualTheme);
    return resolvedTheme && resolvedTheme !== res.visualTheme ? { ...res, visualTheme: resolvedTheme } : res;
  },

  /** Fails with 409 when someone saved a newer revision first. */
  async save(projectId: string, baseRevision: number, scenes: SceneData[], visualTheme?: string | null): Promise<Composition> {
    const put = (theme?: string | null) =>
      apiClient.put<Composition>(`/scripts/${projectId}/composition`, { baseRevision, scenes, visualTheme: theme ?? undefined });
    try {
      const saved = await put(visualTheme);
      // The backend keeps the real theme now, so no browser-side override is needed any more.
      rememberExtendedTheme(projectId, 'default');
      return saved;
    } catch (error) {
      const fallback = visualTheme ? EXT_THEME_FALLBACK[visualTheme] : undefined;
      if (!(error instanceof ApiError) || error.code !== 'INVALID_VISUAL_THEME' || !fallback) throw error;
      rememberExtendedTheme(projectId, visualTheme);
      const saved = await put(fallback);
      return { ...saved, visualTheme };
    }
  },
};

export interface CompositionSaver {
  /** For continuous edits: only the latest scenes and theme are sent, once edits pause. */
  schedule(scenes: SceneData[], visualTheme?: string | null): void;
  /** Sends a pending edit now and waits for every save, e.g. before a render. */
  flush(): Promise<number>;
  isDirty?(): boolean;
  dispose(): void;
}

/**
 * Saves one project's draft. Edits are coalesced, saves never overlap, and
 * each save starts from the revision the previous one returned.
 */
export function createCompositionSaver(
  projectId: string,
  startRevision: number,
  handlers: { onSaved: (saved: Composition) => void; onError: (error: unknown) => void },
  options: { delayMs?: number; save?: typeof compositionService.save } = {}
): CompositionSaver {
  const delayMs = options.delayMs ?? SAVE_DEBOUNCE_MS;
  const save = options.save ?? compositionService.save;
  let revision = startRevision;
  let pending: { scenes: SceneData[]; visualTheme?: string | null; generation: number } | null = null;
  let generation = 0;
  let savedGeneration = 0;
  let latestTheme: string | null | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let chain: Promise<void> = Promise.resolve();
  let disposed = false;
  let saveError: unknown;
  let cooldownUntil=0;

  const flush = (): Promise<number> => {
    if(cooldownUntil>Date.now())return Promise.reject(new ApiError('Autosave bản dựng tạm dừng.','FE_AUTOSAVE_PAUSED',429,undefined,Math.ceil((cooldownUntil-Date.now())/1000)));
    if (timer) clearTimeout(timer);
    timer = undefined;
    const current = pending;
    pending = null;
    if (current) {
      chain = chain.then(async () => {
        if (disposed) return;
        try {
          const saved = current.visualTheme !== undefined
            ? await save(projectId, revision, current.scenes, current.visualTheme)
            : await save(projectId, revision, current.scenes);
          revision = saved.revision;
          savedGeneration = current.generation;
          saveError = undefined;
          if (!disposed) handlers.onSaved(saved);
        } catch (error) {
          saveError = error;
          if(error instanceof ApiError&&error.status===429)cooldownUntil=Date.now()+1000*(error.retryAfterSeconds??error.details?.retryAfterSeconds??60);
          // A newer edit may already be queued in chain, leaving pending empty.
          if (!disposed && current.generation === generation) pending = current;
          if (!disposed) handlers.onError(error);
        }
      });
    }
    return chain.then(() => {
      if (saveError) throw saveError;
      if (disposed) throw new Error('Bản dựng đã thay đổi. Vui lòng thử lại trên bản mới nhất.');
      if (savedGeneration !== generation) return flush();
      return revision;
    });
  };

  return {
    schedule(scenes, visualTheme) {
      if (disposed) return;
      if (visualTheme !== undefined) latestTheme = visualTheme;
      pending = { scenes, visualTheme: latestTheme, generation: ++generation };
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void flush().catch(() => {}); }, Math.max(delayMs,cooldownUntil-Date.now()));
    },
    flush,
    isDirty: () => generation !== savedGeneration,
    dispose() {
      disposed = true;
      if (timer) clearTimeout(timer);
      pending = null;
    },
  };
}
