import { countNarrationWords, estimateNarrationSeconds } from '../../../utils/narration';
import { StemGroundedAiPanel } from '../../stem/StemGroundedAiPanel';
import React from 'react';
import {
  PlusCircle,
  FileText,
  GitCompare,
  Send,
  ChevronUp,
  ChevronDown,
  Trash2,
  Library,
  Mic,
  Sparkles,
  Split,
  BarChart2,
  Tags,
  ShieldAlert,
  GripVertical,
  Wand2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  Reply,
  Loader2,
  Columns2,
  FileSpreadsheet,
} from 'lucide-react';
import { STEMScript, SceneData } from '../../../types/stem';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import { projectService } from '../../../services';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import { renderLatexToString } from '../../../utils/latex';
import { ComposedBlocksEditor } from './ComposedBlocksEditor';
import { MetaphorPanel } from './MetaphorPanel';
import { decomposeSceneToComposed } from '../../../remotion/lego/decompose';
import { StemErrorNotice } from '../../stem/StemErrorNotice';
import { StemBriefPanel, type StemProgressSummary } from '../../stem/StemBriefPanel';
import { scriptService } from '../../../services/scriptService';
import { useWriterStudio } from './useWriterStudio';
import { AttachmentPicker, CommentAttachment } from '../../files/CommentAttachment';
import { WorkbookImportModal } from '../../modals/WorkbookImportModal';

import type { AiAnalysisResultState } from '../../../hooks/useAiScriptAssistant';
import { segmentationChanged, sceneChanged } from '../../../lib/segmentation';
import { scenesDurationSeconds } from '../../../utils/duration';

const seconds = (scenes: SceneData[]) => Math.round(scenes.reduce((n, s) => n + s.durationInFrames, 0) / 30);

interface WriterStudioProps {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  selectedScene: SceneData;
  setActiveSceneId: (id: string) => void;
  updateSceneProperty: (updater: (s: any) => any) => void;
  handleDeleteScene: (sceneId: string) => void;
  handleMoveScene: (index: number, direction: 'up' | 'down') => void;
  handleReorderScenes: (fromIndex: number, toIndex: number) => void;
  onOpenCreateProjectModal: () => void;
  onOpenVersionDiffModal: () => void;
  onOpenTemplateCatalog: () => void;
  onSetReviewerMode: (mode: 'script' | 'video') => void;
  aiAnalysisResult: AiAnalysisResultState;
  onAiDecision: (decision: 'ACCEPTED' | 'IGNORED') => Promise<void>;
  handleTriggerAiAction: (action: 'resegment' | 'grade' | 'extract' | 'terms') => void;
  isAiRunning?: boolean;
  workspaceReadOnly?: boolean;
  showToast: (message: string, type?: 'success' | 'info' | 'warn' | 'error') => void;
}

