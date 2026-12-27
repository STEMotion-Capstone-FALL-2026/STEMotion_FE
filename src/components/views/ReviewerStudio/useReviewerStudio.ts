import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { STEMScript, SceneData, FeedbackComment, StemAssessment, StemChangeTarget } from '../../../types/stem';
import { useStemTarget } from '../../stem/useStemTarget';
import { stemMutationKey, hasActiveReviewerSeat, stemError } from '../../../services/stemClient';
import { scriptService } from '../../../services/scriptService';
import { authService } from '../../../services';
import { renderService } from '../../../services/renderService';
import { formatErrorForUser } from '../../../lib/errorMessages';
import { notifyError, type AppToastType } from '../../../lib/toast';
import {
  reviewService,
  QaReport,
  ReviewQueueItem,
  compositionService,
  type Composition,
  groupCommentsWithReplies,
  projectService,
} from '../../../services';
import { useRenderProgress } from '../../../hooks/useRenderProgress';
import { useStemOverlay } from '../../stem/useStemOverlay';

export interface UseReviewerStudioParams {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  reviewerMode: 'script' | 'video';
  setReviewerMode: (mode: 'script' | 'video') => void;
  selectedScene: SceneData;
  setActiveSceneId: (id: string) => void;
  comments: FeedbackComment[];
  onCommentsChange?: React.Dispatch<React.SetStateAction<FeedbackComment[]>>;
  showToast: (message: string, type?: AppToastType) => void;
}


/** One QA failure from a QA_FAILED refusal, as the user reads it. */
export interface QaRefusalFinding {
  message: string;
  suggestion?: string | null;
}

export function qaRefusalFindings(error: unknown): QaRefusalFinding[] {
  const findings = (error as { details?: { findings?: unknown } } | null)?.details?.findings;
  if (!Array.isArray(findings)) return [];
  return findings
    .filter((f): f is { message: string; suggestion?: string | null } => typeof f?.message === 'string' && f.message.trim() !== '')
    .map((f) => ({ message: f.message, suggestion: typeof f.suggestion === 'string' ? f.suggestion : null }));
}

