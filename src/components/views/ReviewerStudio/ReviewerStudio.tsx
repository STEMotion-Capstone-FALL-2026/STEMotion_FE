import type { AppToastType } from '../../../lib/toast';
import { CommentCard } from '../../files/CommentCard';
import { SceneContentView } from '../../scenes/SceneContentFields';
import { SceneList } from '../../scenes/SceneList';
import { NoticeStack } from '../../ui/NoticeStack';
import { VideoMetadataPanel } from '../../production/VideoMetadataPanel';
import { StemProfilePanel } from '../../stem/StemProfilePanel';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { CurriculumCard } from '../../curriculum/CurriculumCard';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import React, { useEffect, useState } from 'react';
import { Check, CheckCheck, Columns2, Download, FileText, GitCompare, Layers, ListOrdered, Lock, Mic, Play, RefreshCw, RotateCcw, Volume2 } from 'lucide-react';
import { STEMScript, SceneData, FeedbackComment } from '../../../types/stem';
import { StemErrorNotice } from '../../stem/StemErrorNotice';
import { StemRubricPanel } from '../../stem/StemRubricPanel';
import { RemotionPlayerWrapper } from '../../RemotionPlayerWrapper';
import { ClipCompareModal } from '../../modals/ClipCompareModal';
import { useReviewerStudio } from './useReviewerStudio';
import { useTtsPreview } from '../ProducerStudio/useTtsPreview';
import { AttachmentPicker } from '../../files/CommentAttachment';
import { withPreviewAudio } from '../../../utils/narration';
import { authService } from '../../../services';
import type { STEMScript as ReviewScript } from '../../../types/stem';
import { formatDate, formatSeconds } from '../../../lib/format';
import { formatDuration } from '../../../utils/fileInfo';
import { STAGE_STATUS, projectStatus } from '../../../lib/status';
import { Dialog } from '../../ui/Dialog';
import { Notice } from '../../ui/Notice';
import { Empty, Loading, Spinner } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';

const NO_SCENES: SceneData[] = [];

interface ReviewerStudioProps {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  reviewerMode: 'script' | 'video';
  setReviewerMode: (mode: 'script' | 'video') => void;
  selectedScene: SceneData;
  setActiveSceneId: (id: string) => void;
  comments: FeedbackComment[];
  onCommentsChange?: React.Dispatch<React.SetStateAction<FeedbackComment[]>>;
  newCommentInput: string;
  setNewCommentInput: (val: string) => void;
  /** Resolves to true once the server has kept the comment. */
  handleAddComment: (seconds: number, file?: File | null) => Promise<boolean>;
  isAddingComment?: boolean;
  onOpenPublishModal: () => void;
  onOpenVersionDiffModal?: () => void;
  onOpenProject?: (projectId: string) => void;
  onStartRender?: () => Promise<void>;
  isRendering?: boolean;
  workspaceReadOnly?: boolean;
  showToast: (message: string, type?: AppToastType) => void;
}

