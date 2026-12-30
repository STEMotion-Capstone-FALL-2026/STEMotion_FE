import { formatErrorForUser } from '../../../lib/errorMessages';
import type { AppToastType } from '../../../lib/toast';
import { countNarrationWords, estimateNarrationSeconds } from '../../../utils/narration';
import { AiAssistantPanel } from './AiAssistantPanel';
import React from 'react';
import { CheckCircle2, Clock, Columns2, FileSpreadsheet, FileText, GitCompare, Library, Mic, Send, Sparkles, Trash2 } from 'lucide-react';
import { STEMScript, SceneData } from '../../../types/stem';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import { formatSeconds } from '../../../lib/format';
import { projectStatus } from '../../../lib/status';
import { formatGradeDisplay, formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { projectService } from '../../../services';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import { ComposedBlocksEditor } from './ComposedBlocksEditor';
import { MetaphorPanel } from './MetaphorPanel';
import { decomposeSceneToComposed } from '../../../remotion/lego/decompose';
import { StemErrorNotice } from '../../stem/StemErrorNotice';
import { StemBriefPanel, type StemProgressSummary } from '../../stem/StemBriefPanel';
import { scriptService } from '../../../services/scriptService';
import { useWriterStudio } from './useWriterStudio';
import { CommentCard } from '../../files/CommentCard';
import { SceneContentFields } from '../../scenes/SceneContentFields';
import { SceneList } from '../../scenes/SceneList';
import { Notice } from '../../ui/Notice';
import { NoticeStack } from '../../ui/NoticeStack';
import { Spinner } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';
import { WorkbookImportModal } from '../../modals/WorkbookImportModal';

import { replaceSentence, type AiAnalysisResultState, type AiOperation, type HardSentence } from '../../../hooks/useAiScriptAssistant';
import { scenesDurationSeconds } from '../../../utils/duration';
import { formatDuration } from '../../../utils/fileInfo';

interface WriterStudioProps {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  selectedScene: SceneData;
  setActiveSceneId: (id: string) => void;
  updateSceneProperty: (updater: (s: any) => any, sceneId?: string) => void;
  handleDeleteScene: (sceneId: string) => void;
  handleReorderScenes: (fromIndex: number, toIndex: number) => void;
  onOpenVersionDiffModal: () => void;
  onOpenTemplateCatalog: () => void;
  onSetReviewerMode: (mode: 'script' | 'video') => void;
  aiAnalysisResult: AiAnalysisResultState;
  onAiDecision: (decision: 'ACCEPTED' | 'IGNORED') => Promise<void>;
  handleTriggerAiAction: (action: AiOperation) => void;
  isAiRunning?: boolean;
  workspaceReadOnly?: boolean;
  showToast: (message: string, type?: AppToastType) => void;
}

export const WriterStudio: React.FC<WriterStudioProps> = ({
  script,
  setScript,
  selectedScene,
  setActiveSceneId,
  updateSceneProperty,
  handleDeleteScene,
  handleReorderScenes,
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
      showToast('Đã nhập kịch bản từ Excel.', 'success');
    } catch {
      showToast('Đã nhập kịch bản từ Excel, nhưng chưa hiện được bản mới. Hãy tải lại trang.', 'warn');
    }
  };

  const replaceHardSentence = async (item: HardSentence) => {
    // The choice is recorded first: it is about the draft the AI read, which this edit changes.
    if (!aiAnalysisResult.decision) await onAiDecision('ACCEPTED');
    updateSceneProperty((s: SceneData) => ({ ...s, narration: replaceSentence(s.narration, item) }), item.sceneId);
  };

  // From the scenes being edited: the cached project total lags behind unsaved/inspector edits.
  const totalDurationSec = scenesDurationSeconds(script.scenes, script.fps);
  const lengthNote =
    totalDurationSec < 20 ? 'Video dưới 20 giây thì chưa xuất bản được. Hãy thêm nội dung hoặc tăng thời lượng các cảnh.'
    : totalDurationSec > 180 ? 'Video nên dài tối đa 3 phút. Dài hơn vẫn gửi duyệt và xuất bản được.'
    : null;

  const submitForReview = mutations.wrap(async () => {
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
          if(validation.findings.length)showToast(`Hồ sơ STEM còn ${validation.findings.length} điểm nên xem lại, Reviewer sẽ thấy các điểm này.`, 'warn');
        }
      }
      // An untouched OFF legacy record has no aggregate to validate; preserve that flow.
      // OFF/ADVISORY findings do not become a client-only STRICT gate.
      await projectService.submitForReview(script.id);
      const fresh = await projectService.getProjectById(script.id);
      if (activeProject.current !== fresh.id) return;
      setScript(fresh);
      setActiveSceneId(fresh.scenes[0]?.id || '');
      showToast('Đã gửi kịch bản cho Reviewer.', 'success');
      onSetReviewerMode('script');
    } catch (error: any) {
      setStemSubmitError(error);
      if (error?.code !== 'STEM_VALIDATION_FAILED') {
        showToast(formatErrorForUser(error, 'Không gửi được kịch bản. Hãy thử lại.'), 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  });

  const split = activeStudioTab === 'SPLIT';
  const stemMode = stemProgress?.effectiveMode === 'STRICT' || stemProgress?.effectiveMode === 'ADVISORY';
  const tab = (id: typeof activeStudioTab, label: string, Icon: typeof FileText, extra?: React.ReactNode, className = '') => (
    <button type="button" role="tab" aria-selected={activeStudioTab === id} onClick={() => setActiveStudioTab(id)} className={`tab ${className}`}>
      <Icon aria-hidden="true" className="h-4 w-4" /> {label} {extra}
    </button>
  );

  return (
    <section aria-busy={isSubmitting} className="studio-workspace flex min-h-0 flex-1 flex-col overflow-hidden text-sm">
      <fieldset disabled={isSubmitting || isSyncingDurations || mutations.pending} className="m-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-0 p-0">
      <div className="studio-toolbar flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <StatusBadge status={projectStatus(script)} />
          <span className="text-[13px] text-slate-600">{[formatSubjectByGrade(script.subject, script.gradeLevel), formatGradeDisplay(script.gradeLevel)].filter(Boolean).join(' · ')}</span>
          {script.id && !script.curriculum && <span className="badge badge-warn">Chưa đối chiếu chương trình</span>}
        </div>
        <div role="tablist" aria-label="Phần đang soạn" className="tabs mx-auto">
          {tab('SCENES', 'Phân cảnh', FileText)}
          {!isStemUnavailable && tab('STEM_BRIEF', 'Hồ sơ STEM', Sparkles, stemProgress?.isLoaded && statusAllowsEdit && stemMode && (
            stemProgress.missingCount > 0
              ? <span className="badge badge-warn">Thiếu {stemProgress.missingCount} mục</span>
              : <span className="badge badge-success">Đủ mục</span>
          ))}
          {!isStemUnavailable && tab('SPLIT', 'Song song', Columns2, null, 'hidden lg:inline-flex')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onOpenVersionDiffModal} className="btn btn-secondary btn-sm"><GitCompare aria-hidden="true" className="h-4 w-4" /> Lịch sử phiên bản</button>
          {statusAllowsEdit && script.id && (
            <button type="button" onClick={() => setImporting(true)} disabled={!canEdit} className="btn btn-secondary btn-sm"><FileSpreadsheet aria-hidden="true" className="h-4 w-4" /> Nhập từ Excel</button>
          )}
          {statusAllowsEdit && (
            <button type="button" onClick={submitForReview} disabled={isSubmitting || !canEdit} className="btn btn-primary btn-sm">
              {isSubmitting ? <Spinner /> : <Send aria-hidden="true" className="h-4 w-4" />} {isSubmitting ? 'Đang gửi…' : 'Gửi duyệt'}
            </button>
          )}
        </div>
      </div>

      <NoticeStack>
        {script.scriptStatus === 'CHANGE_REQUESTED' && (
          <Notice bar tone="warn" title={`Reviewer yêu cầu sửa${rejectionVersion ? ` (phiên bản ${rejectionVersion})` : ''}:`}>
            {rejectionNote ? `“${rejectionNote}”` : loadingRejectionNote ? 'Đang tải nội dung góp ý của Reviewer…' : 'Hãy xem nhận xét ở từng cảnh, sửa rồi gửi duyệt lại.'}
          </Notice>
        )}
        {statusAllowsEdit && lease.error && <Notice bar tone="error" action={<button type="button" onClick={lease.retry} className="btn btn-secondary btn-sm">Thử lại</button>}>{lease.error}</Notice>}
        {statusAllowsEdit && lease.heldBy && (
          <Notice bar tone="info" title="Chỉ xem được." action={<button type="button" onClick={lease.retry} className="btn btn-secondary btn-sm">Thử lại</button>}>
            {lease.heldBy} đang chỉnh sửa kịch bản này. Bạn sửa được khi họ đóng trình soạn, chậm nhất 90 giây sau khi họ rời đi.
          </Notice>
        )}
        {!statusAllowsEdit && !workspaceReadOnly && (
          script.scriptStatus === 'APPROVED'
            ? <Notice bar tone="info" title="Chỉ xem được.">Kịch bản đã duyệt nên không sửa được nữa.</Notice>
            : <Notice bar tone="info" title="Chỉ xem được.">Kịch bản đã gửi duyệt. Bạn vẫn xem được nội dung và nhận xét; kịch bản mở lại khi Reviewer yêu cầu sửa.</Notice>
        )}
        {commentsError && <Notice bar tone="error" action={<button type="button" onClick={() => void fetchComments()} className="btn btn-secondary btn-sm">Tải lại nhận xét</button>}>{commentsError}</Notice>}
      </NoticeStack>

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
      <div className={`flex min-h-0 flex-1 overflow-hidden ${split ? '' : 'flex-col'}`}>
        <div hidden={activeStudioTab === 'STEM_BRIEF'} className={activeStudioTab === 'STEM_BRIEF' ? 'hidden' : 'studio-columns flex min-h-0 min-w-0 flex-1 basis-0 overflow-hidden'}>
        <aside className={`flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white ${split ? 'w-14 p-2' : 'w-72 p-4'}`}>
          {!split && (
            <div className="mb-3 space-y-2">
              <h2 className="heading-section">Phân cảnh ({script.scenes.length}) <span className="text-sm font-normal text-slate-600">· {formatDuration(totalDurationSec)}</span></h2>
              {lengthNote && <p data-testid="qa-duration-warning" className="text-[13px] text-amber-800">{lengthNote}</p>}
              {statusAllowsEdit && (
                <button type="button" onClick={handleSyncDurationsWithBackend} disabled={isSyncingDurations || !canEdit} title="Đo giọng đọc của từng cảnh rồi đặt thời lượng cảnh cho vừa lời thoại" className="btn btn-secondary btn-sm w-full">
                  {isSyncingDurations ? <Spinner /> : <Clock aria-hidden="true" className="h-4 w-4" />} {isSyncingDurations ? 'Đang đo giọng đọc…' : 'Khớp thời lượng theo giọng đọc'}
                </button>
              )}
            </div>
          )}
          <SceneList compact={split} scenes={script.scenes} activeId={selectedScene?.id} onSelect={setActiveSceneId}
            notesOf={(sceneId) => comments.filter((c) => c.sceneId === sceneId && !c.parentId && c.status !== 'RESOLVED').length}
            onReorder={canEdit ? handleReorderScenes : undefined}
            menuOf={canEdit ? (scene) => [{ label: 'Xóa cảnh', icon: Trash2, danger: true, onSelect: () => void handleDeleteSceneWithStemCheck(scene.id) }] : undefined} />
          {statusAllowsEdit && !split && (
            <button type="button" onClick={onOpenTemplateCatalog} disabled={!canEdit} className="btn btn-secondary mt-3 w-full"><Library aria-hidden="true" className="h-4 w-4" /> Thêm cảnh từ mẫu</button>
          )}
        </aside>

        <main className="custom-scrollbar flex min-h-0 min-w-0 flex-1 items-start justify-center overflow-y-auto bg-slate-50 p-4 lg:p-5">
          <div className="w-full max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-5">
            {sceneComments.length > 0 && (
              <section aria-label="Nhận xét của Reviewer" className="space-y-2">
                <h2 className="heading-section">Nhận xét của Reviewer cho cảnh này ({sceneComments.length})</h2>
                {sceneComments.map((comment) => (
                  <CommentCard key={comment.id} comment={comment} readOnly={!statusAllowsEdit} disabled={mutations.pending || !canEdit} onResolve={resolveNote} onReply={handleSendReply}
                    replyingToId={replyingToId} setReplyingToId={setReplyingToId} replyInput={replyInput} setReplyInput={setReplyInput}
                    replyFile={replyFile} setReplyFile={setReplyFile} submittingReply={submittingReply} />
                ))}
              </section>
            )}

            <fieldset disabled={!canEdit} className="m-0 min-w-0 space-y-5 border-0 p-0">
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="scene-title" className="field-label mb-0">Tiêu đề cảnh</label>
                  <span className="flex items-center gap-2">
                    <span className="badge badge-neutral">{getSceneTypeLabel(selectedScene.type)}</span>
                    {statusAllowsEdit && selectedScene.type !== 'COMPOSED' && (
                      <button type="button" className="btn btn-ghost btn-sm" title="Tách cảnh thành các khối rời để thêm mũi tên, ghi chú, công thức hoặc biểu đồ"
                        onClick={() => { updateSceneProperty((s) => decomposeSceneToComposed(s)); showToast('Đã tách cảnh thành các khối rời.', 'success'); }}>
                        Tách thành khối rời
                      </button>
                    )}
                  </span>
                </div>
                <input id="scene-title" type="text" value={selectedScene.title} onChange={(e) => updateSceneProperty((s) => ({ ...s, title: e.target.value }))}
                  placeholder="Ví dụ: Khảo sát định luật bảo toàn cơ năng" className="field text-[15px] font-semibold" />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="scene-narration" className="field-label mb-0 flex items-center gap-1.5"><Mic aria-hidden="true" className="h-4 w-4 text-brand-600" /> Lời thoại, giọng đọc AI sẽ đọc</label>
                  <span className="text-[13px] text-slate-600">{wordsCount} từ</span>
                </div>
                <textarea id="scene-narration" rows={5} value={selectedScene.narration} placeholder="Nhập lời giảng cho cảnh này" className="field text-[15px]"
                  onChange={(e) => {
                    const val = e.target.value;
                    const estSeconds = estimateNarrationSeconds(countNarrationWords(val), 3);
                    updateSceneProperty((s) => ({ ...s, narration: val, durationInFrames: estSeconds * 30 }));
                  }} />
                {/* Whether the scene is long enough for its narration, and a template that fits it */}
                <div className="mt-2 space-y-2">
                  {isPacingTight ? (
                    <Notice tone="warn" title="Cảnh ngắn hơn lời thoại." action={statusAllowsEdit && <button type="button" onClick={() => handleAutoFitDuration(selectedScene.narration || '')} className="btn btn-secondary btn-sm">Kéo dài thành {recommendedSec} giây</button>}>
                      Đọc hết khoảng {formatSeconds(Number(estimatedReadSec))}, cảnh dài {formatSeconds(Number(currentSceneSec))}.
                    </Notice>
                  ) : wordsCount > 0 && (
                    <p className="flex items-center gap-1.5 text-[13px] text-slate-600"><CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600" /> Đủ thời gian đọc: lời thoại khoảng {formatSeconds(Number(estimatedReadSec))}, cảnh dài {formatSeconds(Number(currentSceneSec))}.</p>
                  )}
                  {statusAllowsEdit && suggestedTemplate && (
                    <Notice tone="info" action={<button type="button" onClick={() => handleApplySuggestedTemplate(suggestedTemplate)} className="btn btn-secondary btn-sm">Dùng mẫu này</button>}>
                      Lời thoại nói về “{suggestedTemplate.keyword}”, mẫu <b>{suggestedTemplate.title}</b> có thể hợp hơn.
                    </Notice>
                  )}
                </div>
              </div>

              <SceneContentFields scene={selectedScene} update={updateSceneProperty} />
              {statusAllowsEdit && <MetaphorPanel script={script} scene={selectedScene} updateSceneProperty={updateSceneProperty} showToast={showToast} />}
              {selectedScene.type === 'COMPOSED' && <ComposedBlocksEditor scene={selectedScene} updateSceneProperty={updateSceneProperty} readOnly={!canEdit} />}
            </fieldset>
          </div>
        </main>

        {/* The tools only help while writing, and "Song song" needs the width for the two columns. */}
        {statusAllowsEdit && !split && (
          <AiAssistantPanel
            scenes={script.scenes}
            result={aiAnalysisResult}
            canEdit={canEdit}
            isRunning={isAiRunning}
            hasStemBrief={Boolean(stemTarget) && !isStemUnavailable}
            onRun={handleTriggerAiAction}
            onDecide={mutations.wrap(onAiDecision)}
            onOpenScene={setActiveSceneId}
            onReplaceSentence={(item) => void replaceHardSentence(item)}
          />
        )}
        </div>
        <div hidden={activeStudioTab === 'SCENES' || isStemUnavailable}
          className={activeStudioTab === 'SCENES' ? 'hidden' : `min-h-0 min-w-0 flex-1 basis-0 overflow-y-auto bg-slate-50 p-4 lg:p-5 ${split ? 'border-l border-slate-200' : ''}`}>
        <div className="mx-auto max-w-4xl space-y-5">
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