export const WriterStudio: React.FC<WriterStudioProps> = ({
  script,
  setScript,
  selectedScene,
  setActiveSceneId,
  updateSceneProperty,
  handleDeleteScene,
  handleMoveScene,
  handleReorderScenes,
  onOpenCreateProjectModal,
  onOpenVersionDiffModal,
  onOpenTemplateCatalog,
  onSetReviewerMode,
  aiAnalysisResult,
  onAiDecision,
  handleTriggerAiAction,
  isAiRunning = false,
  workspaceReadOnly = false,
  showToast,
}) => {
  const proposal = aiAnalysisResult?.proposal;
  const hasChanges = proposal && segmentationChanged(proposal.original, proposal.scenes);
  const {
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
  } = useWriterStudio({
    script,
    setScript,
    selectedScene,
    updateSceneProperty,
    handleDeleteScene,
    workspaceReadOnly,
    showToast,
  });

  const [stemProgress, setStemProgress] = React.useState<StemProgressSummary | null>(null);
  const [importing, setImporting] = React.useState(false);
  // Counts imports, so the STEM panel opens again on what the file wrote.
  const [imports, setImports] = React.useState(0);
  React.useEffect(() => {
    setStemProgress(null);
    setImporting(false);
  }, [script.id]);

  const saveBeforeImport = async () => {
    await sceneSaveQueue.flush(script.id);
    await stemPanel.current?.saveChanges();
  };
  const showImported = async () => {
    setImporting(false);
    try {
      const fresh = await sceneSaveQueue.reloadDraft(script.id, (id) => projectService.getProjectById(id));
      if (activeProject.current !== fresh.id) return;
      setScript(fresh);
      setActiveSceneId(fresh.scenes[0]?.id || '');
      setImports((n) => n + 1);
      showToast('Đã áp dụng nội dung từ Excel vào kịch bản.', 'success');
    } catch {
      showToast('Đã áp dụng nội dung từ Excel, nhưng chưa hiện được bản mới. Hãy tải lại trang.', 'warn');
    }
  };

  // From the scenes being edited: the cached project total lags behind unsaved/inspector edits.
  const totalDurationSec = scenesDurationSeconds(script.scenes, script.fps);
  const qaDurationWarning =
    totalDurationSec < 20
      ? 'Dưới ngưỡng 20s QA'
      : totalDurationSec > 180
      ? 'Dài hơn khuyến nghị 180s'
      : null;

  return (
    <section aria-busy={isSubmitting} className="studio-workspace flex-1 min-h-0 flex flex-col overflow-hidden">
      <fieldset disabled={isSubmitting || isSyncingDurations || mutations.pending} className="min-w-0 min-h-0 flex-1 flex flex-col overflow-hidden border-0 p-0 m-0">
      {statusAllowsEdit && lease.error && <p role="alert" className="bg-amber-50 p-3 text-[15px] text-amber-900">{lease.error} <button type="button" onClick={lease.retry} className="underline">Thử lại</button></p>}
      {statusAllowsEdit && lease.heldBy && <p role="status" className="bg-amber-50 p-3 text-[15px] text-amber-900">{lease.heldBy} đang chỉnh sửa kịch bản này. Bạn đang xem ở chế độ chỉ đọc; bạn sửa được khi họ đóng trình soạn (chậm nhất 90 giây sau khi họ rời đi). <button type="button" onClick={lease.retry} className="underline">Thử lại</button></p>}
      {!statusAllowsEdit && !workspaceReadOnly && <p role="status" className="bg-amber-50 p-3 text-[15px] text-amber-900">Kịch bản đã gửi duyệt hoặc được khóa xuất bản. Bạn vẫn có thể xem nội dung và góp ý; chỉ chỉnh sửa sau khi Reviewer yêu cầu sửa lại.</p>}
      {commentsError && <div role="alert" className="bg-amber-50 p-3 text-[15px]"><p>{commentsError}</p><button onClick={() => void fetchComments()} className="underline">Tải lại góp ý</button></div>}
      {/* Top Bar Writer */}
      <div className="studio-toolbar bg-white border-b border-slate-200 px-6 py-2.5 flex flex-wrap gap-x-3 gap-y-2 justify-between items-center text-[13px] shrink-0 z-10 shadow-2xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="px-2 py-0.5 rounded bg-brand-50 text-brand-700 font-bold border border-brand-200 whitespace-nowrap">
            WRITER SCRIPT STUDIO
          </span>
          <span className="text-slate-300">/</span>
          <h1 className="text-[15px] font-bold text-slate-900">{script.title}</h1>
          <span className="text-xs px-2 py-0.5 rounded bg-brand-100 text-brand-700 font-bold whitespace-nowrap">
            {script.curriculum ? `${script.curriculum.programme} ${script.curriculum.grade}` : script.gradeLevel || 'Chưa có lớp'}
          </span>
          {script.id && !script.curriculum && <span className="text-xs font-semibold text-amber-700">Chưa đối chiếu chương trình</span>}
          <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono whitespace-nowrap">
            Trạng thái: <b>{script.scriptStatus}</b>
          </span>

          {/* Tab chuyển đổi giữa Soạn Phân Cảnh và Hồ Sơ STEM (P4-Q03) */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 ml-2">
            <button
              onClick={() => setActiveStudioTab('SCENES')}
              className={`px-3 py-1 rounded-md font-bold flex items-center gap-1.5 whitespace-nowrap transition-all text-[13px] ${
                activeStudioTab === 'SCENES'
                  ? 'bg-white text-brand-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Phân Cảnh</span>
            </button>
            {!isStemUnavailable && (
              <>
                <button
                  onClick={() => setActiveStudioTab('STEM_BRIEF')}
                  className={`px-3 py-1 rounded-md font-bold flex items-center gap-1.5 whitespace-nowrap transition-all text-[13px] cursor-pointer ${
                    activeStudioTab === 'STEM_BRIEF'
                      ? 'bg-white text-brand-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-brand-600" />
                  <span>Hồ Sơ STEM</span>
                  {stemProgress?.isLoaded &&
                  (stemProgress.effectiveMode === 'STRICT' || stemProgress.effectiveMode === 'ADVISORY') ? (
                    stemProgress.missingCount > 0 ? (
                      <span className="text-xs px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 font-semibold border border-amber-300">
                        (Thiếu {stemProgress.missingCount} mục)
                      </span>
                    ) : (
                      <span className="text-xs px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-700 font-semibold border border-emerald-300">
                        ✓ Sẵn sàng
                      </span>
                    )
                  ) : (
                    <span className="text-[11px] px-1 py-0.2 rounded bg-amber-100 text-amber-800 font-semibold border border-amber-300">
                      DRAFT
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStudioTab('SPLIT')}
                  title="Xem song song Kịch bản và Hồ sơ STEM trên cùng một màn hình"
                  className={`hidden lg:flex px-2.5 py-1 rounded-md font-bold items-center gap-1 whitespace-nowrap transition-all text-[13px] cursor-pointer ${
                    activeStudioTab === 'SPLIT'
                      ? 'bg-white text-brand-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns2 className="w-4 h-4 text-brand-600" />
                  <span>Song song</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {!workspaceReadOnly && (
            <button
              onClick={onOpenCreateProjectModal}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold flex items-center whitespace-nowrap space-x-1 shadow-2xs"
            >
              <PlusCircle className="w-4 h-4 text-brand-600" />
              <span>+ Đề Tài Mới</span>
            </button>
          )}
          <button
            onClick={onOpenVersionDiffModal}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold flex items-center whitespace-nowrap space-x-1 shadow-2xs"
          >
            <GitCompare className="w-4 h-4 text-brand-600" />
            <span>Lịch sử phiên bản</span>
          </button>
          {statusAllowsEdit && script.id && (
            <button
              onClick={() => setImporting(true)}
              disabled={!canEdit}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold flex items-center whitespace-nowrap space-x-1 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="w-4 h-4 text-brand-600" />
              <span>Nhập từ Excel</span>
            </button>
          )}
          {/* Nút gửi sang Reviewer (Bước 1 -> Bước 2) — ẩn khi kịch bản đã khóa theo quy trình */}
          {statusAllowsEdit ? (
            <button
              onClick={mutations.wrap(async () => {
                if (isSubmitting || !canEdit) return;
                setIsSubmitting(true);
                try {
                  const savedDraft = await sceneSaveQueue.saveNow(script.id,script.scenes);
                  const latestScriptRevision =
                    typeof savedDraft?.draftRevision === 'number'
                      ? savedDraft.draftRevision
                      : sceneSaveQueue.getDraftRevision(script.id) ?? script.draftRevision ?? stemTarget?.scriptRevision;
                  if(!isStemUnavailable&&stemTarget&&stemPanel.current){
                    stemPanel.current.assertSubmitReady();
                    const saved=await stemPanel.current.saveForSubmit();
                    if(saved.brief){
                      const validation=await scriptService.validateStem(script.id,stemTarget.versionId,{
                        expectedBriefRevision:saved.revision,
                        expectedScriptRevision:latestScriptRevision ?? stemTarget.scriptRevision,phase:'SCRIPT',
                      });
                      if(validation.findings.length)showToast(`STEM ${validation.effectiveMode}: ${validation.findings.length} cảnh báo cần Reviewer xem xét.`,'info');
                    }
                  }
                  // An untouched OFF legacy record has no aggregate to validate; preserve that flow.
                  // OFF/ADVISORY findings do not become a client-only STRICT gate.
                  await projectService.submitForReview(script.id);
                  const fresh = await projectService.getProjectById(script.id);
                  if (activeProject.current !== fresh.id) return;
                  setScript(fresh);
                  setActiveSceneId(fresh.scenes[0]?.id || '');
                  showToast('Kịch bản đã được lưu và gửi vào hàng đợi thẩm định.', 'success');
                  onSetReviewerMode('script');
                } catch (error: any) {
                  setStemSubmitError(error);
                  if (error?.code !== 'STEM_VALIDATION_FAILED') {
                    showToast(error.message || 'Không gửi được kịch bản. Vui lòng thử lại.', 'error');
                  }
                } finally {
                  setIsSubmitting(false);
                }
              })}
              disabled={isSubmitting || !canEdit}
              className="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold flex items-center whitespace-nowrap space-x-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Đang lưu và gửi duyệt…' : 'Gửi Kịch Bản Cho Reviewer Thẩm Định (Bước 1 ➔ 2)'}</span>
            </button>
          ) : (
            <span className={`px-3 py-1.5 rounded-lg border font-bold flex items-center whitespace-nowrap gap-1.5 ${
              script.scriptStatus === 'APPROVED'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}>
              {script.scriptStatus === 'APPROVED' ? (
                <><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span>Kịch bản đã được duyệt</span></>
              ) : (
                <><Clock className="w-4 h-4 text-amber-600" /><span>Đang chờ Reviewer thẩm định</span></>
              )}
            </span>
          )}
        </div>
      </div>

      {/* Banner Cảnh Báo Lý Do Bị Reviewer Yêu Cầu Chỉnh Sửa */}
      {script.scriptStatus === 'CHANGE_REQUESTED' && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-start gap-3.5 text-amber-900 shrink-0 z-10 animate-in fade-in">
          <div className="p-1 rounded-lg bg-amber-100 text-amber-700 shrink-0 mt-0.5">
            <AlertTriangle className="w-[18px] h-[18px] text-amber-700" />
          </div>
          <div className="flex-1 text-[13px] space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-[13px]">
                Yêu cầu chỉnh sửa từ Reviewer {rejectionVersion ? `(Bản v${rejectionVersion})` : ''}:
              </span>
              <span className="text-xs px-2 py-0.5 rounded font-bold bg-amber-200 text-amber-900">
                Cần sửa đổi
              </span>
            </div>
            <div className="bg-white/90 p-2.5 rounded-lg border border-amber-300/60 text-slate-800 font-medium leading-relaxed shadow-2xs">
              {rejectionNote ? (
                <span>&ldquo;{rejectionNote}&rdquo;</span>
              ) : (
                <span className="text-slate-500 italic">
                  Reviewer đã trả lại kịch bản yêu cầu chỉnh sửa. Vui lòng rà soát lại các phân cảnh theo góp ý và bấm gửi lại sau khi hoàn thiện.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <StemErrorNotice
        error={stemSubmitError ?? (isStemUnavailable ? null : stemTargetError)}
        validationModal
        onReload={() => window.location.reload()}
        onRetryReady={() => setStemSubmitError(null)}
        onOpenStemBrief={
          !isStemUnavailable
            ? () => {
                setStemSubmitError(null);
                setActiveStudioTab('STEM_BRIEF');
              }
            : undefined
        }
        onJumpToFinding={
          !isStemUnavailable
            ? (finding) => {
                setStemSubmitError(null);
                setActiveStudioTab('STEM_BRIEF');
                stemPanel.current?.focusFinding(finding);
              }
            : undefined
        }
      />
      <div className={activeStudioTab === 'SPLIT' ? 'flex-1 min-h-0 flex overflow-hidden' : 'flex-1 min-h-0 flex flex-col overflow-hidden'}>
        <div
          hidden={activeStudioTab !== 'SCENES' && activeStudioTab !== 'SPLIT'}
          className={
            activeStudioTab === 'SCENES'
              ? 'studio-columns flex-1 min-h-0 flex overflow-hidden'
              : activeStudioTab === 'SPLIT'
              ? 'studio-columns flex-1 min-w-0 min-h-0 flex overflow-hidden'
              : 'hidden'
          }
        >
        {/* Cột 1: Cấu trúc phân cảnh (Cho phép Thêm / Xóa / Đổi thứ tự) */}
        <aside className="w-72 bg-white border-r border-slate-200 p-4 flex flex-col h-full min-h-0 overflow-hidden shrink-0">
          <div className="flex items-center justify-between gap-1.5 mb-2 text-[13px]">
            <span className="font-bold text-slate-500 shrink-0">
              Phân Cảnh ({script.scenes.length})
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <span className={`font-semibold font-mono ${qaDurationWarning ? 'text-amber-700' : 'text-brand-600'}`}>
                {totalDurationSec}s
              </span>
              {qaDurationWarning && (
                <span
                  data-testid="qa-duration-warning"
                  title={totalDurationSec < 20
                    ? 'Clip phải dài ít nhất 20s mới qua kiểm định xuất bản (QA). Hãy bổ sung nội dung hoặc tăng thời lượng các phân cảnh.'
                    : 'Clip nên dài tối đa 180s (3 phút). Đây chỉ là cảnh báo: clip dài hơn vẫn gửi duyệt và xuất bản được.'}
                  className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-xs font-semibold truncate"
                >
                  · {qaDurationWarning}
                </span>
              )}
            </div>
          </div>

          {/* Google Vids: Batch Auto-Fit All Scenes with Backend Sync */}
          {statusAllowsEdit && (
            <button
              onClick={handleSyncDurationsWithBackend}
              disabled={isSyncingDurations || !canEdit}
              className="w-full mb-3 px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-[13px] font-bold border border-brand-200 flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-50"
              title="Đồng bộ thời lượng tất cả phân cảnh theo giọng đọc TTS chuẩn Whisper (POST /scripts/{id}/sync-durations)"
            >
              <Clock className={`w-4 h-4 text-brand-600 ${isSyncingDurations ? 'animate-spin' : ''}`} />
              <span>{isSyncingDurations ? 'Đang Khớp Thời Lượng...' : '⚡ Khớp Thời Lượng Giọng Đọc'}</span>
            </button>
          )}

          {/* Danh sách cảnh */}
          <div className="space-y-2 flex-1 overflow-y-auto pr-1">
            {script.scenes.map((sc, i) => {
              const isDragging = draggedSceneIdx === i;
              const isOver = dragOverSceneIdx === i && draggedSceneIdx !== i;
              const isSelected = sc.id === selectedScene?.id;

              return (
                <div
                  key={sc.id}
                  draggable={canEdit}
                  onDragStart={(e) => {
                    setDraggedSceneIdx(i);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSceneIdx !== i) setDragOverSceneIdx(i);
                  }}
                  onDragEnd={() => {
                    setDraggedSceneIdx(null);
                    setDragOverSceneIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canEdit && draggedSceneIdx !== null && draggedSceneIdx !== i) {
                      handleReorderScenes(draggedSceneIdx, i);
                    }
                    setDraggedSceneIdx(null);
                    setDragOverSceneIdx(null);
                  }}
                  onClick={() => setActiveSceneId(sc.id)}
                  className={`p-3 rounded-xl border cursor-pointer text-[13px] space-y-1.5 transition-all select-none ${
                    isDragging
                      ? 'opacity-40 border-dashed border-brand-400 scale-[0.98]'
                      : isOver
                      ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-400 scale-[1.01]'
                      : isSelected
                      ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-500/20'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-1.5">
                      {canEdit && (
                        <span
                          className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 transition-colors p-0.5"
                          title="Kéo thả chuột để thay đổi thứ tự phân cảnh"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                      )}
                      <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-brand-100 text-brand-800">
                        0{i + 1}
                      </span>
                      <span className="font-mono text-slate-400">
                        {Math.round((sc.durationInFrames || 150) / 30)}s
                      </span>
                      {comments.some((c) => c.sceneId === sc.id) && (
                        <span className="font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded text-xs">
                          💬 {comments.filter((c) => c.sceneId === sc.id).length}
                        </span>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        {i > 0 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveScene(i, 'up');
                            }}
                            className="text-slate-400 hover:text-brand-600 p-0.5"
                            title="Di chuyển lên"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {i < script.scenes.length - 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveScene(i, 'down');
                            }}
                            className="text-slate-400 hover:text-brand-600 p-0.5"
                            title="Di chuyển xuống"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSceneWithStemCheck(sc.id);
                          }}
                          className="text-slate-300 hover:text-rose-600 p-0.5"
                          title="Xóa cảnh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[13px] font-bold text-slate-800 line-clamp-1">{sc.title}</p>
                  <span className="text-xs font-semibold text-brand-600 block truncate" title={sc.type}>
                    {getSceneTypeLabel(sc.type)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Nút Thêm Cảnh Mới từ Kho Template do Admin quản lý */}
          {statusAllowsEdit && (
            <fieldset disabled={!canEdit} className="pt-3 border-t border-slate-100 space-y-1.5">
              <button
                type="button"
                onClick={onOpenTemplateCatalog}
                className="w-full py-2 bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold rounded-lg border border-brand-200 flex items-center justify-center gap-1.5 shadow-2xs text-[13px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-50"
              >
                <Library className="w-4 h-4 text-brand-600" />
                <span>+ Kho Template STEM</span>
              </button>
            </fieldset>
          )}
        </aside>

        {/* Cột 2: KHÔNG GIAN SOẠN THẢO KỊCH BẢN CHI TIẾT */}
        <main className="flex-1 min-h-0 bg-slate-50 p-6 overflow-y-auto custom-scrollbar flex justify-center">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 flex flex-col space-y-5">
            {/* Góp Ý Của Reviewer Dành Cho Phân Cảnh Này (Bug 2.1 & Bug 2.2) */}
            {sceneComments.length > 0 && (
              <div className="p-4 bg-amber-50/80 border border-amber-300 rounded-xl space-y-2.5 text-[13px] animate-in fade-in">
                <div className="flex items-center justify-between border-b border-amber-200/70 pb-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <MessageSquare className="w-[18px] h-[18px] text-amber-600" />
                    <span>Góp ý từ Reviewer cho cảnh này ({sceneComments.length}):</span>
                  </div>
                </div>
                <div className="space-y-2">
                  {sceneComments.map((cm) => (
                    <div key={cm.id} className="p-3 rounded-lg bg-white border border-amber-200 text-slate-800 space-y-1.5 shadow-2xs">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-slate-800">
                          {cm.author || 'Reviewer'}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          cm.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {cm.status === 'RESOLVED' ? 'Đã giải quyết' : 'Cần sửa đổi'}
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-700 leading-relaxed">{cm.content}</p>
                      <CommentAttachment comment={cm} />

                      {/* Nested Replies */}
                      {cm.replies && cm.replies.length > 0 && (
                        <div className="ml-3 pl-2.5 border-l-2 border-amber-300 space-y-1 pt-1">
                          {cm.replies.map((reply) => (
                            <div key={reply.id} className="text-[13px] bg-slate-50 p-2 rounded border border-slate-100">
                              <span className="font-bold text-slate-700">{reply.author || 'Writer'}: </span>
                              <span className="text-slate-600">{reply.content}</span>
                              <CommentAttachment comment={reply} />
                            </div>
                          ))}
                        </div>
                      )}

                      {statusAllowsEdit && (
                        <>
                          {cm.status !== 'RESOLVED' && (
                            <button
                              type="button"
                              disabled={mutations.pending || !canEdit}
                              className="text-emerald-700 underline disabled:opacity-50"
                              onClick={() => void resolveNote(cm.id)}
                            >
                              Đánh dấu đã sửa
                            </button>
                          )}
                          {/* Reply button */}
                          <div className="pt-1 flex items-center justify-end">
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => {
                                if (replyingToId === cm.id) {
                                  setReplyingToId(null);
                                } else {
                                  setReplyingToId(cm.id);
                                  setReplyInput('');
                                }
                              }}
                              className="text-xs text-amber-800 hover:text-amber-900 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Reply className="w-3.5 h-3.5" /> Trả lời Reviewer
                            </button>
                          </div>

                          {replyingToId === cm.id && (
                            <div className="pt-1 space-y-1.5">
                              <textarea
                                rows={2}
                                value={replyInput}
                                onChange={(e) => setReplyInput(e.target.value)}
                                placeholder="Nhập nội dung phản hồi cho Reviewer..."
                                className="w-full p-2 text-[13px] border border-amber-300 rounded-lg bg-amber-50/30 focus:bg-white focus:outline-none"
                                autoFocus
                              />
                              <AttachmentPicker file={replyFile} onChange={setReplyFile} disabled={submittingReply} />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingToId(null);
                                    setReplyInput('');
                                  }}
                                  className="px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  disabled={submittingReply || !replyInput.trim()}
                                  onClick={() => void handleSendReply(cm.id)}
                                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  {submittingReply && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                  <span>Gửi Phản Hồi</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 1. Tiêu Đề Cảnh (Cho Phép Writer Sửa Trực Tiếp) */}
            <fieldset disabled={!canEdit} className="min-w-0 flex flex-col space-y-5 border-0 p-0 m-0">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                <label className="text-[13px] font-bold text-slate-700">
                  Tiêu Đề Phân Cảnh (Scene Title):
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs text-brand-600 font-bold bg-brand-50 px-2 py-0.5 rounded border border-brand-200"
                    title={selectedScene.type}
                  >
                    {getSceneTypeLabel(selectedScene.type)}
                  </span>
                  {statusAllowsEdit && selectedScene.type !== 'COMPOSED' && (
                    <button
                      type="button"
                      onClick={() => {
                        updateSceneProperty((s) => decomposeSceneToComposed(s));
                        showToast('Đã tách mẫu cố định thành Cảnh Lắp Ghép Tự Do (COMPOSED) để thêm/sửa từng khối độc lập!', 'info');
                      }}
                      className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-brand-50 hover:bg-brand-600 text-brand-700 hover:text-white border border-brand-200 transition-colors cursor-pointer"
                      title="Tách cảnh cố định này thành các khối rời tự do (COMPOSED) để thêm mũi tên, ghi chú, công thức, biểu đồ tùy ý"
                    >
                      🧩 Phá khung ➔ Cảnh Tự Do
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={selectedScene.title}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, title: e.target.value }))}
                placeholder="VD: Khảo sát định luật bảo toàn cơ năng..."
                className="w-full text-[15px] font-bold text-slate-900 p-2.5 border border-slate-200 rounded-xl focus:border-brand-500 focus:outline-none shadow-2xs"
              />
            </div>

            {/* 2. Lời Thoại Thuyết Minh (TTS Audio Script) với Đếm Từ */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <label className="text-[13px] font-bold text-slate-700 flex items-center space-x-1.5">
                  <Mic className="w-4 h-4 text-brand-600" />
                  <span>Lời Thoại Thuyết Minh (Giọng Đọc AI Đọc):</span>
                </label>
                <span className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                  {wordsCount} từ (~{Math.round(wordsCount / 2.2)}s đọc)
                </span>
              </div>

              <textarea
                rows={5}
                value={selectedScene.narration}
                onChange={(e) => {
                  const val = e.target.value;
                  const words = countNarrationWords(val);
                  const estSeconds = estimateNarrationSeconds(words, 3);
                  updateSceneProperty((s) => ({
                    ...s,
                    narration: val,
                    durationInFrames: estSeconds * 30,
                  }));
                }}
                placeholder="Nhập lời giảng sư phạm để AI đọc thuyết minh cho phân cảnh này..."
                className="w-full text-[15px] text-slate-800 p-3.5 border border-slate-200 rounded-xl focus:border-brand-500 focus:outline-none leading-relaxed shadow-2xs"
              />

              {/* Công cụ ước tính thời lượng theo số từ (chỉ hiện khi được phép sửa) */}
              {statusAllowsEdit && (
                <div className="flex gap-2 mt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const estSeconds = estimateNarrationSeconds(wordsCount, 3);
                      updateSceneProperty((s) => ({
                        ...s,
                        durationInFrames: estSeconds * 30,
                      }));
                      showToast(`Đã đặt thời lượng ước tính ${estSeconds}s theo số từ; chưa đo bằng TTS.`, 'info');
                    }}
                    className="text-[13px] px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold border border-amber-200 flex items-center gap-1 cursor-pointer"
                    title="Tự động tính toán lại thời lượng phân cảnh theo độ dài lời thoại"
                  >
                    <span>Ước Tính Thời Lượng</span>
                  </button>
                </div>
              )}

              {/* Google Vids: Real-time Pacing Status & Contextual Template Suggestion */}
              <div className="space-y-2 mt-3 pt-3 border-t border-slate-100">
                {/* Pacing Status Bar */}
                <div
                  className={`p-2.5 rounded-xl border text-[13px] flex items-center justify-between transition-all ${
                    isPacingTight
                      ? 'bg-amber-50/90 border-amber-300 text-amber-900'
                      : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isPacingTight ? (
                      <AlertTriangle className="w-[18px] h-[18px] text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-[18px] h-[18px] text-emerald-600 shrink-0" />
                    )}
                    <div className="text-[13px] leading-tight">
                      <span className="font-bold">
                        {isPacingTight ? 'Cảnh có thể quá ngắn so với lời thoại' : 'Thời lượng phù hợp với ước tính theo số từ'}
                      </span>
                      <span className="block text-slate-500 text-xs mt-0.5">
                        Ước tính đọc: ~{estimatedReadSec}s | Thời lượng cảnh: {currentSceneSec}s ({selectedScene.durationInFrames || 150} frames)
                      </span>
                    </div>
                  </div>

                  {statusAllowsEdit && isPacingTight && (
                    <button
                      type="button"
                      onClick={() => handleAutoFitDuration(selectedScene.narration || '')}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-[13px] shrink-0 cursor-pointer shadow-2xs flex items-center gap-1"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Khớp Ngay ({recommendedSec}s)</span>
                    </button>
                  )}
                </div>

                {/* Contextual Template Suggestion */}
                {statusAllowsEdit && suggestedTemplate && (
                  <div className=" bg-brand-50/90 border border-brand-200 rounded-xl p-3 flex items-center justify-between shadow-2xs animate-fade-in">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center shrink-0">
                        <Sparkles className="w-[18px] h-[18px] animate-pulse" />
                      </div>
                      <div className="text-[13px] text-brand-950">
                        <div className="font-bold flex items-center gap-1">
                          <span>Gợi ý bố cục thông minh (Google Vids):</span>
                          <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-brand-200/60 text-brand-800">
                            {suggestedTemplate.keyword}
                          </span>
                        </div>
                        <p className="text-xs text-brand-800/80 mt-0.5">
                          Lời thoại có từ khóa STEM chuyên ngành, chuyển sang mẫu <b>{suggestedTemplate.title}</b>?
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplySuggestedTemplate(suggestedTemplate)}
                      className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-lg text-[13px] shrink-0 cursor-pointer flex items-center gap-1 transition-all"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Áp Dụng Mẫu Này</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 3. Nội Dung Trọng Tâm: KaTeX / Biểu Đồ / Quiz / Hóa Học / So Sánh / Chu Trình / Hình Học */}
            {selectedScene.type === 'MATH_FORMULA' && (
              <div className="p-4 bg-brand-50/70 border border-brand-200 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[13px] font-bold text-brand-950 block">
                    Công Thức Toán Học (Mã LaTeX KaTeX):
                  </label>
                  <span className="text-xs text-brand-600 font-mono">Render trực tiếp</span>
                </div>

                <textarea
                  rows={2}
                  value={(selectedScene as any).latex || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, latex: e.target.value }))}
                  placeholder="VD: f(x) = ax^2 + bx + c hoặc \int_{a}^{b} f(x)dx"
                  className="w-full p-2.5 border border-brand-300 rounded-xl font-mono text-[13px] text-brand-900 bg-white shadow-2xs"
                />

                {/* Xem trước KaTeX trực tiếp */}
                <div>
                  <span className="text-xs text-brand-700 font-bold block mb-1">
                    Xem Trước Hiển Thị Toán Học:
                  </span>
                  <div
                    className="p-3 bg-white rounded-xl border border-brand-200 text-center text-lg overflow-x-auto"
                    dangerouslySetInnerHTML={renderLatexToString((selectedScene as any).latex || '')}
                  />
                </div>
              </div>
            )}

            {selectedScene.type === 'STEM_QUIZ' && (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-amber-950 block">
                  Câu Hỏi Trắc Nghiệm Ôn Tập:
                </label>
                <input
                  type="text"
                  value={(selectedScene as any).question || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, question: e.target.value }))}
                  placeholder="Nhập câu hỏi trắc nghiệm..."
                  className="w-full p-2.5 border border-amber-300 rounded-xl text-[13px] bg-white font-bold text-slate-800"
                />

                <div className="space-y-1.5">
                  <span className="text-[13px] font-bold text-amber-900 block">4 Phương Án Trả Lời:</span>
                  {(selectedScene as any).options?.map((opt: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correctQuiz"
                        checked={idx === (selectedScene as any).correctIndex}
                        onChange={() => updateSceneProperty((s) => ({ ...s, correctIndex: idx }))}
                        className="text-emerald-600"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const newOpts = [...(selectedScene as any).options];
                          newOpts[idx] = e.target.value;
                          updateSceneProperty((s) => ({ ...s, options: newOpts }));
                        }}
                        className="flex-1 p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-[13px] font-bold text-amber-900 block mb-1">
                    Giải Thích Đáp Án:
                  </label>
                  <textarea
                    rows={2}
                    value={(selectedScene as any).explanation || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
              </div>
            )}

            {selectedScene.type === 'DATA_CHART' && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-emerald-950 block">Biểu Đồ Số Liệu Thống Kê:</label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-xs text-slate-600 font-bold block mb-1">Nhãn Trục X:</span>
                    <input
                      type="text"
                      value={(selectedScene as any).xAxisLabel || ''}
                      onChange={(e) => updateSceneProperty((s) => ({ ...s, xAxisLabel: e.target.value }))}
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                    />
                  </div>
                  <div>
                    <span className="text-xs text-slate-600 font-bold block mb-1">Nhãn Trục Y:</span>
                    <input
                      type="text"
                      value={(selectedScene as any).yAxisLabel || ''}
                      onChange={(e) => updateSceneProperty((s) => ({ ...s, yAxisLabel: e.target.value }))}
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedScene.type === 'CHEMICAL_REACTION' && (
              <div className="p-4 bg-rose-50/70 border border-rose-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-rose-950 block">
                  Soạn Thảo Phản Ứng Hóa Học & Phương Trình:
                </label>
                <div>
                  <span className="text-xs text-rose-700 font-bold block mb-1">
                    Phương Trình Hóa Học (LaTeX):
                  </span>
                  <input
                    type="text"
                    value={(selectedScene as any).equation || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, equation: e.target.value }))}
                    className="w-full p-2 border border-rose-300 rounded-xl font-mono text-[13px] bg-white text-rose-900"
                  />
                </div>
                <div>
                  <span className="text-xs text-rose-700 font-bold block mb-1">Xem trước phương trình:</span>
                  <div
                    className="p-2.5 bg-white rounded-xl border border-rose-200 text-center text-base"
                    dangerouslySetInnerHTML={renderLatexToString((selectedScene as any).equation || '')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-xs text-slate-600 font-bold block mb-1">Chất tham gia:</span>
                    <input
                      type="text"
                      value={(selectedScene as any).reactants || ''}
                      onChange={(e) => updateSceneProperty((s) => ({ ...s, reactants: e.target.value }))}
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                    />
                  </div>
                  <div>
                    <span className="text-xs text-slate-600 font-bold block mb-1">Sản phẩm:</span>
                    <input
                      type="text"
                      value={(selectedScene as any).products || ''}
                      onChange={(e) => updateSceneProperty((s) => ({ ...s, products: e.target.value }))}
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                    />
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Hiện tượng quan sát:</span>
                  <textarea
                    rows={2}
                    value={(selectedScene as any).observation || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, observation: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
              </div>
            )}

            {selectedScene.type === 'COMPARISON_SPLIT' && (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-amber-950 block">
                  Soạn Thảo Nội Dung So Sánh Đối Chiếu:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-xs text-brand-700 font-bold block mb-1">
                      Chủ Đề A (Cột Trái):
                    </span>
                    <input
                      type="text"
                      placeholder="Tiêu đề A"
                      value={(selectedScene as any).topicA?.title || ''}
                      onChange={(e) =>
                        updateSceneProperty((s) => ({
                          ...s,
                          topicA: { ...(s as any).topicA, title: e.target.value },
                        }))
                      }
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white mb-1 font-medium"
                    />
                    <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Các ý gạch đầu dòng:</span>
                    <textarea
                      rows={3}
                      placeholder="Mỗi dòng 1 ý..."
                      value={((selectedScene as any).topicA?.points || []).join('\n')}
                      onChange={(e) => {
                        const points = e.target.value.split('\n');
                        updateSceneProperty((s) => ({
                          ...s,
                          topicA: { ...(s as any).topicA, points },
                        }));
                      }}
                      className="w-full p-1.5 border border-slate-200 rounded-lg text-[13px] bg-white leading-relaxed"
                    />
                  </div>
                  <div>
                    <span className="text-xs text-amber-700 font-bold block mb-1">
                      Chủ Đề B (Cột Phải):
                    </span>
                    <input
                      type="text"
                      placeholder="Tiêu đề B"
                      value={(selectedScene as any).topicB?.title || ''}
                      onChange={(e) =>
                        updateSceneProperty((s) => ({
                          ...s,
                          topicB: { ...(s as any).topicB, title: e.target.value },
                        }))
                      }
                      className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white mb-1 font-medium"
                    />
                    <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Các ý gạch đầu dòng:</span>
                    <textarea
                      rows={3}
                      placeholder="Mỗi dòng 1 ý..."
                      value={((selectedScene as any).topicB?.points || []).join('\n')}
                      onChange={(e) => {
                        const points = e.target.value.split('\n');
                        updateSceneProperty((s) => ({
                          ...s,
                          topicB: { ...(s as any).topicB, points },
                        }));
                      }}
                      className="w-full p-1.5 border border-slate-200 rounded-lg text-[13px] bg-white leading-relaxed"
                    />
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Kết Luận Sư Phạm:</span>
                  <textarea
                    rows={2}
                    value={(selectedScene as any).conclusion || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, conclusion: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
              </div>
            )}

            {selectedScene.type === 'PROCESS_TIMELINE' && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-emerald-950 block">
                  Chu Trình & Tiến Trình Từng Giai Đoạn:
                </label>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Tên Chu Trình:</span>
                  <input
                    type="text"
                    value={(selectedScene as any).processTitle || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, processTitle: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  {(selectedScene as any).stages?.map((stg: any, sIdx: number) => (
                    <div key={sIdx} className="p-2 border border-emerald-200 rounded-lg bg-white">
                      <span className="text-xs font-bold text-emerald-700 block">Giai đoạn {sIdx + 1}:</span>
                      <input
                        type="text"
                        value={stg.title}
                        onChange={(e) => {
                          const newStgs = [...(selectedScene as any).stages];
                          newStgs[sIdx].title = e.target.value;
                          updateSceneProperty((s) => ({ ...s, stages: newStgs }));
                        }}
                        className="w-full p-1 border border-slate-100 rounded text-[13px] font-bold mb-1"
                      />
                      <input
                        type="text"
                        value={stg.description}
                        onChange={(e) => {
                          const newStgs = [...(selectedScene as any).stages];
                          newStgs[sIdx].description = e.target.value;
                          updateSceneProperty((s) => ({ ...s, stages: newStgs }));
                        }}
                        className="w-full p-1 border border-slate-100 rounded text-[13px]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedScene.type === 'ILLUSTRATED_EXPLAINER' && (
              <div className="p-4 bg-fuchsia-50/70 border border-fuchsia-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-fuchsia-950 block">Minh Họa Flat Explainer:</label>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Tiêu đề lớn trên màn hình:</span>
                  <input
                    type="text"
                    value={(selectedScene as any).headline || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, headline: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white font-semibold"
                  />
                </div>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Dòng phụ:</span>
                  <textarea
                    rows={2}
                    value={(selectedScene as any).caption || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, caption: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs text-slate-600 font-bold block">
                    Nhãn của từng biểu tượng (Producer chọn hình biểu tượng):
                  </span>
                  {((selectedScene as any).icons || []).map((ic: any, i: number) => (
                    <input
                      key={i}
                      type="text"
                      value={ic.label || ''}
                      placeholder={ic.name}
                      onChange={(e) =>
                        updateSceneProperty((s) => ({
                          ...s,
                          icons: (s as any).icons.map((x: any, j: number) =>
                            j === i ? { ...x, label: e.target.value } : x
                          ),
                        }))
                      }
                      className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
                    />
                  ))}
                </div>
              </div>
            )}

            {statusAllowsEdit && (
              <MetaphorPanel
                script={script}
                scene={selectedScene}
                updateSceneProperty={updateSceneProperty}
                showToast={showToast}
              />
            )}

            {selectedScene.type === 'COMPOSED' && (
              <ComposedBlocksEditor scene={selectedScene} updateSceneProperty={updateSceneProperty} readOnly={!statusAllowsEdit} />
            )}

            {selectedScene.type === 'GEOMETRY_SPACE' && (
              <div className="p-4 bg-cyan-50/70 border border-cyan-200 rounded-xl space-y-3">
                <label className="text-[13px] font-bold text-cyan-950 block">Hình Học Trực Quan & Định Lý:</label>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Tên Định Lý:</span>
                  <input
                    type="text"
                    value={(selectedScene as any).theoremName || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, theoremName: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Công Thức LaTeX:</span>
                  <input
                    type="text"
                    value={(selectedScene as any).formulaLatex || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, formulaLatex: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg font-mono text-[13px] bg-white"
                  />
                </div>
                <div
                  className="p-2.5 bg-white rounded-xl border border-cyan-200 text-center text-base"
                  dangerouslySetInnerHTML={renderLatexToString((selectedScene as any).formulaLatex || '')}
                />
                <div>
                  <span className="text-xs text-slate-600 font-bold block mb-1">Ý Nghĩa Sư Phạm:</span>
                  <textarea
                    rows={2}
                    value={(selectedScene as any).explanation || ''}
                    onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
                  />
                </div>
              </div>
            )}

            {/* Kết quả AI hiển thị ngay dưới form */}
            {aiAnalysisResult?.type && (
              <div id="writer-ai-result-card" className="p-4 rounded-xl bg-brand-50 border border-brand-200 space-y-2.5 animate-fade-in">
                <div className="flex items-center gap-2 font-bold text-[13px] text-brand-900">
                  <Sparkles className="w-[18px] h-[18px] text-brand-600" />
                  <span>{aiAnalysisResult.title}</span>
                </div>
                {proposal && !hasChanges && <p role="status" className="text-[13px]">AI đề xuất giữ nguyên {proposal.original.length} cảnh ({seconds(proposal.original)}s). Không có thay đổi để áp dụng.</p>}
                {proposal && hasChanges && <details open key={aiAnalysisResult.requestId} className="text-[13px] space-y-2 bg-white/80 p-3 rounded-lg border border-brand-200/80">
                  <summary className="cursor-pointer font-semibold text-brand-950">Xem thay đổi · {proposal.original.length} cảnh ({seconds(proposal.original)}s) → {proposal.scenes.length} cảnh ({seconds(proposal.scenes)}s)</summary>
                  {proposal.scenes.map((scene, i) => {
                    if (!sceneChanged(proposal.original[i], scene)) return null;
                    const previousIndex = proposal.original.findIndex(s => s.id === scene.id);
                    const old = proposal.original[previousIndex];
                    return <div key={scene.id} className="border-t border-slate-200 pt-1.5 space-y-0.5">
                      <strong>{i + 1}. {scene.title} · {scene.durationInFrames / 30}s</strong>
                      {!old && <p className="text-emerald-700 font-medium">Cảnh mới · {getSceneTypeLabel(scene.type)}</p>}
                      {old && previousIndex !== i && <p>Vị trí: cảnh {previousIndex + 1} → cảnh {i + 1}</p>}
                      {old && old.title !== scene.title && <p>Tiêu đề cũ: {old.title}</p>}
                      {old && old.durationInFrames !== scene.durationInFrames && <p>Thời lượng: {old.durationInFrames / 30}s → {scene.durationInFrames / 30}s</p>}
                      {old && old.narration !== scene.narration && <p className="text-slate-500">Lời cũ: {old.narration}</p>}
                      {old?.narration !== scene.narration && <p className="text-slate-900">Lời đề xuất: {scene.narration}</p>}
                    </div>;
                  })}
                  {proposal.original.filter(old => !proposal.scenes.some(s => s.id === old.id)).map(old =>
                    <p key={old.id} className="text-amber-800 font-medium">Sẽ bỏ cảnh “{old.title}” cùng nội dung mẫu {getSceneTypeLabel(old.type)}. Minh chứng STEM liên kết cần được rà soát.</p>
                  )}
                </details>}
                {statusAllowsEdit && aiAnalysisResult.requestId && !aiAnalysisResult.decision && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {proposal && hasChanges && (
                      <button
                        type="button"
                        disabled={!canEdit}
                        className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-[13px] disabled:opacity-50 cursor-pointer shadow-2xs"
                        onClick={mutations.wrap(() => onAiDecision('ACCEPTED'))}
                      >
                        {aiAnalysisResult.applied ? 'Thử lại ghi nhận quyết định' : `Áp dụng ${proposal.scenes.length} cảnh vào bản nháp`}
                      </button>
                    )}
                    {!aiAnalysisResult.applied && (
                      <>
                        {aiAnalysisResult.proposal ? (
                          <button
                            type="button"
                            disabled={isAiRunning || !canEdit}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-brand-100 text-brand-800 border border-brand-300 font-semibold text-[13px] disabled:opacity-50 cursor-pointer"
                            onClick={() => handleTriggerAiAction('resegment')}
                          >
                            Đề xuất lại trong {seconds(script.scenes)} giây
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canEdit}
                            className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold text-[13px] disabled:opacity-50 cursor-pointer"
                            onClick={mutations.wrap(() => onAiDecision('ACCEPTED'))}
                          >
                            Chấp nhận gợi ý
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canEdit}
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-medium text-[13px] disabled:opacity-50 cursor-pointer"
                          onClick={mutations.wrap(() => onAiDecision('IGNORED'))}
                        >
                          Bỏ qua gợi ý
                        </button>
                      </>
                    )}
                  </div>
                )}
                {aiAnalysisResult.applied ? <p className="text-emerald-800 font-semibold text-[13px]">Đã áp dụng phân cảnh vào bản nháp.</p> : aiAnalysisResult.decision && <p className="text-slate-600 text-[13px]">Đã lưu: {aiAnalysisResult.decision === 'ACCEPTED' ? 'Chấp nhận' : 'Bỏ qua'}. Kịch bản chưa tự thay đổi.</p>}
                <ul className="text-[13px] text-brand-800 space-y-1 pl-4 list-disc">
                  {aiAnalysisResult.details.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            </fieldset>
          </div>
        </main>

        {/* Cột 3: AI Script Intelligence (Bấm nút nào phản hồi phân tích thật nút đó) */}
        <aside className="w-80 bg-white border-l border-slate-200 p-5 flex flex-col justify-between overflow-y-auto custom-scrollbar text-[13px] h-full min-h-0 shrink-0">
          <div className="space-y-4">
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
              <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-white">
                <Sparkles className="w-[18px] h-[18px]" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">AI Script Intelligence</h3>
                <p className="text-xs text-slate-400">Gemini (Human-in-the-loop)</p>
              </div>
            </div>

            {statusAllowsEdit ? (
              <div className="space-y-2" aria-busy={isAiRunning}>
                {isAiRunning && <p role="status" className="flex items-center gap-2"><Loader2 className="w-[18px] h-[18px] animate-spin" />Đang phân tích AI…</p>}
                <button
                  disabled={isAiRunning || !canEdit}
                  onClick={() => handleTriggerAiAction('resegment')}
                  title={canEdit ? undefined : 'Chỉ đề xuất phân cảnh khi bạn đang sửa được bản nháp (kịch bản chưa gửi duyệt và không ai khác đang sửa).'}
                  className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-200 disabled:hover:bg-transparent"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-[13px]">
                    <Split className="w-[18px] h-[18px] text-emerald-600" />
                    <span>1. Phân Cảnh Tự Động</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Tối ưu thời lượng các scenes</p>
                </button>

                <button
                  disabled={isAiRunning || !canEdit}
                  onClick={() => handleTriggerAiAction('grade')}
                  className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-brand-400 hover:bg-brand-50/50 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-200 disabled:hover:bg-transparent"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-[13px]">
                    <BarChart2 className="w-[18px] h-[18px] text-brand-600" />
                    <span>2. Chấm Độ Khó (Readability)</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Đo độ dễ hiểu & đối tượng tiếp cận</p>
                </button>

                <button
                  disabled={isAiRunning || !canEdit}
                  onClick={() => handleTriggerAiAction('extract')}
                  className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-brand-400 hover:bg-brand-50/50 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-200 disabled:hover:bg-transparent"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-[13px]">
                    <Tags className="w-[18px] h-[18px] text-brand-600" />
                    <span>3. Trích Xuất Khái Niệm</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Lấy các STEM concept tags</p>
                </button>

                <button
                  disabled={isAiRunning || !canEdit}
                  onClick={() => handleTriggerAiAction('terms')}
                  className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-amber-400 hover:bg-amber-50/50 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-200 disabled:hover:bg-transparent"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-[13px]">
                    <ShieldAlert className="w-[18px] h-[18px] text-amber-500" />
                    <span>4. Bắt Lỗi Thuật Ngữ</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Quét tính nhất quán khoa học</p>
                </button>

                {aiAnalysisResult?.type && (
                  <div className="p-3 rounded-xl bg-brand-50 border border-brand-200 space-y-1.5 text-xs">
                    <div className="font-bold text-brand-900">Đã có kết quả phân tích AI</div>
                    <p className="text-brand-800 leading-snug">{aiAnalysisResult.title}</p>
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById('writer-ai-result-card')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }}
                      className="text-brand-700 hover:text-brand-900 font-bold underline cursor-pointer"
                    >
                      Cuộn tới khung kết quả ↵
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs leading-relaxed">
                Kịch bản đã khóa chỉnh sửa nên các công cụ AI hỗ trợ soạn thảo tạm ẩn. Nếu Reviewer trả về yêu cầu sửa, các công cụ này sẽ mở lại.
              </div>
            )}
          </div>
        </aside>
      </div>
      <div
        hidden={(activeStudioTab !== 'STEM_BRIEF' && activeStudioTab !== 'SPLIT') || isStemUnavailable}
        className={
          activeStudioTab === 'STEM_BRIEF'
            ? 'flex-1 min-h-0 bg-slate-50 p-6 overflow-y-auto'
            : activeStudioTab === 'SPLIT'
            ? 'w-[500px] xl:w-[580px] shrink-0 min-h-0 border-l border-slate-200 bg-slate-50 p-4 overflow-y-auto'
            : 'hidden'
        }
      >
        <div className="max-w-4xl mx-auto space-y-5">
          {stemTarget && !isStemUnavailable && (
            <StemBriefPanel
              key={`${script.id}:${stemTarget.versionId}:${imports}`}
              ref={stemPanel}
              projectId={script.id}
              versionId={stemTarget.versionId}
              scriptRevision={script.draftRevision ?? stemTarget.scriptRevision}
              scenes={script.scenes}
              scriptGradeLevel={script.gradeLevel}
              scriptSubject={script.subject}
              curriculum={script.curriculum}
              isWriter={canEdit}
              workspaceId={stemTarget.workspaceId}
              showToast={showToast}
              onEvidenceChange={onEvidenceChange}
              onProgressChange={setStemProgress}
              onSaveAndReturnToSubmit={() => {
                setStemSubmitError(null);
                setActiveStudioTab('SCENES');
              }}
            />
          )}
          {(activeStudioTab === 'STEM_BRIEF' || activeStudioTab === 'SPLIT') && !isStemUnavailable && statusAllowsEdit && (
            <StemGroundedAiPanel key={script.id} projectId={script.id} isWriter={canEdit} />
          )}
        </div>
      </div>
      </div>
      </fieldset>
      {importing && (
        <WorkbookImportModal
          projectId={script.id}
          title={script.title}
          onClose={() => setImporting(false)}
          onBeforeRead={saveBeforeImport}
          onApplied={showImported}
        />
      )}
    </section>
  );
};