export const ReviewerStudio: React.FC<ReviewerStudioProps> = ({
  script,
  setScript,
  reviewerMode,
  setReviewerMode,
  selectedScene,
  setActiveSceneId,
  comments,
  onCommentsChange,
  newCommentInput,
  setNewCommentInput,
  handleAddComment,
  isAddingComment = false,
  onOpenPublishModal,
  onOpenVersionDiffModal,
  onOpenProject,
  onStartRender,
  isRendering = false,
  workspaceReadOnly = false,
  showToast,
}) => {
  const [pinFile, setPinFile] = useState<File | null>(null);
  useEffect(() => { setPinFile(null); }, [script.id]);
  const {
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
  } = useReviewerStudio({
    script,
    setScript,
    reviewerMode,
    setReviewerMode,
    selectedScene,
    setActiveSceneId,
    comments,
    onCommentsChange,
    showToast,
  });

  // The producer's voice is never stored: the reviewer fetches the same server TTS the render
  // uses, so the web player plays the narration and its captions run with it.
  const reviewTts = useTtsPreview(script.id, reviewScript?.scenes ?? NO_SCENES, showToast);
  const reviewPlayerScript = React.useMemo<ReviewScript | null>(
    () => (reviewScript ? withPreviewAudio(reviewScript, reviewTts.previewAudioBySceneId) : null),
    [reviewScript, reviewTts.previewAudioBySceneId]
  );
  const narrationReady =
    reviewTts.narrationSceneCount > 0 && reviewTts.readyAudioCount >= reviewTts.narrationSceneCount;

  const reviewQaFindings = React.useMemo(
    () =>
      (qaReport?.findings || []).filter(
        (f) => f.check !== 'RENDER_FRESHNESS' || (reviewerMode === 'video' && hasCurrentMp4)
      ),
    [qaReport, reviewerMode, hasCurrentMp4]
  );
  const blockingQaFails = React.useMemo(
    () => reviewQaFindings.filter((f) => f.severity === 'FAIL'),
    [reviewQaFindings]
  );
  const reviewQaWarns = React.useMemo(
    () => reviewQaFindings.filter((f) => f.severity === 'WARN'),
    [reviewQaFindings]
  );
  const reviewQaPassed = blockingQaFails.length === 0;
  const qaBlocksVideoApproval = reviewerMode === 'video' && !reviewQaPassed;
  const approvedRenderRunning = ['QUEUED', 'PROCESSING', 'RENDERING'].includes(bgRenderStatus || '') || isRendering;
  const scriptReviewable = !workspaceReadOnly && script.scriptStatus === 'IN_REVIEW';
  const videoReviewable = !workspaceReadOnly && script.videoStatus === 'IN_QA';
  const activePhaseReviewable = reviewerMode === 'video' ? videoReviewable : scriptReviewable;
  const canSendBackApproved = !workspaceReadOnly && script.videoStatus === 'APPROVED';

  const canDeleteComment = (item: FeedbackComment) => {
    const user = authService.getCurrentUser();
    if (user.systemRole === 'ADMIN') return true;
    if (!user.name || !item.author) return true;
    return item.author.trim() === user.name.trim();
  };
  const commentActions = {
    onResolve: handleResolveComment, onReopen: handleReopenComment, onDelete: handleDeleteComment, onReply: handleSendReply,
    replyingToId, setReplyingToId, replyInput, setReplyInput, replyFile, setReplyFile, submittingReply, canDeleteItem: canDeleteComment,
  };
  const returnToProducer = (
    <button type="button" onClick={() => handleOpenRejectModal('VIDEO')} disabled={decisionPending || (script.videoStatus === 'APPROVED' && approvedRenderRunning)}
      title={script.videoStatus === 'APPROVED' && approvedRenderRunning ? 'Đợi kết xuất MP4 xong rồi mới trả lại được' : undefined} className="btn btn-warn btn-sm">
      <RotateCcw aria-hidden="true" className="h-4 w-4" /> Yêu cầu Producer sửa
    </button>
  );
  const qaScenes = reviewerMode === 'video' && reviewScript?.scenes?.length ? reviewScript.scenes : script.scenes;
  const qaScenePrefix = (findingSceneId?: string | null) => {
    if (!findingSceneId) return null;
    const idx = qaScenes.findIndex((s) => s.id === findingSceneId);
    return idx >= 0 ? `Cảnh ${idx + 1}: ` : null;
  };
  /** What the automatic check found, the same block on both tabs. */
  const qaCard = (
    <section aria-label="Kiểm tra tự động" className="panel space-y-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Kiểm tra tự động</h2>
        <button type="button" onClick={() => void fetchQaReport()} disabled={loadingQa} className="btn btn-ghost btn-sm">{loadingQa ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Kiểm tra lại</button>
      </div>
      {qaError ? <Notice tone="error">{qaError}</Notice>
        : loadingQa && !qaReport ? <p role="status" className="text-slate-600">Đang kiểm tra…</p>
        : !qaReport ? <p className="text-slate-600">Chưa có kết quả. Bấm “Kiểm tra lại”.</p>
        : <>
          <div className="flex flex-wrap gap-1.5">
            {reviewQaPassed ? <span className="badge badge-success"><Check aria-hidden="true" className="h-3.5 w-3.5" /> Không có lỗi</span> : <span className="badge badge-danger">{blockingQaFails.length} lỗi cần sửa</span>}
            {reviewQaWarns.length > 0 && <span className="badge badge-warn">{reviewQaWarns.length} lưu ý</span>}
          </div>
          {[...blockingQaFails, ...reviewQaWarns].map((finding, i) => {
            const prefix = qaScenePrefix(finding.sceneId);
            return (
              <Notice key={i} tone={finding.severity === 'FAIL' ? 'error' : 'warn'}>
                {prefix && <b>{prefix}</b>}{finding.message}{finding.suggestion && <span className="block text-[13px] text-slate-600">Cách sửa: {finding.suggestion}</span>}
              </Notice>
            );
          })}
        </>}
    </section>
  );

  return (
    <section className="studio-workspace flex min-h-0 flex-1 flex-col overflow-hidden text-sm">
      <div className="studio-toolbar flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-4 py-2">
        <button type="button" onClick={() => void handleOpenQueue()} title="Xem kịch bản và video đang chờ bạn duyệt" className="btn btn-secondary btn-sm"><ListOrdered aria-hidden="true" className="h-4 w-4" /> Hàng đợi chờ duyệt</button>
        <div role="tablist" aria-label="Phần đang duyệt" className="tabs">
          <button type="button" role="tab" aria-selected={reviewerMode === 'script'} onClick={() => setReviewerMode('script')} className="tab">
            <FileText aria-hidden="true" className="h-4 w-4" /> Kịch bản {script.scriptStatus === 'APPROVED' && <Check aria-label="Đã duyệt" className="h-4 w-4 text-emerald-700" />}
          </button>
          <button type="button" role="tab" aria-selected={reviewerMode === 'video'} disabled={!isVideoReadyForReview} onClick={() => setReviewerMode('video')} className="tab disabled:cursor-not-allowed"
            title={isVideoReadyForReview ? undefined : 'Mở được khi Producer dựng xong và gửi duyệt'}>
            {isVideoReadyForReview ? <Play aria-hidden="true" className="h-4 w-4" /> : <Lock aria-hidden="true" className="h-4 w-4" />} Video
            {!isVideoReadyForReview ? <span className="font-normal">· chờ Producer nộp</span>
              : script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED' ? <Check aria-label="Đã duyệt" className="h-4 w-4 text-emerald-700" />
              : script.videoStatus === 'IN_QA' ? <span className="badge badge-warn">Chờ duyệt</span> : null}
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!isStemUnavailable && (
            <button type="button" onClick={() => setIsStemRubricOpen(true)} className="btn btn-secondary btn-sm" title="Chấm theo tiêu chí STEM">
              <Layers aria-hidden="true" className="h-4 w-4" /> Bảng chấm STEM {isStrictMode && <span className="badge badge-warn h-5">Bắt buộc</span>}
            </button>
          )}
          {isReviewerActive && activePhaseReviewable && !isStemUnavailable && !isStrictMode && (
            <label className="check-row" title="Gửi kèm điểm và nhận xét trong bảng chấm khi bạn duyệt">
              <input type="checkbox" className="check" checked={attachAssessment} onChange={(e) => { setAttachAssessment(e.target.checked); if (e.target.checked) setIsStemRubricOpen(true); }} /> Gửi kèm bảng chấm
            </label>
          )}
          {reviewerMode === 'script' && onOpenVersionDiffModal && (
            <button type="button" onClick={onOpenVersionDiffModal} title="Xem Writer đã sửa gì" className="btn btn-secondary btn-sm"><GitCompare aria-hidden="true" className="h-4 w-4" /> Lịch sử phiên bản</button>
          )}
          {reviewerMode === 'video' && videoReviewable && (
            <button type="button" onClick={() => setCompareOpen(true)} disabled={finishedRenders !== null && finishedRenders < 2}
              title={finishedRenders !== null && finishedRenders < 2 ? `Cần hai bản video để so sánh, video này mới có ${finishedRenders} bản` : 'Đặt hai bản video cạnh nhau'} className="btn btn-secondary btn-sm"><Columns2 aria-hidden="true" className="h-4 w-4" /> So sánh hai bản video</button>
          )}
          {reviewerMode === 'script' ? (
            script.scriptStatus === 'APPROVED' ? <StatusBadge status={STAGE_STATUS.APPROVED} />
            : !scriptReviewable ? (
              <span data-testid="script-not-in-review" className="text-slate-600">
                {workspaceReadOnly ? 'Không gian làm việc chỉ xem được'
                  : script.scriptStatus === 'CHANGE_REQUESTED' ? 'Đã yêu cầu Writer sửa, chờ Writer gửi lại'
                  : 'Writer chưa gửi kịch bản để duyệt'}
              </span>
            ) : <>
              <button type="button" onClick={() => handleOpenRejectModal('SCRIPT')} disabled={decisionPending} className="btn btn-warn btn-sm"><RotateCcw aria-hidden="true" className="h-4 w-4" /> Yêu cầu Writer sửa</button>
              <button type="button" onClick={() => void decide('APPROVED')} disabled={decisionPending} aria-busy={decisionPending} className="btn btn-primary btn-sm">{decisionPending ? <Spinner /> : <CheckCheck aria-hidden="true" className="h-4 w-4" />} {decisionPending ? 'Đang lưu quyết định…' : 'Duyệt kịch bản'}</button>
            </>
          ) : script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED' ? <>
            {approvedRenderRunning
              ? <span role="status" className="badge badge-brand"><Spinner /> {bgRenderStatus === 'QUEUED' ? 'Đang chờ kết xuất MP4' : 'Đang kết xuất MP4'}</span>
              : <StatusBadge status={projectStatus(script)} />}
            {canSendBackApproved && returnToProducer}
            {hasCurrentMp4 ? <button type="button" onClick={onOpenPublishModal} className="btn btn-secondary btn-sm"><Download aria-hidden="true" className="h-4 w-4" /> Tải MP4</button>
              : !isRendering && !approvedRenderRunning ? (
                !workspaceReadOnly && onStartRender
                  ? <button type="button" onClick={onStartRender} className="btn btn-primary btn-sm"><Play aria-hidden="true" className="h-4 w-4" /> Kết xuất MP4</button>
                  : <span className="text-[13px] text-slate-600">Chờ Producer kết xuất MP4</span>
              ) : null}
          </> : !videoReviewable ? (
            <span data-testid="video-no-decision" className="text-slate-600">
              {workspaceReadOnly ? 'Không gian làm việc chỉ xem được'
                : script.videoStatus === 'WITHDRAWN' ? 'Video đã gỡ xuất bản, không còn duyệt được'
                : 'Video chưa được gửi duyệt'}
            </span>
          ) : <>
            {returnToProducer}
            <button type="button" onClick={() => void decide('VIDEO_APPROVED')} disabled={decisionPending || isRendering || videoApprovalBlocked || qaBlocksVideoApproval} aria-busy={decisionPending} className="btn btn-primary btn-sm">
              {decisionPending || isRendering ? <Spinner /> : <CheckCheck aria-hidden="true" className="h-4 w-4" />} {decisionPending ? 'Đang lưu quyết định…' : 'Duyệt video'}
            </button>
          </>}
        </div>
      </div>

      <NoticeStack>
        {reviewerMode === 'video' && qaRefusal && (script.videoStatus === 'IN_QA' || script.videoStatus === 'APPROVED') ? (
          <Notice bar tone="error" title="Video chưa qua kiểm tra tự động.">
            Còn các lỗi sau thì không xuất bản được. Hãy bấm “Yêu cầu Producer sửa”.
            {qaRefusal.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {qaRefusal.map((f, i) => {
                  const prefix = qaScenePrefix((f as { sceneId?: string | null }).sceneId);
                  return <li key={i}>{prefix && <b>{prefix}</b>}{f.message}{f.suggestion && <span className="block text-[13px] text-slate-600">Cách sửa: {f.suggestion}</span>}</li>;
                })}
              </ul>
            )}
          </Notice>
        ) : videoReviewable && qaBlocksVideoApproval && (
          <Notice bar tone="warn" title="Chưa duyệt được:">video còn {blockingQaFails.length} lỗi kỹ thuật sẽ chặn xuất bản. Hãy bấm “Yêu cầu Producer sửa”.</Notice>
        )}
        {Boolean(staleFingerprintError) && !isStemRubricOpen && (
          <Notice bar tone="warn" title={reviewerMode === 'video' ? 'Bản dựng đã thay đổi trong lúc bạn chấm.' : 'Kịch bản đã thay đổi trong lúc bạn chấm.'} action={<>
            <button type="button" onClick={() => { setStaleNoticeDismissed(false); setIsStemRubricOpen(true); }} className="btn btn-ghost btn-sm">Mở bảng chấm</button>
            <button type="button" disabled={isReloadingLatest} onClick={() => void handleReloadLatestForStale()} className="btn btn-secondary btn-sm">{isReloadingLatest && <Spinner />} {isReloadingLatest ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}</button>
          </>}>Quyết định duyệt chưa được lưu.</Notice>
        )}
        {reviewerMode === 'video' && bgRenderError && <Notice bar tone="error" action={<button type="button" onClick={retryRenderProgress} className="btn btn-secondary btn-sm">Kiểm tra lại tiến độ</button>}>{bgRenderError}</Notice>}
      </NoticeStack>
      <StemErrorNotice error={stemDecisionError??(isStemUnavailable?null:stemTargetError)} phase={reviewerMode==='video'?'VIDEO':'SCRIPT'} onReload={()=>window.location.reload()} onRetryReady={()=>setStemDecisionError(null)}/>
      {stemTarget&&!isStemUnavailable&&<StemRubricPanel key={`${script.id}:${stemTarget.versionId}:${reviewerMode}`} isOpen={isStemRubricOpen} onClose={()=>setIsStemRubricOpen(false)}
        scriptId={script.id} versionId={stemTarget.versionId} scriptRevision={script.draftRevision??stemTarget.scriptRevision}
        phase={reviewerMode==='video'?'VIDEO':'SCRIPT'} compositionRevision={composition?.revision}
        isReviewerActive={isReviewerActive} gradeLevel={script.gradeLevel} phaseReviewable={activePhaseReviewable} assessment={stemAssessment} onAssessmentChange={setStemAssessment}
        decisionPending={decisionPending}
        strictMode={isStrictMode}
        phaseCompleted={
          reviewerMode === 'video'
            ? script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED'
            : script.scriptStatus === 'APPROVED'
        }
        approvalBlocked={reviewerMode === 'video' && (isRendering || videoApprovalBlocked || qaBlocksVideoApproval)}
        onApproveWithAssessment={activePhaseReviewable ? async () => {
          const approved = await decide(reviewerMode === 'video' ? 'VIDEO_APPROVED' : 'APPROVED', undefined, undefined, true);
          if (approved) setIsStemRubricOpen(false);
          return Boolean(approved);
        } : undefined}
        staleFingerprintError={staleFingerprintError}
        staleNoticeDismissed={staleNoticeDismissed}
        onDismissStaleNotice={()=>setStaleNoticeDismissed(true)}
        onReopenStaleNotice={()=>setStaleNoticeDismissed(false)}
        isReloadingLatest={isReloadingLatest}
        staleReloadError={staleReloadError}
        onReloadLatest={()=>void handleReloadLatestForStale()}
        refreshKey={stemRubricRefreshKey}
        preservedRationales={preservedRationales}
        recheckAfterReloadNotice={recheckAfterReloadNotice}
        onClearRecheckNotice={()=>setRecheckAfterReloadNotice(false)}
        onRequestChangesWithTarget={scriptReviewable ? async(target,note)=>Boolean(await decide('CHANGE_REQUESTED',note,target)) : undefined}/>}

      {reviewerMode === 'script' ? (
        <div className="studio-columns flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex h-full min-h-0 w-72 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white p-4">
            <h2 className="heading-section mb-3">Phân cảnh ({script.scenes.length})</h2>
            <SceneList scenes={script.scenes} activeId={selectedScene.id} onSelect={setActiveSceneId} notesOf={(id) => localComments.filter((c) => c.sceneId === id && !c.parentId && c.status !== 'RESOLVED').length} />
          </aside>

          <main className="custom-scrollbar flex min-h-0 min-w-0 flex-1 items-start justify-center overflow-y-auto bg-slate-50 p-4 lg:p-5">
            <div className="w-full max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-5">
              <header>
                <h2 className="text-lg font-bold text-slate-900">{selectedScene.title}</h2>
                <p className="text-[13px] text-slate-600">{getSceneTypeLabel(selectedScene.type)} · {formatSeconds((selectedScene.durationInFrames || 150) / 30)}</p>
              </header>
              <section aria-label="Lời thoại">
                <h3 className="field-label flex items-center gap-1.5"><Mic aria-hidden="true" className="h-4 w-4 text-brand-600" /> Lời thoại</h3>
                <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-900">{selectedScene.narration || 'Chưa có lời thoại.'}</p>
              </section>
              <SceneContentView scene={selectedScene} />

              <section aria-label="Nhận xét cho cảnh này" className="space-y-3 border-t border-slate-200 pt-4">
                <h3 className="heading-section">Nhận xét cho cảnh này ({sceneComments.length})</h3>
                {sceneComments.length === 0 && !scriptReviewable && <p className="text-slate-600">Chưa có nhận xét nào.</p>}
                {sceneComments.map((cm) => <CommentCard key={cm.id} comment={cm} {...commentActions} readOnly={!scriptReviewable} />)}
                {scriptReviewable && (
                  <form onSubmit={handleAddSceneComment} className="space-y-2">
                    <textarea rows={2} aria-label="Nhận xét mới cho cảnh này" value={sceneCommentInput} className="field" placeholder="Nhập nội dung cần tác giả sửa ở cảnh này"
                      onChange={(e) => { const text = e.target.value; setSceneDrafts((drafts) => ({ ...drafts, [sceneId]: text })); }} />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AttachmentPicker file={sceneFile} onChange={setSceneFile} disabled={submittingSceneComment} />
                      <button type="submit" disabled={submittingSceneComment || !sceneCommentInput.trim()} className="btn btn-secondary btn-sm">{submittingSceneComment && <Spinner />} Gửi nhận xét</button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          </main>

          <aside aria-label="Căn cứ để duyệt" className="custom-scrollbar h-full min-h-0 w-80 shrink-0 space-y-4 overflow-y-auto border-l border-slate-200 bg-white p-4">
            <CurriculumCard outcome={script.curriculum} hint="Kịch bản có dạy đúng yêu cầu này không? Hệ thống chỉ bảo đảm đúng lớp và môn." />
            {qaCard}
            {scriptReviewable && (
              <label className="block">
                <span className="field-label">Nhận xét chung cho Writer</span>
                <textarea rows={4} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Nhận xét chung, gửi kèm khi bạn duyệt" className="field" />
              </label>
            )}
          </aside>
        </div>
      ) : (
        <div className="studio-columns flex min-h-0 flex-1 overflow-hidden">
          <main className="player-fill custom-scrollbar flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-900 p-3 lg:p-4">
            {hasCurrentMp4 ? (
              <div role="tablist" aria-label="Nguồn video" className="tabs tabs-dark shrink-0">
                <button type="button" role="tab" aria-selected={videoPlayerSource === 'mp4'} onClick={() => { if (videoPlayerSource !== 'mp4') selectPlayer('mp4'); }} className="tab">Tệp MP4</button>
                <button type="button" role="tab" aria-selected={videoPlayerSource === 'web'} onClick={() => { if (videoPlayerSource !== 'web') selectPlayer('web'); }} className="tab">Xem trước bản dựng</button>
              </div>
            ) : hasStaleMp4 ? (
              <Notice tone="info" className="shrink-0 basis-auto">
                Tệp MP4 trước đó thuộc phiên bản cũ trước khi chỉnh sửa. Bạn đang duyệt bản dựng mới nhất trên Web Player; MP4 mới sẽ tự động kết xuất sau khi duyệt.
              </Notice>
            ) : null}
            {compositionError && <Notice tone="error" className="shrink-0 basis-auto" action={<button type="button" onClick={() => void fetchComposition()} disabled={loadingComposition} className="btn btn-secondary btn-sm">Tải lại bản dựng</button>}>{compositionError}</Notice>}
            {loadingComposition ? (
              <p role="status" className="grid aspect-video w-full place-items-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200"><span className="flex items-center gap-2"><Spinner /> Đang tải bản dựng…</span></p>
            ) : hasCurrentMp4 && videoPlayerSource === 'mp4' ? (
              <div className="mx-auto w-full max-w-4xl space-y-3">
                <video ref={mp4Ref} src={script.videoUrl ?? undefined} controls className="max-h-[60vh] w-full rounded-lg border border-slate-700 bg-black object-contain"
                  onLoadedMetadata={(e) => { setCurrentSec(e.currentTarget.currentTime); setMp4Ready(true); }}
                  onError={() => setMp4Ready(false)}
                  onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)} />
                <VideoMetadataPanel projectId={script.id} />
                <StemProfilePanel script={script} />
              </div>
            ) : reviewScript ? <>
              {reviewTts.narrationSceneCount > 0 && !narrationReady && (
                <div data-testid="review-narration-bar" className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-slate-200">
                  <span>Bản xem trước chưa có giọng đọc. Tải giọng đọc để nghe đúng như video.</span>
                  <button type="button" onClick={() => void reviewTts.preloadAllScenes()} disabled={reviewTts.isPreloadingAll} aria-busy={reviewTts.isPreloadingAll} className="btn btn-dark btn-sm">
                    {reviewTts.isPreloadingAll ? <Spinner /> : <Volume2 aria-hidden="true" className="h-4 w-4" />}
                    {reviewTts.isPreloadingAll ? 'Đang tải giọng đọc…' : reviewTts.readyAudioCount > 0 ? `Tải giọng đọc (${reviewTts.readyAudioCount}/${reviewTts.narrationSceneCount} cảnh)` : 'Tải giọng đọc'}
                  </button>
                </div>
              )}
              <RemotionPlayerWrapper script={reviewPlayerScript ?? reviewScript} seekTimestampSec={seekTimestampSec} onSeekHandled={clearSeek} onFrameUpdate={(_f, s) => setCurrentSec(s)} stem={stemOverlay ?? null} />
            </> : !compositionError ? <p role="status" className="text-slate-200">Đang chuẩn bị bản dựng…</p> : null}
          </main>

          <aside aria-label="Căn cứ để duyệt" className="custom-scrollbar h-full min-h-0 w-80 shrink-0 space-y-4 overflow-y-auto border-l border-slate-200 bg-white p-4">
            {videoReviewable && (
              <form className="panel space-y-2 p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!canPinComment) return;
                  void handleAddComment(mp4Ref.current?.currentTime ?? currentSec, pinFile).then((saved) => { if (saved) setPinFile(null); });
                }}>
                <label className="block">
                  <span className="field-label">Nhận xét tại <span className="tabular-nums">{formatDuration(Math.floor(currentSec))}</span></span>
                  <textarea rows={2} value={newCommentInput} disabled={isAddingComment} onChange={(e) => setNewCommentInput(e.target.value)} placeholder="Nhập điều cần sửa ở giây này" className="field" />
                </label>
                <AttachmentPicker file={pinFile} onChange={setPinFile} disabled={isAddingComment} />
                <button type="submit" disabled={isAddingComment || !canPinComment || !newCommentInput.trim()} aria-busy={isAddingComment} className="btn btn-secondary btn-sm w-full">{isAddingComment && <Spinner />} {isAddingComment ? 'Đang gửi nhận xét…' : 'Ghim nhận xét'}</button>
              </form>
            )}
            <section aria-label="Nhận xét theo thời điểm" className="space-y-2">
              <h2 className="heading-section">Nhận xét theo thời điểm ({timelineComments.length})</h2>
              {timelineComments.length === 0 && <p className="text-slate-600">Chưa có nhận xét nào.</p>}
              {timelineComments.map((cm) => <CommentCard key={cm.id} comment={cm} {...commentActions} onSeek={seekToComment} readOnly={!videoReviewable} />)}
            </section>
            {qaCard}
            <CurriculumCard outcome={script.curriculum} />
          </aside>
        </div>
      )}
      {compareOpen && <ClipCompareModal projectId={script.id} onClose={() => setCompareOpen(false)} />}

      {showQueueModal && (
        <Dialog title="Hàng đợi chờ duyệt" label="Hàng đợi chờ duyệt" icon={ListOrdered} size="lg" onClose={() => setShowQueueModal(false)}>
          {queueError && <Notice tone="error" action={<button type="button" onClick={() => void handleOpenQueue()} disabled={loadingQueue} className="btn btn-secondary btn-sm">Thử lại</button>}>{queueError}</Notice>}
          {loadingQueue ? <Loading what="danh sách chờ duyệt" className="py-12" />
            : queueItems.length === 0 && !queueError ? <Empty title="Không có dự án nào đang chờ duyệt." />
            : (
              <ul className="divide-y divide-slate-100">
                {queueItems.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="flex flex-wrap items-center gap-2"><span className="font-semibold text-slate-900">{item.title}</span><StatusBadge status={projectStatus(item)} /></p>
                      <p className="text-[13px] text-slate-600">{[formatSubjectByGrade(item.subject, item.gradeLevel), `${item.sceneCount} cảnh`, item.ownerName, `cập nhật ${formatDate(item.updatedAt)}`].filter(Boolean).join(' · ')}</p>
                    </div>
                    {onOpenProject && <button type="button" onClick={() => { setShowQueueModal(false); onOpenProject(item.id); }} className="btn btn-primary btn-sm">Mở để duyệt</button>}
                  </li>
                ))}
              </ul>
            )}
        </Dialog>
      )}

      {rejectModalOpen && (
        <Dialog title={rejectTarget === 'SCRIPT' ? 'Yêu cầu Writer sửa kịch bản' : 'Yêu cầu Producer sửa video'} label="Lý do yêu cầu chỉnh sửa" icon={RotateCcw}
          onClose={() => setRejectModalOpen(false)} closeLabel="Đóng yêu cầu chỉnh sửa" busy={decisionPending}
          description={rejectTarget === 'SCRIPT' ? 'Writer thấy nội dung này ngay trên đầu kịch bản.' : 'Producer thấy nội dung này ngay trên đầu bản dựng.'}
          footer={<>
            <button type="button" onClick={() => setRejectModalOpen(false)} className="btn btn-secondary">Hủy</button>
            <button type="button" onClick={() => void handleConfirmReject()} disabled={!rejectReason.trim()} className="btn btn-primary">{decisionPending && <Spinner />} Gửi yêu cầu sửa</button>
          </>}>
          <label className="block">
            <span className="field-label field-required">Chỗ cần sửa</span>
            <textarea rows={5} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="field"
              placeholder={rejectTarget === 'SCRIPT'
                ? 'Ví dụ: Cảnh 2 sai công thức vận tốc. Lời đọc cảnh 3 quá dài so với 5 giây.'
                : 'Ví dụ: Phụ đề từ giây 15 chậm hơn giọng đọc. Đồ thị ở cảnh 3 hiện quá nhanh.'} />
          </label>
        </Dialog>
      )}
    </section>
  );
};