export function useReviewerStudio({
  script,
  setScript,
  reviewerMode,
  setReviewerMode,
  selectedScene,
  setActiveSceneId,
  comments,
  onCommentsChange,
  showToast,
}: UseReviewerStudioParams) {
  const [decisionPending, setDecisionPending] = useState(false);
  const decisionPendingRef = useRef(false);
  const [compareOpen, setCompareOpen] = useState(false);
  /** Finished files of this clip; null until known. Comparing needs two. */
  const [finishedRenders, setFinishedRenders] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [qaReport, setQaReport] = useState<QaReport | null>(null);
  /** QA failures the server gave when it refused a video approval (code QA_FAILED). */
  const [qaRefusal, setQaRefusal] = useState<QaRefusalFinding[] | null>(null);
  const [qaError, setQaError] = useState('');
  const [loadingQa, setLoadingQa] = useState(false);
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [queueItems, setQueueItems] = useState<ReviewQueueItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [queueError, setQueueError] = useState('');
  const queueRequest = useRef(0);
  const [localComments, setLocalComments] = useState<FeedbackComment[]>(comments || []);
  const activeProject = useRef(script.id);
  activeProject.current = script.id;
  React.useLayoutEffect(() => {
    activeProject.current = script.id;
    return () => { activeProject.current = ''; };
  }, [script.id]);

  const [composition, setComposition] = useState<Composition | null>(null);
  const [loadingComposition, setLoadingComposition] = useState(false);
  const [compositionError, setCompositionError] = useState<string | null>(null);
  const compositionRequest = useRef(0);
  const [videoPlayerSource, setVideoPlayerSource] = useState<'mp4' | 'web'>(script.videoUrl ? 'mp4' : 'web');
  const [currentSec, setCurrentSec] = useState(0);
  const [seekTimestampSec, setSeekTimestampSec] = useState<number | null>(null);
  const [mp4Ready, setMp4Ready] = useState(false);

  const hasStaleMp4 = useMemo(
    () =>
      Boolean(script.videoUrl) &&
      (qaReport?.findings || []).some((f) => f.check === 'RENDER_FRESHNESS'),
    [script.videoUrl, qaReport]
  );
  const hasCurrentMp4 = Boolean(script.videoUrl) && !hasStaleMp4;

  function selectPlayer(source: 'mp4' | 'web') {
    setVideoPlayerSource(source);
    setCurrentSec(0);
    setMp4Ready(false);
    setSeekTimestampSec(null);
  }

  useEffect(() => {
    selectPlayer(hasCurrentMp4 ? 'mp4' : 'web');
  }, [script.id, script.videoUrl, hasCurrentMp4]);

  const fetchComposition = useCallback(async () => {
    const request = ++compositionRequest.current;
    setCurrentSec(0);
    setLoadingComposition(true);
    setComposition(null);
    setCompositionError(null);
    try {
      const comp = await compositionService.get(script.id);
      if (request !== compositionRequest.current) return;
      if (comp.projectId !== script.id || !comp.scenes?.length) {
        throw new Error('Composition unavailable');
      }
      setComposition(comp);
    } catch {
      if (request !== compositionRequest.current) return;
      setComposition(null);
      const msg = 'Không tải được bản dựng. Hãy thử lại trước khi duyệt video.';
      setCompositionError(msg);
      notifyError(msg);
    } finally {
      if (request === compositionRequest.current) setLoadingComposition(false);
    }
  }, [script.id]);

  useEffect(() => {
    if (reviewerMode === 'video') {
      void fetchComposition();
    }
    return () => { compositionRequest.current++; };
  }, [reviewerMode, fetchComposition]);

  const mp4Ref = useRef<HTMLVideoElement>(null);
  const clearSeek = useCallback(() => setSeekTimestampSec(null), [setSeekTimestampSec]);
  const seekToComment = (seconds: number) => {
    const video = mp4Ref.current;
    if (video) {
      video.pause();
      video.currentTime = seconds;
      setCurrentSec(seconds);
      clearSeek();
    } else {
      setSeekTimestampSec(seconds);
    }
  };

  const reviewScript = useMemo<STEMScript | null>(() => {
    if (composition?.projectId === script.id && composition.scenes?.length > 0) {
      return {
        ...script,
        scenes: composition.scenes,
        visualTheme: composition.visualTheme || (script as any).visualTheme,
        totalDurationSeconds: Math.round(
          composition.scenes.reduce((acc, s) => acc + (s.durationInFrames || 150), 0) / (script.fps || 30)
        ),
      };
    }
    return null;
  }, [script, composition]);

  const videoApprovalBlocked = loadingComposition || !reviewScript;
  const canPinComment = !loadingComposition && (hasCurrentMp4 && videoPlayerSource === 'mp4' ? mp4Ready : Boolean(reviewScript));

  const { status: bgRenderStatus, error: bgRenderError, retry: retryRenderProgress } = useRenderProgress(
    script.id,
    script.videoStatus === 'APPROVED' && !hasCurrentMp4,
    (videoUrl) => {
      setScript((prev) => (prev.id === script.id ? { ...prev, videoUrl } : prev));
      void fetchQaReport();
      showToast('Đã kết xuất xong video.', 'success');
    },
    false,
    {
      matchJob: (job) =>
        (composition?.scriptVersionNo == null ||
          job.scriptVersionNo == null ||
          job.scriptVersionNo === composition.scriptVersionNo) &&
        (composition?.revision == null ||
          job.compositionRevision == null ||
          job.compositionRevision === composition.revision),
    }
  );

  useEffect(() => {
    setFinishedRenders(null);
    if (reviewerMode !== 'video' || script.videoStatus !== 'IN_QA') return;
    let current = true;
    renderService.getHistory(script.id)
      .then((jobs) => { if (current) setFinishedRenders(jobs.filter((job) => job.status === 'COMPLETED' && job.videoUrl).length); })
      .catch(() => { /* The dialog reads the list again and says what went wrong. */ });
    return () => { current = false; };
  }, [reviewerMode, script.id, script.videoStatus, script.videoUrl]);

  const groupedComments = useMemo(() => groupCommentsWithReplies(localComments), [localComments]);
  const sceneComments = useMemo(
    () => groupedComments.filter((c) => c.sceneId === selectedScene?.id),
    [groupedComments, selectedScene?.id]
  );
  const timelineComments = useMemo(() => groupedComments.filter((c) => !c.sceneId), [groupedComments]);

  const [sceneDrafts, setSceneDrafts] = useState<Record<string, string>>({});
  const sceneId = selectedScene?.id ?? '';
  const sceneCommentInput = sceneDrafts[sceneId] ?? '';
  /** Kept with the scene it was chosen for, like the draft text. */
  const [sceneFiles, setSceneFiles] = useState<Record<string, File | null>>({});
  const sceneFile = sceneFiles[sceneId] ?? null;
  const setSceneFile = (file: File | null) => setSceneFiles((files) => ({ ...files, [sceneId]: file }));
  const [submittingSceneComment, setSubmittingSceneComment] = useState(false);
  const sceneCommentPending = useRef(false);

  const handleAddSceneComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sceneCommentInput.trim() || sceneCommentPending.current) return;
    sceneCommentPending.current = true;
    const projectId = script.id;
    setSubmittingSceneComment(true);
    try {
      const added = await reviewService.addComment(script.id, {
        content: sceneCommentInput.trim(),
        sceneId,
        timestampSec: 0,
        status: 'OPEN',
        author: 'Reviewer',
        avatar: 'RV',
        role: 'Reviewer',
        createdAt: 'Vừa xong',
      }, sceneFile);
      if (activeProject.current !== projectId) return;
      setSceneFiles((files) => (files[sceneId] === sceneFile ? { ...files, [sceneId]: null } : files));
      setLocalComments((prev) => [...prev, added]);
      onCommentsChange?.((prev) => [...prev, added]);
      setSceneDrafts((drafts) => {
        if (drafts[sceneId] !== sceneCommentInput) return drafts;
        const next = { ...drafts };
        delete next[sceneId];
        return next;
      });
      showToast('Đã thêm nhận xét.', 'success');
    } catch (err: any) {
      if (activeProject.current === projectId) showToast(formatErrorForUser(err, 'Không gửi được nhận xét. Nội dung vẫn còn, hãy thử lại.'), 'error');
    } finally {
      sceneCommentPending.current = false;
      setSubmittingSceneComment(false);
    }
  };

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  useEffect(() => { setReplyFile(null); }, [replyingToId]);
  const [submittingReply, setSubmittingReply] = useState(false);
  const replyPending = useRef(false);

  const handleSendReply = async (commentId: string) => {
    if (!replyInput.trim() || replyPending.current) return;
    replyPending.current = true;
    const projectId = script.id;
    setSubmittingReply(true);
    try {
      const replied = await reviewService.replyComment(commentId, replyInput.trim(), replyFile);
      if (activeProject.current !== projectId) return;
      setLocalComments((prev) => [...prev, replied]);
      onCommentsChange?.((prev) => [...prev, replied]);
      setReplyInput('');
      setReplyingToId(null);
      showToast('Đã gửi trả lời.', 'success');
    } catch (err: any) {
      if (activeProject.current === projectId) showToast(formatErrorForUser(err, 'Không gửi được trả lời. Nội dung vẫn còn, hãy thử lại.'), 'error');
    } finally {
      replyPending.current = false;
      setSubmittingReply(false);
    }
  };

  useEffect(() => {
    setLocalComments(comments || []);
  }, [comments]);

  const fetchQaReport = async () => {
    const projectId = script.id;
    setLoadingQa(true);
    try {
      const rep = await reviewService.getQaReport(script.id);
      if (activeProject.current !== projectId) return;
      setQaReport(rep);
      setQaError('');
    } catch (error: any) {
      if (activeProject.current === projectId) {
        setQaReport(null);
        const msg = formatErrorForUser(error, 'Không tải được kết quả kiểm tra tự động. Hãy bấm "Kiểm tra lại".');
        setQaError(msg);
        notifyError(error, 'Không tải được kết quả kiểm tra tự động. Hãy bấm "Kiểm tra lại".');
      }
    } finally {
      if (activeProject.current === projectId) setLoadingQa(false);
    }
  };

  useEffect(() => {
    setQaReport(null);
    setQaError('');
    setQaRefusal(null);
    void fetchQaReport();
  }, [script.id, script.videoStatus]);

  const handleOpenQueue = async () => {
    const request = ++queueRequest.current;
    setShowQueueModal(true);
    setLoadingQueue(true);
    try {
      const items = await reviewService.getReviewQueue();
      if (request !== queueRequest.current) return;
      setQueueItems(items);
      setQueueError('');
    } catch (err: any) {
      if (request === queueRequest.current) {
        const msg = err.message || 'Không tải được danh sách chờ duyệt. Hãy thử lại.';
        setQueueError(msg);
        notifyError(err, 'Không tải được danh sách chờ duyệt. Hãy thử lại.');
      }
    } finally {
      if (request === queueRequest.current) setLoadingQueue(false);
    }
  };

  const handleResolveComment = async (commentId: string) => {
    const projectId = script.id;
    try {
      const saved = await reviewService.resolveComment(script.id, commentId);
      if (activeProject.current !== projectId) return;
      showToast('Đã đánh dấu nhận xét là đã sửa.', 'success');
      setLocalComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, ...saved } : c)));
      onCommentsChange?.((prev) => prev.map((c) => (c.id === commentId ? { ...c, ...saved } : c)));
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không đánh dấu được nhận xét. Hãy thử lại.'), 'error');
    }
  };

  const handleReopenComment = async (commentId: string) => {
    const projectId = script.id;
    try {
      const saved = await reviewService.reopenComment(commentId);
      if (activeProject.current !== projectId) return;
      showToast('Đã mở lại nhận xét.', 'success');
      setLocalComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, ...saved } : c)));
      onCommentsChange?.((prev) => prev.map((c) => (c.id === commentId ? { ...c, ...saved } : c)));
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không mở lại được nhận xét. Hãy thử lại.'), 'error');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const projectId = script.id;
    try {
      await reviewService.deleteComment(commentId);
      if (activeProject.current !== projectId) return;
      showToast('Đã xóa nhận xét.', 'success');
      setLocalComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentsChange?.((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không xóa được nhận xét. Hãy thử lại.'), 'error');
    }
  };

  const isVideoReadyForReview =
    script.videoStatus === 'IN_QA' ||
    script.videoStatus === 'APPROVED' ||
    script.videoStatus === 'PUBLISHED' ||
    script.videoStatus === 'WITHDRAWN';

  useEffect(() => {
    if (reviewerMode === 'video' && !isVideoReadyForReview) {
      setReviewerMode('script');
    }
  }, [reviewerMode, isVideoReadyForReview, setReviewerMode]);

  const [isStemRubricOpen, setIsStemRubricOpen] = useState(false);
  const [stemAssessment, setStemAssessment] = useState<StemAssessment | null>(null);
  const [isReviewerActive, setIsReviewerActive] = useState(false);
  const [isStrictMode, setIsStrictMode] = useState(false);
  const { target: stemTarget, error: stemTargetError } = useStemTarget(script.id, script.currentVersionNo ?? script.version);
  const stemOverlay = useStemOverlay(script.id, stemTarget?.versionId, script.draftRevision);
  const isStemUnavailable = Boolean((stemTargetError as any)?.status === 404);
  const [stemDecisionError, setStemDecisionError] = useState<unknown>(null);
  const [staleFingerprintError, setStaleFingerprintError] = useState<unknown>(null);
  const [staleNoticeDismissed, setStaleNoticeDismissed] = useState(false);
  const [isReloadingLatest, setIsReloadingLatest] = useState(false);
  const reloadingLatestRef = useRef(false);
  const reloadLatestSeqRef = useRef(0);
  const [staleReloadError, setStaleReloadError] = useState<string | null>(null);
  const [stemRubricRefreshKey, setStemRubricRefreshKey] = useState(0);
  const [preservedRationales, setPreservedRationales] = useState<Record<string, string> | null>(null);
  const [recheckAfterReloadNotice, setRecheckAfterReloadNotice] = useState(false);
  const [attachAssessment, setAttachAssessment] = useState(false);
  const reviewRetry = useRef<{ payload: string; target: StemChangeTarget } | null>(null);
  const approvalRetry = useRef<{ payload: string; key: string } | null>(null);

  useEffect(() => {
    reloadLatestSeqRef.current += 1;
    reloadingLatestRef.current = false;
    setIsReloadingLatest(false);
    setStaleFingerprintError(null);
    setStaleNoticeDismissed(false);
    setStaleReloadError(null);
    setPreservedRationales(null);
    setRecheckAfterReloadNotice(false);
  }, [script.id, reviewerMode]);

  useEffect(() => {
    let current = true;
    setIsReviewerActive(false);
    setStemAssessment(null);
    setAttachAssessment(false);
    setStemDecisionError(null);
    setIsStrictMode(false);
    const user = authService.getCurrentUser();
    if (stemTarget?.workspaceId && user.id) {
      hasActiveReviewerSeat(stemTarget.workspaceId, user.id)
        .then((active) => { if (current) setIsReviewerActive(active); })
        .catch(() => { if (current) setIsReviewerActive(false); });
      scriptService
        .getWorkspaceStemSettings(stemTarget.workspaceId)
        .then((settings) => {
          if (current) {
            const strict = settings.mode === 'STRICT';
            setIsStrictMode(strict);
            if (strict) setAttachAssessment(true);
          }
        })
        .catch(() => {});
    }
    return () => { current = false; };
  }, [script.id, stemTarget?.versionId, stemTarget?.workspaceId, reviewerMode]);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<'SCRIPT' | 'VIDEO' | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleOpenRejectModal = (target: 'SCRIPT' | 'VIDEO') => {
    setRejectTarget(target);
    setRejectReason(reviewNote || '');
    setRejectModalOpen(true);
  };

  const decide = async (
    decision: 'APPROVED' | 'CHANGE_REQUESTED' | 'VIDEO_APPROVED' | 'VIDEO_RETURNED',
    overrideNote?: string,
    overrideChangeTarget?: StemChangeTarget,
    includeAssessment = attachAssessment
  ) => {
    if (decisionPendingRef.current) return;
    if (decision === 'VIDEO_APPROVED' && videoApprovalBlocked) {
      showToast('Bản dựng chưa tải xong nên chưa duyệt video được.', 'warn');
      return;
    }
    const noteToSubmit = overrideNote !== undefined ? overrideNote : reviewNote;
    const projectId = script.id;
    decisionPendingRef.current = true;
    setDecisionPending(true);
    try {
      let assessment = (isStrictMode || includeAssessment) && isReviewerActive && !isStemUnavailable ? stemAssessment ?? undefined : undefined;
      if (isStrictMode && (decision === 'APPROVED' || decision === 'VIDEO_APPROVED')) {
        if (!isReviewerActive) throw new Error('Chỉ Reviewer đang hoạt động trong tổ mới duyệt được.');
        if (!assessment || assessment.criteria.some((c) => !c.rationale.trim() || c.judgment === 'NOT_ASSESSED') || !assessment.rubricVersionId) {
          setIsStemRubricOpen(true);
          showToast('Cần chấm đủ bảng tiêu chí STEM trước khi duyệt.', 'warn');
          return false;
        }
      }
      if ((decision === 'APPROVED' || decision === 'VIDEO_APPROVED') && includeAssessment && (!isReviewerActive || !assessment || assessment.criteria.some((c) => !c.rationale.trim()))) {
        throw new Error('Bảng chấm STEM cần lý do cho mọi tiêu chí và phải do Reviewer đang hoạt động trong tổ gửi.');
      }
      let changeTarget = overrideChangeTarget;
      if (decision === 'CHANGE_REQUESTED' && !changeTarget && !isStemUnavailable) {
        if (!stemTarget) throw new Error('Chưa xác định được phiên bản kịch bản. Hãy tải lại trang.');
        const payload = JSON.stringify([noteToSubmit, stemTarget.versionId, script.draftRevision ?? stemTarget.scriptRevision]);
        if (reviewRetry.current?.payload !== payload) {
          const brief = await scriptService.getStemBrief(script.id, stemTarget.versionId);
          reviewRetry.current = brief.briefId
            ? {
                payload,
                target: {
                  expectedVersionId: stemTarget.versionId,
                  expectedScriptRevision: script.draftRevision ?? stemTarget.scriptRevision,
                  expectedBriefRevision: brief.revision,
                  idempotencyKey: stemMutationKey(),
                },
              }
            : null;
        }
        changeTarget = reviewRetry.current?.target;
      }
      if (assessment && (decision === 'APPROVED' || decision === 'VIDEO_APPROVED')) {
        const { idempotencyKey: _, ...content } = assessment;
        const payload = JSON.stringify([decision, noteToSubmit, content]);
        if (approvalRetry.current?.payload !== payload) approvalRetry.current = { payload, key: stemMutationKey() };
        assessment = { ...assessment, idempotencyKey: approvalRetry.current.key };
      }
      if (decision === 'VIDEO_APPROVED') await reviewService.approveVideo(script.id, noteToSubmit, assessment);
      else if (decision === 'VIDEO_RETURNED') await reviewService.sendBackVideo(script.id, noteToSubmit);
      else await reviewService.submitReviewDecision(script.id, decision, noteToSubmit, decision === 'APPROVED' ? assessment : undefined, changeTarget);
      const updated = await projectService.getProjectById(script.id);
      if (activeProject.current !== projectId) return false;
      setQaRefusal(null);
      setScript(updated);
      setActiveSceneId(updated.scenes[0]?.id || '');
      showToast(
        decision.includes('RETURNED') || decision === 'CHANGE_REQUESTED'
          ? 'Đã gửi yêu cầu sửa.'
          : decision === 'VIDEO_APPROVED' ? 'Đã duyệt video. Producer sẽ xuất bản vào thư viện.' : 'Đã duyệt kịch bản.',
        'success'
      );
      return true;
    } catch (error: any) {
      if (error?.code === 'STEM_FINGERPRINT_STALE') {
        setStemDecisionError(null);
        setStaleFingerprintError(error);
        setStaleNoticeDismissed(false);
        setStaleReloadError(null);
        setRecheckAfterReloadNotice(false);
        setIsStemRubricOpen(true);
        return false;
      }
      if (error?.code === 'QA_FAILED') {
        // The server ran pre-publish QA and refused: list what failed and offer the send-back.
        if (activeProject.current === projectId) {
          setQaRefusal(qaRefusalFindings(error));
          void fetchQaReport();
        }
        showToast('Video chưa qua kiểm tra tự động nên chưa duyệt được. Hãy yêu cầu Producer sửa.', 'warn');
        return false;
      }
      if (error?.code === 'RENDER_IN_PROGRESS') {
        showToast('Video đang được kết xuất. Hãy đợi xong rồi yêu cầu sửa.', 'warn');
        return false;
      }
      setStemDecisionError(error);
      if (error?.code === 'STEM_RUBRIC_REQUIRED') {
        setIsStemRubricOpen(true);
        showToast('Cần chấm đủ bảng tiêu chí STEM trước khi duyệt.', 'warn');
      } else if (error?.code === 'STEM_VALIDATION_FAILED') {
        const missing = stemError(error).findings.filter((f) => f.severity === 'ERROR').length;
        showToast(`Hồ sơ STEM chưa đủ để duyệt${missing ? `, còn thiếu ${missing} mục` : ''}.`, 'warn');
      } else {
        showToast(formatErrorForUser(error, 'Không gửi được quyết định. Hãy tải lại trang rồi thử lại.'), 'error');
      }
      return false;
    } finally {
      decisionPendingRef.current = false;
      setDecisionPending(false);
    }
  };

  const handleReloadLatestForStale = useCallback(async () => {
    if (reloadingLatestRef.current) return;
    const projectId = script.id;
    const mode = reviewerMode;
    const seq = ++reloadLatestSeqRef.current;

    // Snapshot typed rationales by criterion key before fetching latest data
    const savedRationales: Record<string, string> = {};
    for (const c of stemAssessment?.criteria ?? []) {
      if (c.rationale && c.rationale.trim()) {
        savedRationales[c.key] = c.rationale;
      }
    }

    reloadingLatestRef.current = true;
    setIsReloadingLatest(true);
    setStaleReloadError(null);

    try {
      const latestProject = await projectService.getProjectById(projectId);
      if (activeProject.current !== projectId || reloadLatestSeqRef.current !== seq) return;

      let latestComp: Composition | null = null;
      if (mode === 'video') {
        const comp = await compositionService.get(projectId);
        if (activeProject.current !== projectId || reloadLatestSeqRef.current !== seq) return;
        if (comp.projectId !== projectId || !comp.scenes?.length) {
          throw new Error('Không tải được bản dựng mới nhất.');
        }
        latestComp = comp;
      }

      if (activeProject.current !== projectId || reloadLatestSeqRef.current !== seq) return;

      setPreservedRationales(Object.keys(savedRationales).length > 0 ? savedRationales : null);
      setScript(latestProject);
      if (latestComp) {
        setComposition(latestComp);
        setCompositionError(null);
      }
      if (latestProject.scenes?.length) {
        const stillExists = latestProject.scenes.some((s) => s.id === selectedScene?.id);
        if (!stillExists) {
          setActiveSceneId(latestProject.scenes[0].id);
        }
      }
      approvalRetry.current = null;
      setStaleFingerprintError(null);
      setStaleNoticeDismissed(false);
      setStaleReloadError(null);
      setRecheckAfterReloadNotice(true);
      setStemRubricRefreshKey((n) => n + 1);
      setIsStemRubricOpen(true);
    } catch (err: any) {
      if (activeProject.current !== projectId || reloadLatestSeqRef.current !== seq) return;
      const friendlyReloadErr = err?.message ? formatErrorForUser(err, 'lỗi máy chủ') : '';
      const msg = friendlyReloadErr
        ? `Không tải được bản mới nhất (${friendlyReloadErr}). Nội dung đang xem và nhận xét của bạn vẫn còn, hãy thử lại.`
        : 'Không tải được bản mới nhất. Nội dung đang xem và nhận xét của bạn vẫn còn, hãy thử lại.';
      setStaleReloadError(msg);
      notifyError(msg);
    } finally {
      if (reloadLatestSeqRef.current === seq) {
        reloadingLatestRef.current = false;
        setIsReloadingLatest(false);
      }
    }
  }, [script.id, reviewerMode, stemAssessment, selectedScene?.id, setScript, setActiveSceneId]);

  const handleConfirmReject = async () => {
    if (!rejectReason.trim()) {
      showToast('Hãy ghi điều cần sửa trước khi gửi.', 'warn');
      return;
    }
    const noteToSend = rejectReason.trim();
    setReviewNote(noteToSend);
    let saved = false;
    if (rejectTarget === 'SCRIPT') saved = Boolean(await decide('CHANGE_REQUESTED', noteToSend));
    else if (rejectTarget === 'VIDEO') saved = Boolean(await decide('VIDEO_RETURNED', noteToSend));
    if (saved) setRejectModalOpen(false);
  };

  return {
    decisionPending,
    compareOpen,
    finishedRenders,
    setCompareOpen,
    reviewNote,
    setReviewNote,
    qaReport,
    qaRefusal,
    qaError,
    loadingQa,
    fetchQaReport,
    showQueueModal,
    setShowQueueModal,
    queueItems,
    loadingQueue,
    queueError,
    handleOpenQueue,
    composition,
    compositionError,
    loadingComposition,
    fetchComposition,
    videoPlayerSource,
    selectPlayer,
    currentSec,
    setCurrentSec,
    seekTimestampSec,
    clearSeek,
    mp4Ref,
    setMp4Ready,
    seekToComment,
    reviewScript,
    videoApprovalBlocked,
    hasCurrentMp4,
    hasStaleMp4,
    canPinComment,
    bgRenderStatus,
    bgRenderError,
    retryRenderProgress,
    localComments,
    sceneComments,
    timelineComments,
    sceneId,
    sceneCommentInput,
    setSceneDrafts,
    submittingSceneComment,
    handleAddSceneComment,
    replyingToId,
    setReplyingToId,
    replyInput,
    setReplyInput,
    replyFile,
    setReplyFile,
    sceneFile,
    setSceneFile,
    submittingReply,
    handleSendReply,
    handleResolveComment,
    handleReopenComment,
    handleDeleteComment,
    isVideoReadyForReview,
    isStemRubricOpen,
    setIsStemRubricOpen,
    stemAssessment,
    setStemAssessment,
    isReviewerActive,
    isStrictMode,
    stemTarget,
    stemTargetError,
    stemOverlay,
    isStemUnavailable,
    stemDecisionError,
    setStemDecisionError,
    staleFingerprintError,
    staleNoticeDismissed,
    setStaleNoticeDismissed,
    isReloadingLatest,
    staleReloadError,
    handleReloadLatestForStale,
    stemRubricRefreshKey,
    preservedRationales,
    recheckAfterReloadNotice,
    setRecheckAfterReloadNotice,
    attachAssessment,
    setAttachAssessment,
    rejectModalOpen,
    setRejectModalOpen,
    rejectTarget,
    rejectReason,
    setRejectReason,
    handleOpenRejectModal,
    handleConfirmReject,
    decide,
  };
}
