import { formatErrorForUser } from '../lib/errorMessages';
import type { AppToastType } from '../lib/toast';
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { sceneSaveQueue } from '../services/sceneSaveQueue';
import {
  compositionService,
  createCompositionSaver,
  type Composition,
  type CompositionSaver,
} from '../services/compositionService';
import {
  projectService,
  scriptService,
  reviewService,
  narrationService,
  type AppView,
} from '../services';
import type { STEMScript, SceneData } from '../types/stem';
import { unsyncedNarrationMessage, unsyncedNarrationScenes } from '../utils/narration';
import { scenesDurationSeconds } from '../utils/duration';
import type { VisualTheme } from '../components/views/ProducerStudio/ProducerStudio';

interface UseCompositionEditorArgs {
  script: STEMScript;
  setScript: Dispatch<SetStateAction<STEMScript>>;
  activeProjectIdRef: MutableRefObject<string>;
  activeSceneId: string;
  setActiveSceneId: Dispatch<SetStateAction<string>>;
  currentRole: AppView;
  systemRole?: string;
  showToast: (message: string, type?: AppToastType) => void;
}

export function useCompositionEditor({
  script,
  setScript,
  activeProjectIdRef,
  activeSceneId,
  setActiveSceneId,
  currentRole,
  systemRole,
  showToast,
}: UseCompositionEditorArgs) {
  const inProduction = currentRole === 'producer' && script.scriptStatus === 'APPROVED' && Boolean(script.id);

  const [saveError, setSaveError] = useState('');
  const [writerSaving, setWriterSaving] = useState(false);
  const [saveConflict, setSaveConflict] = useState(false);

  const [composition, setComposition] = useState<Composition | null>(null);
  const [isSavingComposition, setIsSavingComposition] = useState(false);
  const compositionSaver = useRef<CompositionSaver | null>(null);
  const syncDurationsPending = useRef(false);
  const [isSyncingDurations, setIsSyncingDurations] = useState(false);
  const producerSubmissionPending = useRef(false);
  const [isSubmittingVideo, setIsSubmittingVideo] = useState(false);
  const compositionLoad = useRef(0);
  const lastLockToastTimeRef = useRef<number>(0);

  // Keep sceneSaveQueue draftRevision in sync with the active script
  useEffect(() => {
    if (script.id && typeof script.draftRevision === 'number') {
      sceneSaveQueue.setDraftRevision(script.id, script.draftRevision);
    }
  }, [script.id, script.draftRevision]);

  // Subscribe to sceneSaveQueue save events
  useEffect(
    () =>
      sceneSaveQueue.subscribe((event) => {
        if (event.scriptId !== script.id) return;
        if (event.error) {
          setWriterSaving(false);
          const err = event.error as any;
          const isConflict = err?.code === 'STALE_REVISION' || (err?.status === 409 && err?.code !== 'CONFLICT');
          setSaveConflict(isConflict);
          const msg = isConflict
            ? 'Bản nháp vừa được lưu ở nơi khác. Nội dung đang chỉnh vẫn được giữ; tải bản mới để đối chiếu trước khi tiếp tục.'
            : (event.error as any)?.message || 'Chưa lưu được phân cảnh. Hãy thử lại trước khi gửi duyệt.';
          setSaveError(msg);
          return;
        }
        setWriterSaving(Boolean(event.saving));
        if (!event.saving) {
          setSaveError('');
          setSaveConflict(false);
        }
        setScript((prev) =>
          prev.id !== event.scriptId
            ? prev
            : {
                ...prev,
                draftRevision: typeof event.draftRevision === 'number' ? event.draftRevision : prev.draftRevision,
                scenes: prev.scenes.map((scene) => ({
                  ...scene,
                  id: sceneSaveQueue.resolveId(prev.id, scene.id),
                })),
              }
        );
        setActiveSceneId((id) => sceneSaveQueue.resolveId(event.scriptId, id));
      }),
    [script.id, setScript, setActiveSceneId]
  );

  const handleReloadScript = async (scriptId: string) => {
    try {
      const reloaded = await sceneSaveQueue.reloadDraft(scriptId, (id) => projectService.getProjectById(id));
      if (activeProjectIdRef.current !== scriptId) return;
      setScript(reloaded);
      setActiveSceneId(reloaded.scenes[0]?.id || '');
      setSaveConflict(false);
      setSaveError('');
      showToast('Đã tải bản mới nhất.', 'success');
    } catch (err: any) {
      if (activeProjectIdRef.current !== scriptId) return;
      showToast(formatErrorForUser(err, 'Không tải được bản mới nhất. Hãy thử lại.'), 'error');
    }
  };

  const loadComposition = useCallback(
    async (projectId: string) => {
      const request = ++compositionLoad.current;
      setComposition(null);
      compositionSaver.current?.dispose();
      compositionSaver.current = null;
      try {
        const draft = await compositionService.get(projectId);
        if (request !== compositionLoad.current || activeProjectIdRef.current !== projectId) return false;
        setSaveError('');
        setSaveConflict(false);
        compositionSaver.current = createCompositionSaver(projectId, draft.revision, {
          onSaved: (saved) => {
            setIsSavingComposition(Boolean(compositionSaver.current?.isDirty?.()));
            setSaveError('');
            setComposition((prev) =>
              prev && prev.projectId === saved.projectId
                ? {
                    ...prev,
                    revision: saved.revision,
                    updatedAt: saved.updatedAt,
                    updatedByName: saved.updatedByName,
                  }
                : prev
            );
          },
          onError: (error: any) => {
            setIsSavingComposition(false);
            const isStale = error?.code === 'STALE_REVISION' || (error?.status === 409 && error?.code !== 'CONFLICT');
            setSaveConflict(isStale);
            const msg = isStale
              ? 'Bản dựng đã được sửa ở nơi khác. Nội dung đang chỉnh vẫn được giữ; tải bản mới để đối chiếu trước khi tiếp tục.'
              : error?.message || 'Không lưu được bản dựng. Nội dung đang chỉnh vẫn được giữ.';
            setSaveError(msg);
          },
        });
        setComposition(draft);
        return true;
      } catch (error: any) {
        if (request !== compositionLoad.current || activeProjectIdRef.current !== projectId) return false;
        setComposition(null);
        showToast(formatErrorForUser(error, 'Không mở được bản dựng. Hãy thử lại.'), 'error');
        return false;
      }
    },
    [activeProjectIdRef, showToast]
  );

  useEffect(() => {
    if (!inProduction) {
      compositionLoad.current++;
      compositionSaver.current?.dispose();
      compositionSaver.current = null;
      setComposition(null);
      return;
    }
    void loadComposition(script.id);
    return () => {
      compositionLoad.current++;
    };
  }, [inProduction, script.id, script.videoStatus, loadComposition]);

  useEffect(() => () => compositionSaver.current?.dispose(), []);

  useEffect(() => {
    const warnBeforeClose = (event: BeforeUnloadEvent) => {
      if (!compositionSaver.current?.isDirty?.() && !sceneSaveQueue.isDirty(activeProjectIdRef.current)) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeClose);
    return () => window.removeEventListener('beforeunload', warnBeforeClose);
  }, [activeProjectIdRef]);

  const viewScript: STEMScript =
    inProduction && composition
      ? {
          ...script,
          scenes: composition.scenes,
          visualTheme: composition.visualTheme ?? 'default',
          // The composition's own length, not the project's cached total from when it was opened.
          totalDurationSeconds: scenesDurationSeconds(composition.scenes, script.fps),
        }
      : script;

  // While scenes are editable the project length follows the scenes being edited, as the server
  // recomputes it on every save (script draft or composition). Keeping the shared script state in
  // step lets the dashboard card, which mirrors it, show the edited length without a reload.
  const editedScenes = inProduction ? composition?.scenes : script.scenes;
  const editingDurations =
    Boolean(script.id) &&
    (inProduction ? Boolean(composition) : ['DRAFT', 'CHANGE_REQUESTED'].includes(script.scriptStatus));
  const editedTotalSeconds = editingDurations ? scenesDurationSeconds(editedScenes, script.fps) : null;
  useEffect(() => {
    if (editedTotalSeconds === null || script.totalDurationSeconds === editedTotalSeconds) return;
    const scriptId = script.id;
    setScript((prev) =>
      prev.id === scriptId && prev.totalDurationSeconds !== editedTotalSeconds
        ? { ...prev, totalDurationSeconds: editedTotalSeconds }
        : prev
    );
  }, [editedTotalSeconds, script.id, script.totalDurationSeconds, setScript]);

  const selectedScene = viewScript.scenes.find((s) => s.id === activeSceneId) || viewScript.scenes[0];

  const isBusy = () => syncDurationsPending.current || producerSubmissionPending.current;

  const flushComposition = async () => {
    await compositionSaver.current?.flush();
  };

  const saveBeforeLeave = async () => {
    if (producerSubmissionPending.current || syncDurationsPending.current) {
      showToast('Hãy đợi thao tác đang chạy xong.', 'warn');
      return false;
    }
    try {
      if (inProduction) await compositionSaver.current?.flush();
      else if (script.id) await sceneSaveQueue.flush(script.id);
      return true;
    } catch {
      showToast('Không lưu được thay đổi. Hãy lưu lại trước khi rời trang.', 'error');
      return false;
    }
  };

  const retrySave = async () => {
    try {
      if (inProduction && composition && !saveConflict) {
        setIsSavingComposition(true);
        compositionSaver.current?.schedule(composition.scenes, composition.visualTheme);
        await compositionSaver.current?.flush();
      } else if (!inProduction) {
        await sceneSaveQueue.saveNow(script.id, script.scenes);
      }
    } catch (error: any) {
      const msg = error?.message || 'Chưa lưu được thay đổi.';
      setSaveError(msg);
    } finally {
      setIsSavingComposition(false);
    }
  };

  const warnLocked = (message: string) => {
    const now = Date.now();
    if (now - lastLockToastTimeRef.current <= 3000) return;
    lastLockToastTimeRef.current = now;
    showToast(message, 'warn');
  };

  const editComposition = (change: (scenes: SceneData[]) => SceneData[]): boolean => {
    if (syncDurationsPending.current || producerSubmissionPending.current || saveConflict) return false;
    if (!composition) {
      if (['IN_QA', 'APPROVED', 'PUBLISHED', 'WITHDRAWN'].includes(script.videoStatus || '')) {
        warnLocked('Bản dựng đang khóa (đang chờ Reviewer thẩm định hoặc đã hoàn tất). Không thể chỉnh sửa.');
        return false;
      }
      setScript((prev) => ({ ...prev, scenes: change(prev.scenes) }));
      return true;
    }
    if (!composition.editable) {
      warnLocked(
        composition.lockedReason || 'Bản dựng đang khóa (đang chờ Reviewer thẩm định hoặc đã hoàn tất). Không thể chỉnh sửa.'
      );
      return false;
    }
    setComposition((prev) => {
      if (!prev) return prev;
      const next = { ...prev, scenes: change(prev.scenes) };
      compositionSaver.current?.schedule(next.scenes);
      return next;
    });
    setIsSavingComposition(true);
    return true;
  };

  const canEditScript = () => {
    if (inProduction) {
      warnLocked('Bản dựng giữ đúng danh sách, thứ tự và mẫu cảnh đã duyệt; Producer chỉ chỉnh hình thức từng cảnh.');
      return false;
    }
    if (['IN_QA', 'APPROVED', 'PUBLISHED', 'WITHDRAWN'].includes(script.videoStatus || '')) {
      warnLocked('Video đang trong quá trình duyệt hoặc đã xuất bản, không thể thay đổi.');
      return false;
    }
    if (
      !['DRAFT', 'CHANGE_REQUESTED'].includes(script.scriptStatus) ||
      !(currentRole === 'writer' || currentRole === 'producer' || systemRole === 'ADMIN')
    ) {
      warnLocked(
        currentRole === 'producer'
          ? 'Producer chỉ dựng và chỉnh sửa video khi kịch bản chưa khóa xuất bản.'
          : 'Kịch bản đã gửi duyệt hoặc đã được duyệt nên Writer không sửa được.'
      );
      return false;
    }
    return true;
  };

  const handleUpdateTheme = (theme: VisualTheme) => {
    if (syncDurationsPending.current || producerSubmissionPending.current || saveConflict) return;
    if (inProduction && composition) {
      setComposition((prev) => (prev ? { ...prev, visualTheme: theme } : prev));
      compositionSaver.current?.schedule(composition.scenes, theme);
      setIsSavingComposition(true);
      return;
    }
    setScript((prev) => ({ ...prev, visualTheme: theme }));
  };

  const handleProducerSyncDurations = async () => {
    if (syncDurationsPending.current || producerSubmissionPending.current) return;
    if (!composition?.editable || !compositionSaver.current) {
      showToast(
        composition?.lockedReason || 'Bản dựng chưa tải xong nên chưa khớp giọng đọc được. Hãy mở lại dự án.',
        'warn'
      );
      return;
    }
    syncDurationsPending.current = true;
    setIsSyncingDurations(true);
    const saver = compositionSaver.current;
    try {
      const res = await narrationService.syncCompositionDurations(script.id, saver);
      if (compositionSaver.current !== saver) return;
      if (res && Array.isArray(res.scenes) && res.scenes.length > 0) {
        const durationMap = new Map(res.scenes.map((s) => [s.id, s.durationInFrames]));
        setScript((prev) => {
          const updatedScenes = prev.scenes.map((sc) => {
            const frames = durationMap.get(sc.id);
            return frames ? { ...sc, durationInFrames: frames } : sc;
          });
          const totalSec =
            res.totalDurationSeconds ||
            Math.round(updatedScenes.reduce((acc, sc) => acc + (sc.durationInFrames || 150), 0) / 30);
          return {
            ...prev,
            scenes: updatedScenes,
            totalDurationSeconds: totalSec,
          };
        });
      }
      if (inProduction) {
        if (!(await loadComposition(script.id))) return;
      }
      showToast('Đã khớp giọng đọc và phụ đề.', 'success');
    } catch (err: any) {
      if (compositionSaver.current !== saver) return;
      if (err?.status === 409) {
        if (await loadComposition(script.id)) {
          showToast('Bản dựng vừa thay đổi ở nơi khác nên đã tải bản mới nhất. Hãy kiểm tra rồi khớp lại.', 'warn');
        }
      } else {
        showToast(formatErrorForUser(err, 'Không khớp được giọng đọc và phụ đề. Hãy thử lại.'), 'error');
      }
    } finally {
      syncDurationsPending.current = false;
      setIsSyncingDurations(false);
    }
  };

  const updateSceneProperty = (updater: (s: SceneData) => SceneData, sceneId = selectedScene?.id): boolean => {
    if (!sceneId) return false;
    if (inProduction) {
      return editComposition((scenes) => scenes.map((sc) => (sc.id === sceneId ? updater(sc) : sc)));
    }
    if (currentRole === 'producer' && !['IN_QA', 'APPROVED', 'PUBLISHED', 'WITHDRAWN'].includes(script.videoStatus || '')) {
      setScript((prev) => ({
        ...prev,
        scenes: prev.scenes.map((sc) => (sc.id === sceneId ? updater(sc) : sc)),
      }));
      return true;
    }
    if (!canEditScript()) return false;
    const nextScenes = script.scenes.map((sc) => (sc.id === sceneId ? updater(sc) : sc));
    setScript((prev) =>
      prev.id !== script.id
        ? prev
        : { ...prev, scenes: prev.scenes.map((sc) => (sc.id === sceneId ? updater(sc) : sc)) }
    );
    sceneSaveQueue.schedule(script.id, nextScenes);
    return true;
  };

  const handleAddNewScene = async (
    typeOrTemplate: SceneData['type'] | import('../lib/templateCatalog').ResolvedTemplateItem = 'MATH_FORMULA'
  ) => {
    if (!canEditScript()) return;
    try {
      const { updatedScript, newScene } = await scriptService.addScene(script, typeOrTemplate);
      if (activeProjectIdRef.current !== script.id) return;
      setScript(updatedScript);
      setActiveSceneId(newScene.id);
      showToast(`Đã thêm cảnh "${newScene.title}".`);
    } catch (err) {
      if (activeProjectIdRef.current !== script.id) return;
      showToast(formatErrorForUser(err, 'Không thêm được cảnh. Hãy thử lại.'), 'error');
    }
  };

  const handleDeleteScene = async (sceneId: string) => {
    if (!canEditScript()) return;
    if (script.scenes.length <= 1) {
      showToast('Kịch bản cần ít nhất một cảnh.', 'warn');
      return;
    }
    try {
      const updatedScript = await scriptService.deleteScene(script, sceneId);
      if (activeProjectIdRef.current !== script.id) return;
      setScript(updatedScript);
      setActiveSceneId(updatedScript.scenes[0].id);
      showToast('Đã xóa cảnh.');
    } catch (err) {
      if (activeProjectIdRef.current !== script.id) return;
      showToast(formatErrorForUser(err, 'Không xóa được cảnh. Hãy thử lại.'), 'error');
    }
  };

  const handleUpdateSceneTitle = (sceneId: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    const source = inProduction && composition ? composition.scenes : script.scenes;
    const current = source.find((scene) => scene.id === sceneId);
    if (!current) {
      showToast('Không đổi được tên cảnh. Hãy tải lại trang.', 'error');
      return;
    }
    if (!trimmed || trimmed === current.title) return;
    if (updateSceneProperty((scene) => ({ ...scene, title: trimmed }), sceneId)) {
      showToast(`Đã đổi tên cảnh thành "${trimmed}".`);
    }
  };

  const persistSceneList = async (scenes: SceneData[], message: string, activeId?: string) => {
    try {
      const saved = await sceneSaveQueue.saveNow(script.id, scenes);
      if (activeProjectIdRef.current !== script.id) return;
      setScript((prev) => (prev.id === saved.id ? saved : prev));
      if (activeId) setActiveSceneId(sceneSaveQueue.resolveId(script.id, activeId));
      showToast(message);
    } catch (error: any) {
      if (activeProjectIdRef.current !== script.id) return;
      showToast(formatErrorForUser(error, 'Không lưu được thay đổi. Hãy thử lại.'), 'error');
    }
  };

  const handleReorderScenes = (fromIndex: number, toIndex: number) => {
    if (!canEditScript()) return;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= script.scenes.length ||
      toIndex >= script.scenes.length
    ) {
      return;
    }
    const newScenes = [...script.scenes];
    const [moved] = newScenes.splice(fromIndex, 1);
    newScenes.splice(toIndex, 0, moved);
    void persistSceneList(newScenes, `Đã di chuyển phân cảnh đến vị trí ${toIndex + 1}.`);
  };

  const handleMoveScene = (index: number, direction: 'up' | 'down') => {
    handleReorderScenes(index, direction === 'up' ? index - 1 : index + 1);
  };

  const handleDuplicateScene = (scene: SceneData) => {
    if (!canEditScript()) return;
    const duplicated: SceneData = {
      ...scene,
      id: `scene_${Date.now()}`,
      title: `${scene.title} (Bản sao)`,
    };
    const currentIdx = script.scenes.findIndex((s) => s.id === scene.id);
    const newScenes = [...script.scenes];
    newScenes.splice(currentIdx + 1, 0, duplicated);
    void persistSceneList(newScenes, 'Đã nhân bản phân cảnh.', duplicated.id);
  };

  const handleChangeDuration = (sceneId: string, seconds: number) => {
    const frames = Math.max(1, Math.round(seconds * (script.fps || 30)));
    if (inProduction) {
      editComposition((scenes) => scenes.map((sc) => (sc.id === sceneId ? { ...sc, durationInFrames: frames } : sc)));
      return;
    }
    if (!canEditScript()) return;
    const scenes = script.scenes.map((scene) =>
      scene.id === sceneId ? { ...scene, durationInFrames: frames } : scene
    );
    void persistSceneList(scenes, `Đã chỉnh thời lượng cảnh thành ${seconds} giây.`);
  };

  const handleSubmitVideoForReview = async () => {
    if (syncDurationsPending.current || producerSubmissionPending.current) return;
    const saver = compositionSaver.current;
    if (!composition?.editable || composition.projectId !== script.id || !saver) {
      showToast('Bản dựng chưa tải xong nên chưa gửi duyệt được. Hãy tải lại trang.', 'warn');
      return;
    }
    // The reviewer watches this composition in the web player: without synced narration it
    // plays no voice and shows no captions. The server refuses it too (NARRATION_NOT_SYNCED).
    const unsynced = unsyncedNarrationScenes(composition.scenes);
    if (unsynced.length > 0) {
      showToast(unsyncedNarrationMessage(unsynced), 'warn');
      return;
    }
    producerSubmissionPending.current = true;
    setIsSubmittingVideo(true);
    try {
      const updated = await reviewService.submitSavedVideoForReview(
        script.id,
        saver,
        () => compositionSaver.current === saver
      );
      if (!updated || compositionSaver.current !== saver) return;
      setScript((prev) => (prev.id === updated.id ? updated : prev));
      showToast('Đã gửi video cho Reviewer.', 'success');
    } catch (err: any) {
      if (compositionSaver.current !== saver) return;
      const scenes = err?.code === 'NARRATION_NOT_SYNCED' && Array.isArray(err?.details?.scenes) ? err.details.scenes : null;
      if (scenes && scenes.length > 0) {
        showToast(unsyncedNarrationMessage(scenes), 'warn');
        return;
      }
      showToast(formatErrorForUser(err, 'Không gửi duyệt được video. Hãy thử lại.'), 'error');
    } finally {
      producerSubmissionPending.current = false;
      setIsSubmittingVideo(false);
    }
  };

  return {
    inProduction,
    composition,
    isSavingComposition,
    isSyncingDurations,
    isSubmittingVideo,
    saveError,
    saveConflict,
    writerSaving,
    viewScript,
    selectedScene,
    isBusy,
    flushComposition,
    loadComposition,
    handleReloadScript,
    saveBeforeLeave,
    retrySave,
    handleUpdateTheme,
    handleProducerSyncDurations,
    updateSceneProperty,
    handleAddNewScene,
    handleDeleteScene,
    handleUpdateSceneTitle,
    handleReorderScenes,
    handleMoveScene,
    handleDuplicateScene,
    handleChangeDuration,
    handleSubmitVideoForReview,
  };
}
