import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getContextualTemplateSuggestion } from './suggestTemplate';
import { useActiveTemplates } from '../../../hooks/useActiveTemplates';
import { applyTemplateToExistingScene } from '../../../lib/templateCatalog';
import { countNarrationWords, estimateNarrationSeconds } from '../../../utils/narration';
import { useActionGuard } from '../../../hooks/useActionGuard';
import { useEditLease } from '../../../hooks/useEditLease';
import { STEMScript, SceneData, FeedbackComment, StemEvidence } from '../../../types/stem';
import {
  projectService,
  reviewService,
  narrationService,
  groupCommentsWithReplies,
} from '../../../services';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import { notifyError } from '../../../lib/toast';
import { useStemTarget } from '../../stem/useStemTarget';
import type { StemBriefHandle } from '../../stem/StemBriefPanel';

export interface UseWriterStudioParams {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  handleDeleteScene: (sceneId: string) => void;
  workspaceReadOnly?: boolean;
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
}

export function useWriterStudio({
  script,
  setScript,
  selectedScene,
  updateSceneProperty,
  handleDeleteScene,
  workspaceReadOnly = false,
  showToast,
}: UseWriterStudioParams) {
  const [activeStudioTab, setActiveStudioTab] = useState<'SCENES' | 'STEM_BRIEF' | 'SPLIT'>('SCENES');
  const [briefEvidenceScenes, setBriefEvidenceScenes] = useState<string[]>([]);

  const { target: stemTarget, error: stemTargetError } = useStemTarget(
    script.id,
    script.currentVersionNo ?? script.version
  );
  const isStemUnavailable = Boolean((stemTargetError as any)?.status === 404);
  const stemPanel = React.useRef<StemBriefHandle>(null);
  const [stemSubmitError, setStemSubmitError] = useState<unknown>(null);

  const onEvidenceChange = useCallback(
    (items: StemEvidence[]) =>
      setBriefEvidenceScenes(items.map((e) => e.sceneId).filter((id): id is string => Boolean(id))),
    []
  );

  const handleDeleteSceneWithStemCheck = (sceneId: string) => {
    if (briefEvidenceScenes.includes(sceneId)) {
      const ok = window.confirm(
        'Cảnh này có liên kết với minh chứng STEM. Xóa cảnh sẽ giữ minh chứng ở trạng thái cảnh báo mồ côi (orphan finding TECH-EVIDENCE) và không cascade xóa ngầm. Bạn có chắc muốn xóa cảnh này không?'
      );
      if (!ok) return;
    }
    handleDeleteScene(sceneId);
  };

  const [draggedSceneIdx, setDraggedSceneIdx] = useState<number | null>(null);
  const [dragOverSceneIdx, setDragOverSceneIdx] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const mutations = useActionGuard();
  const activeProject = React.useRef(script.id);
  activeProject.current = script.id;

  const [rejectionNote, setRejectionNote] = useState<string | null>(script.reviewNote || null);
  const [rejectionVersion, setRejectionVersion] = useState<number | null>(null);
  const currentAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const speechRequest = React.useRef(0);
  const speechActive = React.useRef(false);
  const speechUrl = React.useRef<string | null>(null);

  const stopSpeech = useCallback(() => {
    speechRequest.current++;
    speechActive.current = false;
    if (currentAudioRef.current) {
      currentAudioRef.current.onended = null;
      currentAudioRef.current.onerror = null;
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    if (speechUrl.current) URL.revokeObjectURL(speechUrl.current);
    speechUrl.current = null;
    window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    stopSpeech();
    setIsSpeaking(false);
    return stopSpeech;
  }, [script.id, selectedScene?.id, stopSpeech]);

  const [comments, setComments] = useState<FeedbackComment[]>([]);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [commentsError, setCommentsError] = useState('');

  const fetchComments = useCallback(async () => {
    try {
      const cms = await reviewService.getComments(script.id);
      if (activeProject.current !== script.id) return;
      setComments(cms);
      setCommentsError('');
    } catch (error: any) {
      if (activeProject.current === script.id) {
        const msg = error.message || 'Không tải được góp ý của Reviewer.';
        setCommentsError(msg);
        notifyError(error, 'Không tải được góp ý của Reviewer.');
      }
    }
  }, [script.id]);

  useEffect(() => {
    setComments([]);
    setCommentsError('');
    void fetchComments();
  }, [fetchComments]);

  const groupedComments = useMemo(() => groupCommentsWithReplies(comments), [comments]);
  const sceneComments = useMemo(
    () => groupedComments.filter((c) => c.sceneId === selectedScene?.id),
    [groupedComments, selectedScene?.id]
  );

  const resolveNote = mutations.wrap(async (id: string) => {
    const projectId = script.id;
    try {
      const saved = await reviewService.resolveComment(projectId, id);
      if (activeProject.current === projectId) {
        setComments((rows) => rows.map((row) => (row.id === id ? { ...row, ...saved } : row)));
      }
    } catch (error: any) {
      showToast(error.message || 'Chưa giải quyết được góp ý.', 'warn');
    }
  });

  const handleSendReply = mutations.wrap(async (commentId: string) => {
    const projectId = script.id;
    if (!replyInput.trim()) return;
    setSubmittingReply(true);
    try {
      const replied = await reviewService.replyComment(commentId, replyInput.trim());
      if (activeProject.current !== projectId) return;
      setComments((prev) => [...prev, replied]);
      setReplyInput('');
      setReplyingToId(null);
      showToast('Đã gửi phản hồi cho Reviewer.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Không gửi được phản hồi.', 'warn');
    } finally {
      setSubmittingReply(false);
    }
  });

  useEffect(() => {
    setRejectionNote(script.reviewNote || null);
    setRejectionVersion(null);
    if (script.scriptStatus === 'CHANGE_REQUESTED') {
      if (script.reviewNote) {
        setRejectionNote(script.reviewNote);
      }
      reviewService
        .getReviewHistory(script.id)
        .then((history) => {
          if (activeProject.current !== script.id) return;
          if (Array.isArray(history) && history.length > 0) {
            const rejectEntry = history.find((h) => h.action === 'REJECT');
            if (rejectEntry?.note) {
              setRejectionNote(rejectEntry.note);
              if (rejectEntry.scriptVersionNo) {
                setRejectionVersion(rejectEntry.scriptVersionNo);
              }
              return;
            }
          }
          return projectService.getVersions(script.id).then((versions) => {
            if (activeProject.current !== script.id) return;
            if (Array.isArray(versions) && versions.length > 0) {
              const verWithNote =
                versions.find((v: any) => v.status === 'CHANGE_REQUESTED' && v.reviewNote) ||
                versions.find((v: any) => v.reviewNote) ||
                versions[0];
              if (verWithNote?.reviewNote) {
                setRejectionNote(verWithNote.reviewNote);
                setRejectionVersion(verWithNote.versionNo);
              }
            }
          });
        })
        .catch(() => {});
    }
  }, [script.id, script.scriptStatus, script.reviewNote]);

  const fallbackSpeechSynthesis = (text: string) => {
    if (!('speechSynthesis' in window)) {
      showToast('Trình duyệt chưa hỗ trợ nghe thử lời thoại này.', 'warn');
      setIsSpeaking(false);
      speechActive.current = false;
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    const request = speechRequest.current;
    const finish = () => {
      if (request === speechRequest.current) {
        speechActive.current = false;
        setIsSpeaking(false);
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    setIsSpeaking(true);
    showToast('Nghe thử bằng giọng của trình duyệt; giọng video được tạo khi kết xuất.', 'info');
    window.speechSynthesis.speak(utterance);
  };

  const handlePlayTts = async (text: string) => {
    if (!text?.trim()) {
      showToast('Chưa có lời thoại để nghe thử.', 'warn');
      return;
    }
    if (speechActive.current) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }

    speechActive.current = true;
    const request = ++speechRequest.current;
    setIsSpeaking(true);
    try {
      const audioUrl = await narrationService.getTtsPreview(script.id, text, selectedScene?.id);
      if (request !== speechRequest.current) {
        URL.revokeObjectURL(audioUrl);
        return;
      }
      speechUrl.current = audioUrl;
      const audio = new Audio(audioUrl);
      currentAudioRef.current = audio;
      audio.onended = () => {
        if (request !== speechRequest.current) return;
        stopSpeech();
        setIsSpeaking(false);
      };
      audio.onerror = () => {
        if (request !== speechRequest.current) return;
        URL.revokeObjectURL(audioUrl);
        speechUrl.current = null;
        currentAudioRef.current = null;
        fallbackSpeechSynthesis(text);
      };
      await audio.play();
      if (request !== speechRequest.current) return;
      showToast('Đang phát giọng đọc TTS trực tiếp từ máy chủ...', 'info');
    } catch {
      if (request !== speechRequest.current) return;
      if (speechUrl.current) URL.revokeObjectURL(speechUrl.current);
      speechUrl.current = null;
      fallbackSpeechSynthesis(text);
    }
  };

  const handleApplySuggestedTemplate = (
    suggestion: NonNullable<ReturnType<typeof getContextualTemplateSuggestion>> & {
      activeTemplate?: import('../../../lib/templateCatalog').ResolvedTemplateItem;
    }
  ) => {
    if (suggestion.activeTemplate) {
      const tpl = suggestion.activeTemplate;
      updateSceneProperty((scene: SceneData) => {
        const applied = applyTemplateToExistingScene(scene, tpl);
        return {
          ...applied,
          ...suggestion.defaultProps,
          ...tpl.defaultProps,
          id: scene.id,
          type: tpl.sceneType,
          narration: scene.narration || applied.narration,
        } as SceneData;
      });
      showToast(`✨ Đã đổi phân cảnh sang mẫu [${tpl.name}] theo cấu hình đang bật!`, 'success');
      return;
    }
    updateSceneProperty(({ visualPlan, ...scene }: SceneData) => ({
      ...scene,
      type: suggestion.type,
      ...suggestion.defaultProps,
    }));
    showToast(`✨ Đã đổi phân cảnh sang mẫu [${suggestion.title}] theo phong cách Google Vids!`, 'success');
  };

  const handleAutoFitDuration = (narrationText: string) => {
    const words = countNarrationWords(narrationText);
    const estSeconds = estimateNarrationSeconds(words, 4);
    updateSceneProperty((s) => ({
      ...s,
      durationInFrames: estSeconds * 30,
    }));
    showToast(
      `Đã đặt thời lượng ước tính ${estSeconds}s theo số từ. Dùng Khớp Thời Lượng Giọng Đọc để đo bằng TTS.`,
      'info'
    );
  };

  const [isSyncingDurations, setIsSyncingDurations] = useState(false);

  const handleSyncDurationsWithBackend = mutations.wrap(async () => {
    if (isSyncingDurations) return;
    const projectId = script.id;
    setIsSyncingDurations(true);
    try {
      const savedDraft = await sceneSaveQueue.saveNow(script.id, script.scenes);
      const latestRevision =
        typeof savedDraft?.draftRevision === 'number'
          ? savedDraft.draftRevision
          : sceneSaveQueue.getDraftRevision(script.id) ?? script.draftRevision;
      if (
        typeof savedDraft?.draftRevision === 'number' &&
        savedDraft.draftRevision !== script.draftRevision &&
        activeProject.current === projectId
      ) {
        setScript((prev) =>
          prev.id === projectId ? { ...prev, draftRevision: savedDraft.draftRevision } : prev
        );
      }
      const res = await narrationService.syncDurations(script.id, latestRevision);
      if (activeProject.current !== projectId) return;
      if (res && Array.isArray(res.scenes) && res.scenes.length > 0) {
        const durationMap = new Map(res.scenes.map((s) => [s.id, s.durationInFrames]));
        setScript((prev) => {
          if (prev.id !== projectId) return prev;
          const updatedScenes = prev.scenes.map((sc) => {
            const frames = durationMap.get(sc.id);
            return frames ? { ...sc, durationInFrames: frames } : sc;
          });
          const totalSec =
            res.totalDurationSeconds ||
            Math.round(updatedScenes.reduce((acc, sc) => acc + (sc.durationInFrames || 150), 0) / 30);
          return {
            ...prev,
            draftRevision: typeof res.revision === 'number' ? res.revision : prev.draftRevision,
            scenes: updatedScenes,
            totalDurationSeconds: totalSec,
          };
        });
        if (typeof res.revision === 'number') {
          sceneSaveQueue.setDraftRevision(projectId, res.revision);
        }
        showToast(`⚡ Đã đồng bộ thời lượng chuẩn theo giọng đọc Whisper (${res.totalDurationSeconds}s)!`, 'success');
      } else {
        throw new Error('Máy chủ chưa trả về thời lượng hợp lệ. Thời lượng hiện tại được giữ nguyên.');
      }
    } catch (err: any) {
      if (err?.status === 409) {
        showToast('Bản nháp vừa được lưu ở nơi khác. Vui lòng tải lại bản mới nhất trước khi đồng bộ.', 'warn');
      } else {
        showToast(err?.message || 'Chưa đồng bộ được giọng đọc. Thời lượng hiện tại được giữ nguyên.', 'warn');
      }
    } finally {
      setIsSyncingDurations(false);
    }
  });

  const wordsCount = countNarrationWords(selectedScene?.narration);
  const estimatedReadSec = wordsCount > 0 ? (wordsCount / 2.5).toFixed(1) : '0';
  const currentSceneSec = (((selectedScene?.durationInFrames) || 150) / 30).toFixed(1);
  const recommendedSec = estimateNarrationSeconds(wordsCount, 4);
  const isPacingTight = wordsCount > 0 && Number(currentSceneSec) < Number(estimatedReadSec) + 0.5;

  const statusAllowsEdit =
    !workspaceReadOnly &&
    ['DRAFT', 'CHANGE_REQUESTED'].includes(script.scriptStatus) &&
    !['IN_QA', 'APPROVED', 'PUBLISHED', 'WITHDRAWN'].includes(script.videoStatus || '');
  const lease = useEditLease(script.id, 'script-draft', statusAllowsEdit && Boolean(script.id));
  const canEdit = statusAllowsEdit && lease.canEdit;
  const { templates: activeCatalogTemplates } = useActiveTemplates(canEdit);

  const rawSuggestedTemplate = selectedScene
    ? getContextualTemplateSuggestion(selectedScene.narration || '', selectedScene.type, script.gradeLevel)
    : null;
  const matchedActiveTemplate = rawSuggestedTemplate
    ? activeCatalogTemplates.find((tpl) => tpl.sceneType === rawSuggestedTemplate.type) ?? null
    : null;
  const suggestedTemplate =
    rawSuggestedTemplate && matchedActiveTemplate
      ? {
          ...rawSuggestedTemplate,
          title: matchedActiveTemplate.name,
          activeTemplate: matchedActiveTemplate,
        }
      : null;

  return {
    activeStudioTab,
    setActiveStudioTab,
    stemTarget,
    stemTargetError,
    isStemUnavailable,
    stemPanel,
    stemSubmitError,
    setStemSubmitError,
    onEvidenceChange,
    handleDeleteSceneWithStemCheck,
    draggedSceneIdx,
    setDraggedSceneIdx,
    dragOverSceneIdx,
    setDragOverSceneIdx,
    isSpeaking,
    isSubmitting,
    setIsSubmitting,
    mutations,
    activeProject,
    rejectionNote,
    rejectionVersion,
    comments,
    commentsError,
    fetchComments,
    sceneComments,
    replyingToId,
    setReplyingToId,
    replyInput,
    setReplyInput,
    submittingReply,
    resolveNote,
    handleSendReply,
    handlePlayTts,
    handleApplySuggestedTemplate,
    handleAutoFitDuration,
    isSyncingDurations,
    handleSyncDurationsWithBackend,
    wordsCount,
    estimatedReadSec,
    currentSceneSec,
    recommendedSec,
    isPacingTight,
    suggestedTemplate,
    statusAllowsEdit,
    lease,
    canEdit,
  };
}
