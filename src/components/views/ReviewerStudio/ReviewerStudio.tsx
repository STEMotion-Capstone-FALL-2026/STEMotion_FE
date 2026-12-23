import { CommentCard } from './CommentCard';
import { VideoMetadataPanel } from '../../production/VideoMetadataPanel';
import { StemProfilePanel } from '../../stem/StemProfilePanel';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { CurriculumCard } from '../../curriculum/CurriculumCard';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import React, { useEffect, useState } from 'react';
import {
  Columns2,
  FileText,
  GitCompare,
  Play,
  RotateCcw,
  CheckCheck,
  Check,
  Mic,
  Sparkles,
  CheckSquare,
  MessageSquare,
  Plus,
  Download,
  Lock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ListOrdered,
  Layers,
  X,
  Loader2,
  Volume2,
} from 'lucide-react';
import { STEMScript, SceneData, FeedbackComment } from '../../../types/stem';
import { StemErrorNotice } from '../../stem/StemErrorNotice';
import { StemRubricPanel } from '../../stem/StemRubricPanel';
import { RemotionPlayerWrapper } from '../../RemotionPlayerWrapper';
import { renderLatexToString } from '../../../utils/latex';
import { ClipCompareModal } from '../../modals/ClipCompareModal';
import { useReviewerStudio } from './useReviewerStudio';
import { useTtsPreview } from '../ProducerStudio/useTtsPreview';
import { AttachmentPicker } from '../../files/CommentAttachment';
import { withPreviewAudio } from '../../../utils/narration';
import { authService } from '../../../services';
import type { STEMScript as ReviewScript } from '../../../types/stem';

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
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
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
    queueDialog,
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
    rejectDialog,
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
        (f) => f.check !== 'RENDER_FRESHNESS' || (reviewerMode === 'video' && Boolean(script.videoUrl))
      ),
    [qaReport, reviewerMode, script.videoUrl]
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

  return (
    <section className="studio-workspace flex-1 min-h-0 flex flex-col overflow-hidden">
      <StemErrorNotice error={stemDecisionError??(isStemUnavailable?null:stemTargetError)} phase={reviewerMode==='video'?'VIDEO':'SCRIPT'} onReload={()=>window.location.reload()} onRetryReady={()=>setStemDecisionError(null)}/>
      {reviewerMode === 'video' && qaRefusal && (script.videoStatus === 'IN_QA' || script.videoStatus === 'APPROVED') && (
        <div role="alert" aria-label="Clip chưa qua kiểm tra tự động" className="mx-4 mt-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[13px] text-rose-900">
          <p className="font-bold">Clip chưa qua kiểm tra tự động</p>
          <p className="mt-0.5">Máy chủ không cho duyệt vì clip sẽ bị chặn ở bước xuất bản. Hãy trả về Producer sửa các lỗi sau:</p>
          {qaRefusal.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {qaRefusal.map((f, i) => (
                <li key={i}>
                  <span>{f.message}</span>
                  {f.suggestion && <span className="block text-rose-700">Gợi ý: {f.suggestion}</span>}
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={() => handleOpenRejectModal('VIDEO')}
            disabled={decisionPending || (script.videoStatus === 'APPROVED' && approvedRenderRunning)}
            title={script.videoStatus === 'APPROVED' && approvedRenderRunning ? 'Đợi kết xuất MP4 xong để trả về' : undefined}
            className="mt-2 px-3 py-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Trả về sản xuất
          </button>
        </div>
      )}
      {Boolean(staleFingerprintError) && !isStemRubricOpen && (
        <div
          role="status"
          className="px-6 py-2 bg-amber-50 border-b border-amber-300 flex flex-wrap items-center justify-between gap-2 text-[13px] text-amber-950"
        >
          <span className="font-semibold">
            {reviewerMode === 'video'
              ? 'Bản dựng đã thay đổi trong lúc bạn chấm — quyết định duyệt chưa được lưu.'
              : 'Kịch bản đã thay đổi trong lúc bạn chấm — quyết định duyệt chưa được lưu.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStaleNoticeDismissed(false);
                setIsStemRubricOpen(true);
              }}
              className="underline font-semibold text-amber-900 cursor-pointer"
            >
              Mở bảng chấm
            </button>
            <button
              type="button"
              disabled={isReloadingLatest}
              onClick={() => void handleReloadLatestForStale()}
              className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {isReloadingLatest ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}
            </button>
          </div>
        </div>
      )}
      {isReviewerActive && activePhaseReviewable && !isStemUnavailable && (
        isStrictMode ? (
          <div className="px-6 py-2 bg-brand-50 border-b border-brand-100 flex items-center justify-between text-[13px] text-brand-900 font-semibold">
            <span>Chế độ STRICT: Thẩm định Rubric STEM là bắt buộc trước khi phê duyệt.</span>
            <button type="button" onClick={()=>setIsStemRubricOpen(true)} className="underline text-brand-700">Mở Rubric</button>
          </div>
        ) : (
          <label className="px-6 py-2 block text-[13px]"><input type="checkbox" checked={attachAssessment} onChange={e=>{setAttachAssessment(e.target.checked);if(e.target.checked)setIsStemRubricOpen(true);}}/> Gửi kèm assessment STEM (DRAFT UI)</label>
        )
      )}
      {stemTarget&&!isStemUnavailable&&<StemRubricPanel key={`${script.id}:${stemTarget.versionId}:${reviewerMode}`} isOpen={isStemRubricOpen} onClose={()=>setIsStemRubricOpen(false)}
        scriptId={script.id} versionId={stemTarget.versionId} scriptRevision={script.draftRevision??stemTarget.scriptRevision}
        phase={reviewerMode==='video'?'VIDEO':'SCRIPT'} compositionRevision={composition?.revision}
        isReviewerActive={isReviewerActive && activePhaseReviewable} assessment={stemAssessment} onAssessmentChange={setStemAssessment}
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
      {/* Top Bar Reviewer với Bộ Chuyển Chế Độ Duyệt */}
      <div className="studio-toolbar bg-white border-b px-6 py-2.5 flex flex-wrap gap-x-3 gap-y-2 justify-between items-center text-[13px] shrink-0 z-10 shadow-2xs">
        <div className="flex items-center space-x-3">
          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-bold border border-amber-200">
            REVIEWER QA WORKSPACE
          </span>
          <span className="text-slate-300">/</span>
          <span className="font-bold text-[15px] text-slate-900">{script.title}</span>
          <button
            onClick={() => void handleOpenQueue()}
            className="px-2.5 py-1 bg-slate-100 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 border border-slate-200 text-slate-700 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Xem danh sách kịch bản và video đang chờ kiểm định"
          >
            <ListOrdered className="w-4 h-4 text-amber-600" />
            <span>Hàng đợi chờ duyệt</span>
          </button>
          {!isStemUnavailable && (
            <button
              onClick={() => setIsStemRubricOpen((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-colors border ${
                isStemRubricOpen
                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                  : 'bg-slate-100 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 border-slate-200 text-slate-700'
              }`}
              title="Mở bảng thẩm định Rubric STEM (Drawer)"
            >
              <Layers className="w-4 h-4 text-amber-600" />
              <span>Rubric STEM</span>
              <span className={`text-xs px-1 py-0.2 rounded font-bold ${isStrictMode ? 'bg-brand-200 text-brand-900' : 'bg-amber-200 text-amber-900'}`}>{isStrictMode ? 'STRICT' : 'DRAFT'}</span>
            </button>
          )}
        </div>

        {/* 2 Tabs Chuyển Giữa: Duyệt Kịch Bản (Cấp 1) & Duyệt Video (Cấp 2) */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setReviewerMode('script')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
              reviewerMode === 'script'
                ? 'bg-white text-amber-700 shadow-xs ring-1 ring-amber-400/30'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>1. Duyệt Kịch Bản Chữ</span>
            {script.scriptStatus === 'APPROVED' && (
              <Check className="w-3.5 h-3.5 text-emerald-500 font-bold" />
            )}
          </button>

          {/* Tab Duyệt Video: Chỉ mở khi Producer đã hoàn tất và nộp video */}
          <button
            onClick={() => {
              if (!isVideoReadyForReview) {
                showToast('Producer chưa làm xong hoặc chưa nộp video để duyệt.', 'warn');
                return;
              }
              setReviewerMode('video');
            }}
            disabled={!isVideoReadyForReview}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              !isVideoReadyForReview
                ? 'opacity-50 cursor-not-allowed text-slate-400 bg-slate-100'
                : reviewerMode === 'video'
                ? 'bg-white text-brand-700 shadow-xs ring-1 ring-brand-400/30 cursor-pointer'
                : 'text-slate-600 hover:text-slate-900 cursor-pointer'
            }`}
            title={
              !isVideoReadyForReview
                ? 'Producer chưa nộp video. Chỉ mở khi Producer hoàn tất dựng và gửi duyệt.'
                : 'Thẩm định video thành phẩm'
            }
          >
            {!isVideoReadyForReview ? (
              <Lock className="w-4 h-4 text-slate-400" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>2. Duyệt Video Thành Phẩm</span>
            {!isVideoReadyForReview ? (
              <span className="text-xs bg-slate-200 text-slate-600 px-1.5 py-0.2 rounded font-normal">
                Chờ Producer nộp
              </span>
            ) : script.videoStatus === 'APPROVED' ? (
              <Check className="w-3.5 h-3.5 text-emerald-500 font-bold" />
            ) : script.videoStatus === 'IN_QA' ? (
              <span className="text-xs bg-brand-100 text-brand-700 px-1.5 py-0.2 rounded font-bold animate-pulse">
                Cần duyệt
              </span>
            ) : null}
          </button>
        </div>

        {/* Quyết định của Reviewer */}
        <div className="flex items-center space-x-2">
          {reviewerMode === 'script' ? (
            <>
              {onOpenVersionDiffModal && (
                <button
                  onClick={onOpenVersionDiffModal}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold flex items-center space-x-1 shadow-2xs cursor-pointer"
                  title="Xem Writer đã sửa gì theo yêu cầu"
                >
                  <GitCompare className="w-4 h-4 text-amber-600" />
                  <span>Lịch sử phiên bản</span>
                </button>
              )}
              {script.scriptStatus === 'APPROVED' ? (
                <div className="flex items-center space-x-2">
                  <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg font-bold text-[13px] flex items-center gap-1">
                    <Check className="w-4 h-4" />
                    <span>Kịch bản đã được duyệt</span>
                  </span>
                  {!isVideoReadyForReview && (
                    <span className="text-[13px] text-slate-500 italic">
                      • Đang chờ Producer dựng và nộp video
                    </span>
                  )}
                </div>
              ) : !scriptReviewable ? (
                <span
                  data-testid="script-not-in-review"
                  className="px-3 py-1.5 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg font-semibold text-[13px]"
                >
                  {workspaceReadOnly
                    ? 'Không gian làm việc chỉ đọc'
                    : script.scriptStatus === 'CHANGE_REQUESTED'
                    ? 'Đã yêu cầu Writer sửa · chờ Writer gửi lại'
                    : 'Writer chưa gửi kịch bản để duyệt'}
                </span>
              ) : (
                <>
                  <button
                    onClick={() => handleOpenRejectModal('SCRIPT')}
                    disabled={decisionPending}
                    className="px-3 py-1.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-800 rounded-lg font-bold flex items-center whitespace-nowrap space-x-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Yêu Cầu Writer Sửa Lại</span>
                  </button>
                  <button
                    onClick={() => void decide('APPROVED')}
                    disabled={decisionPending}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center whitespace-nowrap space-x-1.5 cursor-pointer"
                  >
                    <CheckCheck className="w-[18px] h-[18px]" />
                    {decisionPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{decisionPending ? 'Đang lưu quyết định…' : 'Duyệt Kịch Bản ➔ Chuyển Producer'}</span>
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED' ? (
                <div className="flex items-center space-x-2">
                  <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg font-bold text-[13px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Video đã được duyệt</span>
                  </span>
                  {canSendBackApproved && (
                    <button
                      onClick={() => handleOpenRejectModal('VIDEO')}
                      disabled={decisionPending || approvedRenderRunning}
                      title={approvedRenderRunning
                        ? 'Đợi kết xuất MP4 xong để trả về'
                        : 'Clip đã duyệt nhưng chưa xuất bản (ví dụ còn lỗi kiểm tra kỹ thuật): trả về Producer sửa'}
                      className="px-3 py-1.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-800 rounded-lg font-bold flex items-center whitespace-nowrap space-x-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Trả về sản xuất</span>
                    </button>
                  )}
                  {canSendBackApproved && approvedRenderRunning && (
                    <span className="text-[13px] text-slate-500 italic">Đợi kết xuất MP4 xong để trả về</span>
                  )}
                  {approvedRenderRunning && (
                    <span className="px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-lg font-bold text-[13px] flex items-center gap-1.5 animate-pulse">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{bgRenderStatus === 'QUEUED' ? 'Đang chờ kết xuất MP4…' : 'Đang render MP4 ngầm…'}</span>
                    </span>
                  )}
                  {bgRenderError && <div role="alert" className="text-[13px] text-amber-800 max-w-sm">
                    <p>{bgRenderError}</p>
                    <button onClick={retryRenderProgress} className="underline font-semibold">Kiểm tra lại tiến độ</button>
                  </div>}
                  {script.videoUrl ? (
                    <button
                      onClick={onOpenPublishModal}
                      className="px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-bold flex items-center space-x-1.5 cursor-pointer"
                      title="Tải video MP4 đã kết xuất"
                    >
                      <Download className="w-4 h-4" />
                      <span>Tải MP4</span>
                    </button>
                  ) : !isRendering && onStartRender ? (
                    <button
                      onClick={onStartRender}
                      className="px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-bold flex items-center space-x-1.5 cursor-pointer"
                      title="Bắt đầu kết xuất MP4"
                    >
                      <Play className="w-4 h-4" />
                      <span>Bắt Đầu Render MP4</span>
                    </button>
                  ) : null}
                </div>
              ) : !videoReviewable ? (
                <span
                  data-testid="video-no-decision"
                  className="px-3 py-1.5 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg font-semibold text-[13px]"
                >
                  {workspaceReadOnly
                    ? 'Không gian làm việc chỉ đọc'
                    : script.videoStatus === 'WITHDRAWN'
                    ? 'Clip đã gỡ xuất bản · không còn duyệt được'
                    : 'Clip chưa được gửi duyệt'}
                </span>
              ) : (
                <>
                  <button
                    onClick={() => setCompareOpen(true)}
                    className="px-3 py-1.5 bg-brand-50 border border-brand-300 hover:bg-brand-100 text-brand-800 rounded-lg font-bold flex items-center space-x-1"
                    title="Đặt hai bản render của clip cạnh nhau"
                  >
                    <Columns2 className="w-4 h-4" />
                    <span>So sánh bản render</span>
                  </button>
                  <button
                    onClick={() => handleOpenRejectModal('VIDEO')}
                    disabled={decisionPending}
                    className="px-3 py-1.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-800 rounded-lg font-bold flex items-center whitespace-nowrap space-x-1 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Yêu Cầu Producer Sửa Clip</span>
                  </button>
                  <button
                    onClick={() => void decide('VIDEO_APPROVED')}
                    disabled={decisionPending || isRendering || videoApprovalBlocked || qaBlocksVideoApproval}
                    title={
                      qaBlocksVideoApproval
                        ? `Video còn ${blockingQaFails.length} lỗi Kiểm định kỹ thuật sẽ chặn xuất bản. Hãy trả về Producer sửa trước khi duyệt.`
                        : videoApprovalBlocked
                          ? 'Cần tải bản dựng Producer thành công trước khi duyệt.'
                          : undefined
                    }
                    aria-busy={decisionPending}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center space-x-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {decisionPending || isRendering ? (
                      <Loader2 className="w-[18px] h-[18px] animate-spin" />
                    ) : (
                      <CheckCheck className="w-[18px] h-[18px]" />
                    )}
                    <span>{decisionPending ? 'Đang lưu quyết định…' : 'Duyệt Video ➔ Kích Hoạt Render MP4'}</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* NỘI DUNG REVIEWER THEO TỪNG CHẾ ĐỘ */}
      {reviewerMode === 'script' ? (
        /* ========================================================================= */
        /* CHẾ ĐỘ 1: THẨM ĐỊNH KỊCH BẢN VĂN BẢN (SCRIPT REVIEW) */
        /* ========================================================================= */
        <div className="studio-columns flex-1 min-h-0 flex overflow-hidden">
          {/* Cột 1: Cấu trúc kịch bản */}
          <aside className="w-72 bg-white border-r border-slate-200 p-4 flex flex-col h-full min-h-0 overflow-hidden shrink-0">
            <span className="font-bold text-[13px] text-slate-500 mb-3">
              Danh Sách Cảnh Cần Duyệt ({script.scenes.length})
            </span>
            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
              {script.scenes.map((sc, i) => {
                const sceneCommentCount = localComments.filter((c) => c.sceneId === sc.id).length;
                return (
                  <div
                    key={sc.id}
                    onClick={() => setActiveSceneId(sc.id)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      sc.id === selectedScene.id
                        ? 'bg-amber-50 border-amber-400 font-semibold shadow-xs ring-2 ring-amber-400/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                      <span className="font-mono font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                        0{i + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {sceneCommentCount > 0 && (
                          <span className="font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded text-xs">
                            💬 {sceneCommentCount}
                          </span>
                        )}
                        <span>{Math.round((sc.durationInFrames || 150) / 30)}s</span>
                      </div>
                    </div>
                    <h4 className="text-[13px] font-bold text-slate-800 line-clamp-1">{sc.title}</h4>
                    <span className="text-xs font-semibold text-amber-700 block mt-0.5 truncate" title={sc.type}>
                      {getSceneTypeLabel(sc.type)}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Cột 2: Nội dung chi tiết kịch bản cần thẩm định */}
          <main className="flex-1 min-h-0 bg-slate-50 p-6 overflow-y-auto custom-scrollbar flex justify-center">
            <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 flex flex-col space-y-5">
              <div className="border-b pb-3 flex justify-between items-center">
                <div>
                  <span
                    className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200"
                    title={selectedScene.type}
                  >
                    {getSceneTypeLabel(selectedScene.type)}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-1">
                    {selectedScene.title}
                  </h2>
                </div>
                <span className="text-[13px] font-mono text-slate-500 font-bold bg-slate-100 px-2 py-1 rounded">
                  ⏱ {Math.round((selectedScene.durationInFrames || 150) / 30)} giây
                </span>
              </div>

              {/* Lời thoại đọc */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <label className="text-[13px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-amber-600" />
                  <span>Lời Thoại Thuyết Minh (Voiceover):</span>
                </label>
                <p className="text-[15px] text-slate-800 leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
                  "{selectedScene.narration || 'Chưa có lời thoại'}"
                </p>
              </div>

              {/* Kiến thức trọng tâm: KaTeX / Biểu đồ / Quiz */}
              {selectedScene.type === 'MATH_FORMULA' && (
                <div className="p-4 bg-brand-50/60 rounded-xl border border-brand-200 space-y-2">
                  <label className="text-[13px] font-bold text-brand-900 block">
                    Công Thức Toán Học (Kiểm tra tính chính xác của KaTeX):
                  </label>
                  <div
                    className="p-4 bg-white rounded-lg border border-brand-200 text-center overflow-x-auto text-lg"
                    dangerouslySetInnerHTML={renderLatexToString((selectedScene as any).latex || '')}
                  />
                  {(selectedScene as any).steps && (
                    <div className="space-y-1 mt-2">
                      <span className="text-[13px] font-bold text-slate-700">
                        Các bước biến đổi:
                      </span>
                      {(selectedScene as any).steps.map((st: any, idx: number) => (
                        <div
                          key={idx}
                          className="text-[13px] text-slate-700 bg-white p-2 rounded border border-slate-100 flex items-center justify-between"
                        >
                          <span>
                            <b>{st.label}:</b> {st.explanation}
                          </span>
                          <span className="font-mono text-brand-600 font-bold text-[13px]">
                            {st.latexSnippet}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {selectedScene.type === 'STEM_QUIZ' && (
                <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2">
                  <label className="text-[13px] font-bold text-amber-900 block">
                    Câu Hỏi Trắc Nghiệm Tương Tác:
                  </label>
                  <p className="font-bold text-slate-900 text-[15px]">
                    {(selectedScene as any).question}
                  </p>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    {(selectedScene as any).options?.map((opt: string, idx: number) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border text-[13px] font-medium ${
                          idx === (selectedScene as any).correctIndex
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {opt} {idx === (selectedScene as any).correctIndex && '✓ (Đáp án đúng)'}
                      </div>
                    ))}
                  </div>
                  <p className="text-[13px] text-slate-600 mt-2 bg-white p-2 rounded border">
                    <b>Giải thích:</b> {(selectedScene as any).explanation}
                  </p>
                </div>
              )}

              {selectedScene.type === 'DATA_CHART' && (
                <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                  <label className="text-[13px] font-bold text-emerald-900 block">
                    Số Liệu Biểu Đồ Thực Nghiệm:
                  </label>
                  <div className="flex gap-2 text-[13px] text-slate-700">
                    <span>
                      Trục X: <b>{(selectedScene as any).xAxisLabel}</b>
                    </span>
                    <span>•</span>
                    <span>
                      Trục Y: <b>{(selectedScene as any).yAxisLabel}</b>
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {(selectedScene as any).dataPoints?.map((dp: any, idx: number) => (
                      <div key={idx} className="p-2 bg-white rounded border text-[13px] text-center">
                        <div className="text-slate-500 text-xs">{dp.label}</div>
                        <div className="font-bold text-slate-800 text-[15px] font-mono">{dp.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedScene.type === 'CHEMICAL_REACTION' && (
                <div className="p-4 bg-rose-50/60 rounded-xl border border-rose-200 space-y-2">
                  <label className="text-[13px] font-bold text-rose-900 block">
                    Thẩm Định Phương Trình & Phản Ứng Hóa Học:
                  </label>
                  <div
                    className="p-3 bg-white rounded-lg border border-rose-200 text-center text-lg"
                    dangerouslySetInnerHTML={renderLatexToString((selectedScene as any).equation || '')}
                  />
                  <div className="grid grid-cols-2 gap-2 text-[13px]">
                    <div className="p-2 bg-white rounded border">
                      <b className="text-slate-700">Chất tham gia:</b>{' '}
                      {(selectedScene as any).reactants}
                    </div>
                    <div className="p-2 bg-white rounded border">
                      <b className="text-slate-700">Sản phẩm:</b> {(selectedScene as any).products}
                    </div>
                  </div>
                  <p className="text-[13px] text-slate-600 bg-white p-2 rounded border">
                    <b>Hiện tượng:</b> {(selectedScene as any).observation}
                  </p>
                </div>
              )}

              {selectedScene.type === 'COMPARISON_SPLIT' && (
                <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2">
                  <label className="text-[13px] font-bold text-amber-900 block">
                    Thẩm Định Đối Chiếu Hai Khái Niệm:
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-[13px]">
                    <div className="p-2.5 bg-brand-50/60 rounded-lg border border-brand-200">
                      <b className="text-brand-900 block mb-1">
                        {(selectedScene as any).topicA?.title}
                      </b>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700 text-[13px]">
                        {(selectedScene as any).topicA?.points?.map((p: string, pIdx: number) => (
                          <li key={pIdx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-2.5 bg-amber-50/60 rounded-lg border border-amber-200">
                      <b className="text-amber-900 block mb-1">
                        {(selectedScene as any).topicB?.title}
                      </b>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700 text-[13px]">
                        {(selectedScene as any).topicB?.points?.map((p: string, pIdx: number) => (
                          <li key={pIdx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[13px] text-slate-600 bg-white p-2 rounded border">
                    <b>Kết luận:</b> {(selectedScene as any).conclusion}
                  </p>
                </div>
              )}

              {selectedScene.type === 'PROCESS_TIMELINE' && (
                <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                  <label className="text-[13px] font-bold text-emerald-900 block">
                    Thẩm Định Chu Trình Sinh Học & Tiến Trình:
                  </label>
                  <p className="font-bold text-slate-800 text-[13px]">
                    {(selectedScene as any).processTitle}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(selectedScene as any).stages?.map((st: any, sIdx: number) => (
                      <div
                        key={sIdx}
                        className="p-2 bg-white rounded-lg border border-emerald-100 text-[13px]"
                      >
                        <span className="font-bold text-emerald-800 block">
                          Pha {sIdx + 1}: {st.title}
                        </span>
                        <span className="text-[13px] text-slate-600 mt-0.5 block">
                          {st.description}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedScene.type === 'ILLUSTRATED_EXPLAINER' && (
                <div className="p-4 bg-fuchsia-50/60 rounded-xl border border-fuchsia-200 space-y-2">
                  <label className="text-[13px] font-bold text-fuchsia-900 block">
                    Thẩm Định Minh Họa Flat Explainer:
                  </label>
                  <p className="font-bold text-slate-800 text-[15px]">{(selectedScene as any).headline}</p>
                  {(selectedScene as any).caption && (
                    <p className="text-[13px] text-slate-600">{(selectedScene as any).caption}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {((selectedScene as any).icons || []).map((ic: any, i: number) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-full bg-white border border-fuchsia-200 text-[13px] text-slate-700"
                      >
                        {ic.label || ic.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedScene.type === 'GEOMETRY_SPACE' && (
                <div className="p-4 bg-cyan-50/60 rounded-xl border border-cyan-200 space-y-2">
                  <label className="text-[13px] font-bold text-cyan-900 block">
                    Thẩm Định Hình Học & Định Lý:
                  </label>
                  <p className="font-bold text-slate-800 text-[13px]">
                    {(selectedScene as any).theoremName}
                  </p>
                  <div
                    className="p-3 bg-white rounded-lg border border-cyan-200 text-center text-lg"
                    dangerouslySetInnerHTML={renderLatexToString(
                      (selectedScene as any).formulaLatex || ''
                    )}
                  />
                  <div className="p-2 bg-white rounded border text-[13px] text-slate-700">
                    <b>Kích thước:</b> a = {(selectedScene as any).dimensions?.a}, b ={' '}
                    {(selectedScene as any).dimensions?.b}, c = {(selectedScene as any).dimensions?.c}
                  </div>
                  <p className="text-[13px] text-slate-600 bg-white p-2 rounded border">
                    <b>Ý nghĩa:</b> {(selectedScene as any).explanation}
                  </p>
                </div>
              )}

              {/* KHUNG GÓP Ý DÀNH RIÊNG CHO PHÂN CẢNH (Scene-Level Comments - Bug 2.1) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MessageSquare className="w-[18px] h-[18px] text-amber-600" />
                    <h3 className="font-bold text-slate-900 text-[13px]">
                      Góp Ý Phân Cảnh Này ({sceneComments.length})
                    </h3>
                  </div>
                  <span className="text-[13px] text-slate-500 font-semibold">
                    Cảnh: {selectedScene.title}
                  </span>
                </div>

                {/* Danh sách góp ý của phân cảnh */}
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {sceneComments.length === 0 ? (
                    <p className="text-center text-slate-400 py-3 text-[13px] italic">
                      Chưa có góp ý nào cho phân cảnh này.
                    </p>
                  ) : (
                    sceneComments.map((cm) => (
                      <CommentCard
                        key={cm.id}
                        comment={cm}
                        onResolve={handleResolveComment}
                        onReopen={handleReopenComment}
                        onDelete={handleDeleteComment}
                        onReply={handleSendReply}
                        replyingToId={replyingToId}
                        setReplyingToId={setReplyingToId}
                        replyInput={replyInput}
                        setReplyInput={setReplyInput}
                        replyFile={replyFile}
                        setReplyFile={setReplyFile}
                        submittingReply={submittingReply}
                        readOnly={!scriptReviewable}
                        canDeleteItem={(item) => {
                          const user = authService.getCurrentUser();
                          if (user.systemRole === 'ADMIN') return true;
                          if (!user.name || !item.author) return true;
                          return item.author.trim() === user.name.trim();
                        }}
                      />
                    ))
                  )}
                </div>

                {/* Form thêm góp ý cho phân cảnh — chỉ hiện khi kịch bản đang ở trạng thái chờ thẩm định */}
                {scriptReviewable && (
                  <form
                    onSubmit={handleAddSceneComment}
                    className="p-3 bg-white border border-amber-200 rounded-xl space-y-2 shadow-2xs"
                  >
                    <label className="font-bold text-amber-900 block text-[13px]">
                      Thêm nhận xét cho phân cảnh {selectedScene.title}:
                    </label>
                    <textarea
                      rows={2}
                      value={sceneCommentInput}
                      onChange={(e) => {
                        const text = e.target.value;
                        setSceneDrafts(drafts => ({ ...drafts, [sceneId]: text }));
                      }}
                      placeholder="Nhập nội dung cần tác giả sửa ở cảnh này..."
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-400"
                    />
                    <AttachmentPicker file={sceneFile} onChange={setSceneFile} disabled={submittingSceneComment} />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingSceneComment || !sceneCommentInput.trim()}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold rounded-lg text-[13px] flex items-center space-x-1 cursor-pointer"
                      >
                        {submittingSceneComment ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        <span>Gửi Nhận Xét Cảnh</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </main>

          {/* Cột 3: Chỉ số AI Sư phạm & Khung Góp Ý Kịch Bản */}
          <aside className="w-80 bg-white border-l border-slate-200 p-5 flex flex-col justify-between overflow-y-auto custom-scrollbar text-[13px] h-full min-h-0 shrink-0">
            <div className="space-y-4">
              <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
                <CheckSquare className="w-[18px] h-[18px] text-amber-600" />
                <div>
                  <h3 className="font-bold text-slate-900">Thẩm Định Kịch Bản (Script QA)</h3>
                  <p className="text-xs text-slate-400">Kiểm tra tính sư phạm & kiến thức</p>
                </div>
              </div>

              <CurriculumCard outcome={script.curriculum} hint="Kịch bản có dạy đúng yêu cầu này không? Hệ thống chỉ bảo đảm đúng lớp và môn." />

              {/* Báo Cáo Kiểm Định Pre-publish QA (Live API) */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 flex items-center gap-1 text-[13px]">
                    <Sparkles className="w-4 h-4 text-brand-600" />
                    Báo Cáo Pre-publish QA:
                  </span>
                  <button
                    onClick={() => void fetchQaReport()}
                    disabled={loadingQa}
                    className="text-xs text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                    title="Chạy lại kiểm định"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingQa ? 'animate-spin' : ''}`} />
                    Quét lại
                  </button>
                </div>

                {qaError && <p role="alert" className="text-rose-700">{qaError}</p>}
                {loadingQa ? (
                  <p className="text-slate-500 italic text-[13px]">Đang phân tích kiểm định kịch bản...</p>
                ) : qaReport ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      {reviewQaPassed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-4 h-4" /> Đạt chuẩn xuất bản
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-rose-100 text-rose-800">
                          <AlertTriangle className="w-4 h-4" /> Có {blockingQaFails.length} lỗi cần sửa
                        </span>
                      )}
                      {reviewQaWarns.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          {reviewQaWarns.length} lưu ý
                        </span>
                      )}
                    </div>

                    {/* Danh sách các vi phạm / kiểm tra */}
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {reviewQaFindings.length > 0 ? (
                        reviewQaFindings.map((f, fIdx) => (
                          <div
                            key={fIdx}
                            className={`p-2 rounded-lg border text-[13px] leading-snug ${
                              f.severity === 'FAIL'
                                ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                                : f.severity === 'WARN'
                                ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                                : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            }`}
                          >
                            <div className="font-bold flex items-center gap-1">
                              <span>[{f.severity}]</span>
                              <span>{f.check}</span>
                            </div>
                            <p className="mt-0.5">{f.message}</p>
                            {f.suggestion && (
                              <p className="mt-1 text-xs italic text-slate-600">
                                💡 Gợi ý: {f.suggestion}
                              </p>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-slate-500 text-[13px] italic">Không phát hiện cảnh báo hay lỗi vi phạm nào.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 text-[13px]">
                    Chưa có kết quả phân tích. Bấm 'Quét lại' để kiểm tra quy chuẩn sư phạm.
                  </p>
                )}
              </div>

              {/* Form Góp Ý Kịch Bản — chỉ hiện khi kịch bản đang ở trạng thái chờ thẩm định */}
              {scriptReviewable && (
                <div className="space-y-2">
                  <label className="font-bold text-slate-700 block text-[13px]">
                    Ghi chú thẩm định kịch bản cho Writer:
                  </label>
                  <textarea
                    rows={4}
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="Nhập nhận xét hoặc chỉ dẫn sửa đổi trước khi duyệt..."
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-[13px] bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}
            </div>

            {scriptReviewable && (
              <div className="pt-3 border-t border-slate-100 space-y-2 shrink-0 mt-4">
                <button
                  onClick={() => void decide('APPROVED')}
                  disabled={decisionPending}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-[13px] flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="w-[18px] h-[18px]" />
                  {decisionPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{decisionPending ? 'Đang lưu quyết định…' : 'Phê Duyệt Kịch Bản (Chuyển Bước 3)'}</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* ========================================================================= */
        /* CHẾ ĐỘ 2: THẨM ĐỊNH VIDEO THÀNH PHẨM (VIDEO QA) */
        /* ========================================================================= */
        <div className="studio-columns flex-1 min-h-0 flex overflow-hidden">
          {/* Cột Trái: Remotion Player trực tiếp để Reviewer thẩm định từng frame hoặc video MP4 */}
          <main className="flex-1 min-h-0 bg-slate-900 p-4 md:p-6 flex flex-col justify-start overflow-y-auto custom-scrollbar">
            <div className="w-full max-w-3xl mx-auto space-y-4 pb-8">
              {/* Header switch between MP4 and Web Player if MP4 is ready */}
              {script.videoUrl && (
                <div className="flex items-center justify-between bg-slate-800/80 p-1.5 rounded-xl border border-slate-700 text-[13px]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { if (videoPlayerSource !== 'mp4') selectPlayer('mp4'); }}
                      className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        videoPlayerSource === 'mp4'
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Video MP4 Kết Xuất</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { if (videoPlayerSource !== 'web') selectPlayer('web'); }}
                      className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        videoPlayerSource === 'web'
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Web Player Trực Tiếp (Bản Dựng Producer)</span>
                    </button>
                  </div>
                  <span className="text-[13px] text-emerald-400 font-semibold px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800">
                    MP4 sẵn sàng
                  </span>
                </div>
              )}

              {compositionError && (
                <div role="alert" className="rounded-xl border border-amber-600 bg-amber-950/40 p-4 text-[15px] text-amber-100 space-y-3">
                  <p>{compositionError}</p>
                  <button type="button" onClick={() => void fetchComposition()} disabled={loadingComposition}
                    className="rounded-lg border border-amber-500 px-3 py-1.5 disabled:opacity-50">
                    Tải lại bản dựng
                  </button>
                </div>
              )}
              {loadingComposition ? (
                <div className="aspect-video bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 gap-2 border border-slate-700">
                  <Loader2 className="w-5 h-5 animate-spin text-brand-400" />
                  <span className="text-[15px]">Đang tải bản dựng Producer...</span>
                </div>
              ) : script.videoUrl && videoPlayerSource === 'mp4' ? (
                <>
                <div className="aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-slate-700">
                  <video
                    ref={mp4Ref}
                    src={script.videoUrl}
                    controls
                    onLoadedMetadata={(e) => {
                      setCurrentSec(e.currentTarget.currentTime);
                      setMp4Ready(true);
                    }}
                    onError={() => setMp4Ready(false)}
                    onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="mt-3 space-y-3">
                  <VideoMetadataPanel projectId={script.id} />
                  <StemProfilePanel script={script} />
                </div>
                </>
              ) : reviewScript ? (
                <div className="space-y-2">
                  {reviewTts.narrationSceneCount > 0 && (
                    <div data-testid="review-narration-bar" className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-[13px] text-slate-200">
                      <span>
                        {narrationReady
                          ? `Giọng đọc đã sẵn sàng cho ${reviewTts.readyAudioCount}/${reviewTts.narrationSceneCount} cảnh, phụ đề chạy theo giọng đọc.`
                          : 'Web Player chưa có giọng đọc. Tải giọng đọc để nghe đúng như video sẽ kết xuất.'}
                      </span>
                      {!narrationReady && (
                        <button
                          type="button"
                          onClick={() => void reviewTts.preloadAllScenes()}
                          disabled={reviewTts.isPreloadingAll}
                          aria-busy={reviewTts.isPreloadingAll}
                          className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                        >
                          {reviewTts.isPreloadingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                          <span>
                            {reviewTts.isPreloadingAll
                              ? 'Đang tải giọng đọc…'
                              : reviewTts.readyAudioCount > 0
                                ? `Tải giọng đọc (${reviewTts.readyAudioCount}/${reviewTts.narrationSceneCount})`
                                : 'Tải giọng đọc'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                  <RemotionPlayerWrapper
                    script={reviewPlayerScript ?? reviewScript}
                    seekTimestampSec={seekTimestampSec}
                    onSeekHandled={clearSeek}
                    onFrameUpdate={(_f, s) => setCurrentSec(s)}
                    stem={stemOverlay ?? null}
                  />
                </div>
              ) : !compositionError ? (
                <p role="status" className="text-[15px] text-slate-400">Đang chuẩn bị bản dựng Producer…</p>
              ) : null}
            </div>
          </main>

          {/* Cột Phải: Kiểm định kỹ thuật tự động & Ghi chú phản biện theo mốc thời gian */}
          <aside className="w-80 bg-white border-l border-slate-200 p-5 flex flex-col justify-between overflow-y-auto custom-scrollbar text-[13px] h-full min-h-0 shrink-0">
            <div className="space-y-4">
              <CurriculumCard outcome={script.curriculum} />
              {/* Pre-publish QA Report visible right inside Tab 2 so Reviewer catches FAILs before approving */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 flex items-center gap-1 text-[13px]">
                    <Sparkles className="w-4 h-4 text-brand-600" />
                    <span>Kiểm định kỹ thuật (Pre-publish QA)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchQaReport()}
                    disabled={loadingQa}
                    className="text-xs text-amber-700 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                    title="Chạy lại kiểm định kỹ thuật"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingQa ? 'animate-spin' : ''}`} />
                    <span>Quét lại</span>
                  </button>
                </div>

                {qaError && <p role="alert" className="text-rose-700 text-[13px]">{qaError}</p>}
                {loadingQa ? (
                  <p className="text-slate-500 italic text-[13px]">Đang kiểm tra kỹ thuật clip…</p>
                ) : qaReport ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span
                        className={`font-bold ${
                          reviewQaPassed ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {reviewQaPassed
                          ? '✓ Đạt kiểm định kỹ thuật'
                          : `✕ Chưa đạt (${blockingQaFails.length} lỗi sẽ chặn xuất bản)`}
                      </span>
                      {reviewQaWarns.length > 0 && (
                        <span className="text-amber-700 font-semibold">{reviewQaWarns.length} cảnh báo</span>
                      )}
                    </div>
                    {!reviewQaPassed && (
                      <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2 leading-snug">
                        {`Nút Duyệt video đã tạm khóa vì còn ${blockingQaFails.length} lỗi kỹ thuật sẽ chặn xuất bản. Hãy bấm "Yêu Cầu Producer Sửa Clip" để Producer khắc phục trước.`}
                      </p>
                    )}
                    <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                      {reviewQaFindings
                        .filter((f) => f.severity === 'FAIL' || f.severity === 'WARN')
                        .map((f, idx) => (
                          <div
                            key={idx}
                            className={`p-2 rounded-lg border text-[13px] leading-snug ${
                              f.severity === 'FAIL'
                                ? 'bg-rose-50 border-rose-200 text-rose-900'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            <span className="font-bold mr-1">[{f.severity}]</span>
                            <span>{f.message}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 text-[13px]">Bấm Quét lại để xem kết quả kiểm định kỹ thuật.</p>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <MessageSquare className="w-[18px] h-[18px] text-brand-600" />
                  <h3 className="font-bold text-slate-900">
                    Ghi Chú Mốc Thời Gian ({timelineComments.length})
                  </h3>
                </div>
                <span className="font-mono text-brand-700 font-bold bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                  {Math.floor(currentSec / 60)
                    .toString()
                    .padStart(2, '0')}
                  :
                  {(Math.floor(currentSec) % 60).toString().padStart(2, '0')}
                </span>
              </div>

              {/* Danh sách bình luận động */}
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {timelineComments.length === 0 ? (
                  <p className="text-center text-slate-400 py-4 text-[13px]">Chưa có nhận xét nào được ghim trên video.</p>
                ) : (
                  timelineComments.map((cm) => (
                    <CommentCard
                      key={cm.id}
                      comment={cm}
                      onResolve={handleResolveComment}
                      onReopen={handleReopenComment}
                      onDelete={handleDeleteComment}
                      onReply={handleSendReply}
                      onSeek={seekToComment}
                      replyingToId={replyingToId}
                      setReplyingToId={setReplyingToId}
                      replyInput={replyInput}
                      setReplyInput={setReplyInput}
                      replyFile={replyFile}
                      setReplyFile={setReplyFile}
                      submittingReply={submittingReply}
                      readOnly={!videoReviewable}
                      canDeleteItem={(item) => {
                        const user = authService.getCurrentUser();
                        if (user.systemRole === 'ADMIN') return true;
                        if (!user.name || !item.author) return true;
                        return item.author.trim() === user.name.trim();
                      }}
                    />
                  ))
                )}
              </div>

              {/* Form thêm nhận xét ghim vào giây — chỉ hiện khi video đang ở trạng thái chờ QA */}
              {videoReviewable && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!canPinComment) return;
                    void handleAddComment(mp4Ref.current?.currentTime ?? currentSec, pinFile)
                      .then((saved) => { if (saved) setPinFile(null); });
                  }}
                  className="p-3 bg-brand-50/50 border border-brand-200 rounded-xl space-y-2"
                >
                  <span className="font-bold text-brand-900 block text-[13px]">
                    Ghim nhận xét tại giây thứ {Math.round(currentSec)}:
                  </span>
                  <textarea
                    rows={2}
                    value={newCommentInput}
                    disabled={isAddingComment}
                    onChange={(e) => setNewCommentInput(e.target.value)}
                    placeholder="Nhập góp ý sư phạm hoặc đồ họa..."
                    className="w-full p-2 border border-brand-300 rounded-lg text-[13px] bg-white focus:outline-none"
                  />
                  <AttachmentPicker file={pinFile} onChange={setPinFile} disabled={isAddingComment} />
                  <button
                    type="submit"
                    disabled={isAddingComment || !canPinComment || !newCommentInput.trim()}
                    aria-busy={isAddingComment}
                    className="w-full py-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-lg flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAddingComment ? 'Đang gửi nhận xét…' : 'Ghim Vào Clip'}</span>
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      )}
      {compareOpen && <ClipCompareModal projectId={script.id} onClose={() => setCompareOpen(false)} />}

      {/* Modal Hàng Đợi Kiểm Định (Review Queue) */}
      {showQueueModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div ref={queueDialog} className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">Hàng Đợi Kiểm Định (Review Queue)</h2>
              </div>
              <button
                onClick={() => setShowQueueModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {queueError && <div role="alert" className="mb-3 text-rose-700">{queueError} <button onClick={() => void handleOpenQueue()} disabled={loadingQueue} className="underline">Tải lại hàng đợi</button></div>}
              {loadingQueue ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                  Đang tải danh sách chờ duyệt...
                </div>
              ) : queueItems.length === 0 && !queueError ? (
                <div className="py-12 text-center text-slate-500">
                  Không có dự án nào đang chờ kiểm định vào lúc này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {queueItems.map((item) => (
                    <div
                      key={item.id}
                      className="py-3.5 flex items-center justify-between hover:bg-slate-50/80 px-3 rounded-xl transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-[15px]">{item.title}</span>
                          <span className="px-2 py-0.5 rounded text-[13px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            {formatSubjectByGrade(item.subject, item.gradeLevel)}
                          </span>
                          {item.videoStatus === 'IN_QA' ? (
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-brand-100 text-brand-700">
                              Chờ duyệt video
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                              Chờ duyệt kịch bản
                            </span>
                          )}
                        </div>
                        <div className="text-[13px] text-slate-500 flex items-center gap-3">
                          <span>Số cảnh: {item.sceneCount}</span>
                          <span>Tác giả: {item.ownerName || 'N/A'}</span>
                          <span>Cập nhật: {new Date(item.updatedAt).toLocaleDateString('vi-VN')}</span>
                        </div>
                      </div>

                      {onOpenProject && (
                        <button
                          onClick={() => {
                            setShowQueueModal(false);
                            onOpenProject(item.id);
                          }}
                          className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[13px] font-bold transition-colors cursor-pointer"
                        >
                          Kiểm định
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowQueueModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-[13px] font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác Nhận Từ Chối & Ghi Lý Do Yêu Cầu Chỉnh Sửa */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div ref={rejectDialog} className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/60">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                  <RotateCcw className="w-[18px] h-[18px]" />
                </div>
                <h2 className="text-[15px] font-bold text-slate-900">
                  {rejectTarget === 'SCRIPT' ? 'Yêu Cầu Writer Sửa Lại Kịch Bản' : 'Yêu Cầu Producer Sửa Clip Video'}
                </h2>
              </div>
              <button
                onClick={() => setRejectModalOpen(false)}
                disabled={decisionPending}
                aria-label="Đóng yêu cầu chỉnh sửa"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-[13px] text-slate-600 leading-relaxed bg-amber-50 border border-amber-200/70 p-3 rounded-xl flex items-start gap-2.5">
                <AlertTriangle className="w-[18px] h-[18px] text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {rejectTarget === 'SCRIPT'
                    ? 'Vui lòng cung cấp lý do từ chối hoặc hướng dẫn sửa đổi sư phạm. Writer sẽ nhìn thấy thông báo này nổi bật ngay trên đầu kịch bản.'
                    : 'Vui lòng ghi rõ các lỗi cần sửa đổi (âm thanh, đồ họa, timing phụ đề hoặc bố cục animation) để Producer chỉnh sửa và kết xuất lại.'}
                </span>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
                  Lý do từ chối & chỉ dẫn sửa đổi <span className="text-rose-500">*</span>:
                </label>
                <textarea
                  rows={4}
                  value={rejectReason}
                  disabled={decisionPending}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={
                    rejectTarget === 'SCRIPT'
                      ? 'Ví dụ: Phân cảnh 2 công thức vận tốc bị sai số mũ; Lời thoại phân cảnh 3 quá dài so với thời lượng 5s...'
                      : 'Ví dụ: Phụ đề chạy từ giây 0:15 bị trễ so với giọng đọc; Animation đồ thị ở cảnh 3 xuất hiện quá nhanh...'
                  }
                  className="w-full p-3 border border-slate-300 rounded-xl text-[13px] focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-slate-50 focus:bg-white resize-none"
                  autoFocus
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                disabled={decisionPending}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-[13px] font-semibold cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReject()}
                disabled={decisionPending || !rejectReason.trim()}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-[13px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {decisionPending && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Gửi Yêu Cầu Chỉnh Sửa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
