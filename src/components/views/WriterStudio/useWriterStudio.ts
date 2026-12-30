import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { formatErrorForUser } from '../../../lib/errorMessages';
import { formatDuration } from '../../../utils/fileInfo';
import { getContextualTemplateSuggestion } from './suggestTemplate';
import { useActiveTemplates } from '../../../hooks/useActiveTemplates';
import { applyTemplateToExistingScene } from '../../../lib/templateCatalog';
import { formatTemplateDisplayName } from '../../../lib/sceneTypeLabels';
import { WORDS_PER_SECOND, countNarrationWords, estimateNarrationSeconds } from '../../../utils/narration';
import { confirmAction } from '../../ui/confirm';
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
import { notifyError, type AppToastType } from '../../../lib/toast';
import { useStemTarget } from '../../stem/useStemTarget';
import type { StemBriefHandle } from '../../stem/StemBriefPanel';

export interface UseWriterStudioParams {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any, sceneId?: string) => void;
  handleDeleteScene: (sceneId: string) => void;
  workspaceReadOnly?: boolean;
  showToast: (message: string, type?: AppToastType) => void;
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

  const handleDeleteSceneWithStemCheck = async (sceneId: string) => {
    if (briefEvidenceScenes.includes(sceneId) && !(await confirmAction({
      title: 'Xóa cảnh đang làm minh chứng STEM?',
      message: 'Minh chứng vẫn còn trong hồ sơ STEM nhưng không trỏ tới cảnh nào. Bạn sẽ phải chọn cảnh khác cho minh chứng đó.',
      confirmLabel: 'Xóa cảnh', danger: true,
    }))) return;
    handleDeleteScene(sceneId);
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const mutations = useActionGuard();
  const activeProject = React.useRef(script.id);
  activeProject.current = script.id;

  const [rejectionNote, setRejectionNote] = useState<string | null>(script.reviewNote || null);
  const [rejectionVersion, setRejectionVersion] = useState<number | null>(null);
  const [loadingRejectionNote, setLoadingRejectionNote] = useState<boolean>(
    () => script.scriptStatus === 'CHANGE_REQUESTED' && !script.reviewNote
  );

  const [comments, setComments] = useState<FeedbackComment[]>([]);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  useEffect(() => { setReplyFile(null); }, [replyingToId]);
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
        const msg = error.message || 'Không tải được nhận xét của Reviewer. Hãy tải lại trang.';
        setCommentsError(msg);
        notifyError(error, 'Không tải được nhận xét của Reviewer. Hãy tải lại trang.');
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
      showToast(formatErrorForUser(error, 'Không đánh dấu được nhận xét. Hãy thử lại.'), 'error');
    }
  });

  const handleSendReply = mutations.wrap(async (commentId: string) => {
    const projectId = script.id;
    if (!replyInput.trim()) return;
    setSubmittingReply(true);
    try {
      const replied = await reviewService.replyComment(commentId, replyInput.trim(), replyFile);
      if (activeProject.current !== projectId) return;
      setComments((prev) => [...prev, replied]);
      setReplyInput('');
      setReplyingToId(null);
      showToast('Đã gửi trả lời.', 'success');
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không gửi được trả lời. Nội dung vẫn còn, hãy thử lại.'), 'error');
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
        setLoadingRejectionNote(false);
        return;
      }
      setLoadingRejectionNote(true);
      reviewService
        .getReviewHistory(script.id)
        .then((history) => {
          if (activeProject.current !== script.id) return;
          if (Array.isArray(history) && history.length > 0) {
            const rejectEntry = history.find(
              (h) => h.action === 'REJECT' && (!h.targetType || h.targetType === 'SCRIPT')
            );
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
        .catch(() => {})
        .finally(() => {
          if (activeProject.current === script.id) setLoadingRejectionNote(false);
        });
    } else {
      setLoadingRejectionNote(false);
    }
  }, [script.id, script.scriptStatus, script.reviewNote]);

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
      showToast(`Đã đổi cảnh sang mẫu "${formatTemplateDisplayName(tpl.name, tpl.sceneType)}".`, 'success');
      return;
    }
    updateSceneProperty(({ visualPlan, ...scene }: SceneData) => ({
      ...scene,
      type: suggestion.type,
      ...suggestion.defaultProps,
    }));
    showToast(`Đã đổi cảnh sang mẫu "${suggestion.title}".`, 'success');
  };

  const handleAutoFitDuration = (narrationText: string) => {
    const words = countNarrationWords(narrationText);
    const estSeconds = estimateNarrationSeconds(words, 4);
    updateSceneProperty((s) => ({
      ...s,
      durationInFrames: estSeconds * 30,
    }));
    showToast(
      `Đã đặt cảnh dài ${estSeconds} giây theo số từ.`,
      'success'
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
        showToast(`Đã khớp thời lượng các cảnh theo giọng đọc. Cả video dài ${formatDuration(res.totalDurationSeconds)}.`, 'success');
      } else {
        throw new Error('Máy chủ chưa trả về thời lượng hợp lệ. Thời lượng hiện tại được giữ nguyên.');
      }
    } catch (err: any) {
      if (err?.status === 409) {
        showToast('Bản nháp vừa được lưu ở nơi khác. Hãy tải bản mới nhất rồi khớp lại.', 'warn');
      } else {
        showToast(formatErrorForUser(err, 'Không khớp được thời lượng. Thời lượng cũ vẫn giữ nguyên, hãy thử lại.'), 'error');
      }
    } finally {
      setIsSyncingDurations(false);
    }
  });

  const wordsCount = countNarrationWords(selectedScene?.narration);
  const estimatedReadSec = wordsCount > 0 ? (wordsCount / WORDS_PER_SECOND).toFixed(1) : '0';
  const currentSceneSec = (((selectedScene?.durationInFrames) || 150) / 30).toFixed(1);
  const recommendedSec = estimateNarrationSeconds(wordsCount, 4);
  const isPacingTight = wordsCount > 0 && Number(currentSceneSec) < wordsCount / WORDS_PER_SECOND + 0.5;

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
          title: formatTemplateDisplayName(matchedActiveTemplate.name, matchedActiveTemplate.sceneType),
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
    isSubmitting,
    setIsSubmitting,
    mutations,
    activeProject,
    rejectionNote,
    rejectionVersion,
    loadingRejectionNote,
    comments,
    commentsError,
    fetchComments,
    sceneComments,
    replyingToId,
    setReplyingToId,
    replyInput,
    setReplyInput,
    replyFile,
    setReplyFile,
    submittingReply,
    resolveNote,
    handleSendReply,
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
