import { formatErrorForUser } from '../../../lib/errorMessages';
import { SYNC_NARRATION, unsyncedNarrationScenes, withPreviewAudio } from '../../../utils/narration';
import React, { useCallback, useState, useEffect, useMemo } from 'react';
import { useEditLease } from '../../../hooks/useEditLease';
import { useActionGuard } from '../../../hooks/useActionGuard';
import { notifyError, type AppToastType } from '../../../lib/toast';
import { AlertTriangle, AudioLines, Check, Download, History, Palette, Play, RefreshCw, Send, Volume2 } from 'lucide-react';
import { STEMScript, SceneData } from '../../../types/stem';
import { renderService, RenderHistoryEntry, reviewService, type QaReport } from '../../../services';
import { RemotionPlayerWrapper } from '../../RemotionPlayerWrapper';
import { SceneListColumn } from './SceneListColumn';
import { ClipNotesBar } from './ClipNotesBar';
import { ClipFileInfo, useClipFile } from '../../files/ClipFileInfo';
import { useRenderProgress } from '../../../hooks/useRenderProgress';
import { translateRenderJobError } from '../../../lib/errorMessages';
import { StemReadOnlySummary } from '../../stem/StemReadOnlySummary';
import { useStemTarget } from '../../stem/useStemTarget';
import { useStemOverlay } from '../../stem/useStemOverlay';
import { assertPresentationIdentity, PRESENTATION_REVIEW_NOTICE } from '../../../services/stemClient';
import { SceneInspector } from './SceneInspector';
import { useTtsPreview } from './useTtsPreview';
import { scenesDurationSeconds } from '../../../utils/duration';
import { clipDownloadUrl, formatDuration } from '../../../utils/fileInfo';
import { formatDateTime } from '../../../lib/format';
import { projectStatus, renderStatus } from '../../../lib/status';
import { Dialog } from '../../ui/Dialog';
import { Menu } from '../../ui/Menu';
import { Notice } from '../../ui/Notice';
import { NoticeStack } from '../../ui/NoticeStack';
import { Select } from '../../ui/Select';
import { Empty, Loading, Spinner } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';

/** BR-08: recommended maximum clip length in seconds; longer clips only get a warning. */
const RECOMMENDED_MAX_CLIP_SECONDS = 180;

export type VisualTheme =
  | 'default'
  | 'cyber'
  | 'emerald'
  | 'sunset'
  | 'academic'
  | 'chalkboard'
  | 'daylight'
  | 'blueprint'
  | 'solar'
  | 'notebook';

export const THEME_OPTIONS: { id: VisualTheme; name: string; swatch: string }[] = [
  { id: 'default', name: 'Hiện đại', swatch: 'linear-gradient(135deg, #0d9488, #0f766e)' },
  { id: 'cyber', name: 'Nền tối (Tin, Vật lí)', swatch: 'linear-gradient(135deg, #0f172a, #083344)' },
  { id: 'emerald', name: 'Thiên nhiên (Sinh, Hóa)', swatch: 'linear-gradient(135deg, #047857, #115e59)' },
  { id: 'sunset', name: 'Sáng tạo (Đại chúng)', swatch: 'linear-gradient(135deg, #d97706, #e11d48)' },
  { id: 'academic', name: 'Học thuật (Toán học)', swatch: 'linear-gradient(135deg, #1e293b, #0f172a)' },
  { id: 'chalkboard', name: 'Bảng phấn (Toán, Vật lí)', swatch: 'linear-gradient(135deg, #022c22, #14532d)' },
  { id: 'daylight', name: 'Sáng nhẹ (bài giảng)', swatch: 'linear-gradient(135deg, #fef3c7, #e0f2fe)' },
  { id: 'blueprint', name: 'Kỹ thuật, robot', swatch: 'linear-gradient(135deg, #115e59, #042f2e)' },
  { id: 'solar', name: 'Quang học, thực nghiệm', swatch: 'linear-gradient(135deg, #115e59, #b45309)' },
  { id: 'notebook', name: 'Sổ tay STEM (nền giấy, viền mực)', swatch: 'linear-gradient(135deg, #fffbeb, #fef9c3)' },
];

/** The producer's draft of the approved script (Production Workspace). */
export interface ProductionDraftInfo {
  revision: number;
  scriptVersionNo: number;
  editable: boolean;
  lockedReason?: string | null;
  saving: boolean;
}

interface ProducerStudioProps {
  loadingComposition?: boolean;
  script: STEMScript;
  /** Unmodified scenes from the approved script, used by Reset to restore original render state. */
  originalScenes?: SceneData[];
  production?: ProductionDraftInfo;
  selectedScene: SceneData;
  activeSceneId: string;
  setActiveSceneId: (id: string) => void;
  updateSceneProperty: (updater: (s: any) => any) => void;
  handleDeleteScene: (sceneId: string) => void;
  handleReorderScenes: (fromIndex: number, toIndex: number) => void;
  handleDuplicateScene: (scene: SceneData) => void;
  handleChangeDuration: (sceneId: string, seconds: number) => void;
  onOpenTemplateCatalog: () => void;
  isRendering: boolean;
  renderProgress: number;
  renderStageText: string;
  renderError?: string;
  renderPercentageText: string;
  startRender: () => void;
  /** The MP4 of an approved clip finished rendering in the background. */
  onVideoReady?: (videoUrl: string) => void;
  onOpenPublishModal?: () => void;
  onSubmitForReview?: () => void;
  onUpdateTheme?: (theme: VisualTheme) => void;
  onSyncDurations?: () => Promise<void>;
  isSyncingDurations?: boolean;
  isSubmittingForReview?: boolean;
  workspaceReadOnly?: boolean;
  showToast?: (message: string, type?: AppToastType) => void;
}

export const ProducerStudio: React.FC<ProducerStudioProps> = ({
  script,
  originalScenes,
  production,
  selectedScene,
  activeSceneId,
  setActiveSceneId,
  updateSceneProperty,
  handleDeleteScene,
  handleReorderScenes,
  handleDuplicateScene,
  handleChangeDuration,
  onOpenTemplateCatalog,
  isRendering,
  renderProgress,
  renderStageText,
  renderError,
  renderPercentageText,
  startRender,
  onVideoReady,
  onOpenPublishModal,
  onSubmitForReview,
  onUpdateTheme,
  onSyncDurations,
  isSyncingDurations = false,
  loadingComposition = false,
  isSubmittingForReview = false,
  workspaceReadOnly = false,
  showToast,
}) => {
  // Driven by the clip's state, not by whether an old video URL exists: a clip
  // sent back to production keeps its old URL but must be rendered again.
  const jobActions = useActionGuard();
  const status = script.videoStatus;
  const rendering = isRendering || status === 'RENDERING';
  const withdrawn = status === 'WITHDRAWN';
  const statusEditable =
    !workspaceReadOnly &&
    !(status === 'IN_QA' || status === 'APPROVED' || status === 'PUBLISHED' || withdrawn);
  const lease = useEditLease(script.id, 'composition', statusEditable && Boolean(script.id));
  // The preview draws the STEM layer the render will draw (chip, opening, summary).
  const { target: stemTarget } = useStemTarget(script.id, script.currentVersionNo ?? script.version);
  const stemOverlay = useStemOverlay(script.id, stemTarget?.versionId, script.draftRevision);
  const isLocked = Boolean(
    rendering || loadingComposition || isSyncingDurations || isSubmittingForReview ||
    (statusEditable && !lease.canEdit) ||
    (production && !production.editable) ||
    status === 'IN_QA' ||
    status === 'APPROVED' ||
    status === 'PUBLISHED' ||
    withdrawn
  );
  // Narrated scenes whose captions are missing or older than the narration. The reviewer's web
  // player would play them silent and without captions, so the clip cannot be sent until synced.
  const unsyncedScenes = production && statusEditable ? unsyncedNarrationScenes(script.scenes) : [];
  const lockReason = rendering ? 'Đang kết xuất video. Bạn sửa được khi kết xuất xong.'
    : statusEditable && lease.heldBy
    ? `${lease.heldBy} đang chỉnh bản dựng này. Bạn sửa được khi họ đóng trình dựng, chậm nhất 90 giây sau khi họ rời đi.`
    : statusEditable && lease.error ? lease.error
    : isSubmittingForReview
    ? 'Đang lưu và gửi bản dựng.'
    : isSyncingDurations
    ? 'Đang khớp giọng đọc và phụ đề. Hãy đợi xong rồi sửa tiếp.'
    : withdrawn
      ? 'Video đã bị gỡ xuất bản: không kết xuất hay xuất bản lại được. Muốn sửa, lưu trữ dự án này và tạo dự án mới.'
    : status === 'IN_QA'
      ? 'Video đang chờ Reviewer duyệt.'
      : status === 'APPROVED' || status === 'PUBLISHED'
      ? 'Video đã duyệt nên bản dựng không sửa được nữa.'
      : production?.lockedReason || 'Bạn không sửa được bản dựng này.';

  // Approving a clip starts its MP4. Publishing needs that file, so the button follows the render of the current revision.
  const matchesCurrentRevision = useCallback(
    (job: RenderHistoryEntry) =>
      (production?.scriptVersionNo == null ||
        job.scriptVersionNo == null ||
        job.scriptVersionNo === production.scriptVersionNo) &&
      (production?.revision == null ||
        job.compositionRevision == null ||
        job.compositionRevision === production.revision),
    [production?.scriptVersionNo, production?.revision]
  );
  const approvedRender = useRenderProgress(
    script.id,
    status === 'APPROVED' && !isRendering,
    (url) => onVideoReady?.(url),
    true,
    { matchJob: matchesCurrentRevision }
  );
  const [renderFailure, setRenderFailure] = useState<string | null>(null);
  useEffect(() => {
    setRenderFailure(null);
    if (isRendering || !(status === 'NOT_RENDERED' || approvedRender.status === 'FAILED')) return;
    let active = true;
    renderService
      .getHistory(script.id)
      .then((jobs) => {
        const latest = jobs.find(matchesCurrentRevision);
        // A render somebody cancelled is not a fault to report.
        if (active && latest?.status === 'FAILED' && latest.errorMessage !== 'Cancelled by user') {
          setRenderFailure(translateRenderJobError(latest.errorMessage));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [script.id, status, isRendering, approvedRender.status, matchesCurrentRevision]);

  const ttsPreview = useTtsPreview(script.id, script.scenes, showToast);
  const narrationReady = ttsPreview.narrationSceneCount === 0 || ttsPreview.readyAudioCount >= ttsPreview.narrationSceneCount;

  const [activeLegoPieceId, setActiveLegoPieceId] = useState<string | null>(null);
  const [seekSec, setSeekSec] = useState<number | null>(null);
  const clearSeek = useCallback(() => setSeekSec(null), []);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyJobs, setHistoryJobs] = useState<RenderHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [qaReport, setQaReport] = useState<QaReport | null>(null);
  const [loadingQa, setLoadingQa] = useState(false);
  const [showQaPanel, setShowQaPanel] = useState(false);

  const hasStaleMp4 = useMemo(
    () =>
      Boolean(script.videoUrl) &&
      (qaReport?.findings || []).some((f) => f.check === 'RENDER_FRESHNESS'),
    [script.videoUrl, qaReport]
  );
  const hasCurrentMp4 = Boolean(script.videoUrl) && !hasStaleMp4;
  const clipFile = useClipFile(script.id, hasStaleMp4 ? null : script.videoUrl);
  const canPublish =
    status === 'PUBLISHED' ||
    (status === 'APPROVED' &&
      !isRendering &&
      (approvedRender.status === 'COMPLETED' || (approvedRender.status === 'MISSING' && hasCurrentMp4)));

  const qaRequest = React.useRef(0);
  const refreshQaReport = async () => {
    if (!script.id) return;
    // Only the newest answer counts: an older one may still list an error that was just fixed.
    const request = ++qaRequest.current;
    setLoadingQa(true);
    try {
      const rep = await reviewService.getQaReport(script.id);
      if (request === qaRequest.current) setQaReport(rep);
    } catch {
      if (request === qaRequest.current) setQaReport(null);
    } finally {
      if (request === qaRequest.current) setLoadingQa(false);
    }
  };

  useEffect(() => {
    setQaReport(null);
    void refreshQaReport();
  }, [script.id, production?.revision, script.videoStatus]);

  // From the scenes on screen, so the header matches the timeline right after a duration edit.
  const totalDurationSec = scenesDurationSeconds(script.scenes, script.fps);
  const actionableQaFails = useMemo(() => {
    // Rendering an MP4 before Web-First Review is optional (and post-approval auto-render runs in background),
    // so RENDER_FRESHNESS is a final publish gate rather than a composition QA defect in ProducerStudio.
    const serverFails = (qaReport?.findings || []).filter(
      (f) => f.severity === 'FAIL' && f.check !== 'RENDER_FRESHNESS'
    );
    const hasDurationFail = serverFails.some((f) => f.check === 'DURATION_BOUNDS' && !f.sceneId);
    if (!hasDurationFail && script.scenes.length > 0 && totalDurationSec < 20) {
      return [
        {
          check: 'DURATION_BOUNDS',
          severity: 'FAIL' as const,
          sceneId: null,
          message: `Video dài ${totalDurationSec} giây, ngắn hơn mức tối thiểu 20 giây. Hãy tăng thời lượng các cảnh.`,
        },
        ...serverFails,
      ];
    }
    return serverFails;
  }, [qaReport, totalDurationSec, script.scenes.length]);
  // BR-08: 180 s is a recommended maximum. A longer clip gets a warning, never a blocking error.
  const overRecommendedLength = totalDurationSec > RECOMMENDED_MAX_CLIP_SECONDS;
  const activeProject = React.useRef(script.id);
  activeProject.current = script.id;
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [historyRejectNote, setHistoryRejectNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setHistoryRejectNote(null);
    void reviewService
      .getReviewHistory(script.id)
      .then((history) => {
        if (!active) return;
        // Only video-stage decisions concern the producer; script (writer) feedback must never show here.
        const latestVideoDecision = history.find(
          (h) => h.targetType === 'CLIP' || h.targetType === 'COMPOSITION'
        );
        if (latestVideoDecision?.action === 'REJECT' && latestVideoDecision.note) {
          setHistoryRejectNote(latestVideoDecision.note);
        } else {
          setHistoryRejectNote(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [script.id, script.videoStatus]);

  const selectedTheme = script.visualTheme ?? 'default';

  const previewScript = useMemo<STEMScript>(
    () => withPreviewAudio(script, ttsPreview.previewAudioBySceneId),
    [script, ttsPreview.previewAudioBySceneId]
  );

  useEffect(() => {
    setActiveLegoPieceId(null);
  }, [activeSceneId, selectedScene.type]);

  const handleOpenHistory = async () => {
    const projectId = script.id;
    setShowHistoryModal(true);
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const jobs = await renderService.getHistory(script.id);
      if (activeProject.current !== projectId) return;
      setHistoryJobs(jobs);
    } catch (err: any) {
      if (activeProject.current === projectId) {
        const msg = err.message || 'Không tải được lịch sử kết xuất. Hãy thử lại.';
        setHistoryError(msg);
        notifyError(err, 'Không tải được lịch sử kết xuất. Hãy thử lại.');
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleCancelJob = jobActions.wrap(async (jobId: string) => {
    const projectId = script.id;
    setCancellingJobId(jobId);
    try {
      await renderService.cancelRender(jobId);
      if (activeProject.current !== projectId) return;
      showToast?.('Đã hủy lượt kết xuất.', 'success');
      try {
        const jobs = await renderService.getHistory(projectId);
        if (activeProject.current === projectId) setHistoryJobs(jobs);
      } catch {
        const msg = 'Đã gửi lệnh hủy nhưng chưa tải lại được danh sách. Hãy tải lại lịch sử.';
        setHistoryError(msg);
        notifyError(msg);
      }
    } catch (err: any) {
      showToast?.(formatErrorForUser(err, 'Không hủy được lượt kết xuất. Hãy thử lại.'), 'error');
    } finally {
      setCancellingJobId(null);
    }
  });

  const updatePresentation: typeof updateSceneProperty = updater => updateSceneProperty((before: SceneData) => {
    const identity={...before};
    let after:SceneData;
    try{after=assertPresentationIdentity(identity,updater({...before}));}
    catch(error){showToast?.((error as Error).message, 'error');return before;}
    // Conditional/unclassified visual fields still need semantic review; no P5 proof is claimed.
    return after;
  });
  const syncLabel = isSyncingDurations ? 'Đang khớp giọng đọc…' : SYNC_NARRATION;
  const syncIcon = isSyncingDurations ? <Spinner /> : <AudioLines aria-hidden="true" className="h-4 w-4" />;
  const notSynced = unsyncedScenes.length > 0;
  /** The reviewer cannot approve a video with these, so sending it would only bring it back. */
  const hasTechnicalErrors = actionableQaFails.length > 0;
  /** The one step the producer takes next; everything else is quieter or in the "⋯" menu. */
  const nextStep = statusEditable ? (
    notSynced && onSyncDurations
      ? <button type="button" disabled={isLocked} aria-busy={isSyncingDurations} onClick={() => void onSyncDurations()} className="btn btn-primary btn-sm">{syncIcon} {syncLabel}</button>
      : onSubmitForReview && (
        <button type="button" onClick={onSubmitForReview} aria-busy={isSubmittingForReview} disabled={isLocked || hasTechnicalErrors} title={hasTechnicalErrors ? 'Cần sửa hết lỗi kỹ thuật trước' : undefined} className="btn btn-primary btn-sm">
          {isSubmittingForReview ? <Spinner /> : <Send aria-hidden="true" className="h-4 w-4" />} {isSubmittingForReview ? 'Đang gửi…' : 'Gửi duyệt'}
        </button>
      )
  ) : status === 'PUBLISHED' ? <button type="button" onClick={onOpenPublishModal} disabled={!onOpenPublishModal} className="btn btn-primary btn-sm">Xem video đã xuất bản</button>
    : canPublish ? <button type="button" onClick={onOpenPublishModal} disabled={!onOpenPublishModal} className="btn btn-primary btn-sm">Xuất bản</button>
    : status !== 'APPROVED' || workspaceReadOnly ? null
    : !isRendering && (approvedRender.status === 'FAILED' || approvedRender.status === 'MISSING') ? <button type="button" onClick={startRender} className="btn btn-primary btn-sm"><RefreshCw aria-hidden="true" className="h-4 w-4" /> Kết xuất lại</button>
    : <span role="status" className="badge badge-brand"><Spinner /> Đang kết xuất MP4, xong mới xuất bản được</span>;

  return (
    <section className="studio-workspace flex min-h-0 flex-1 flex-col overflow-hidden text-sm">
      <div className="studio-toolbar flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <StatusBadge status={projectStatus(script)} />
          <span className="text-[13px] text-slate-600">{script.scenes.length} cảnh · {formatDuration(totalDurationSec)}</span>
          {overRecommendedLength && <span data-testid="qa-length-recommendation" className="badge badge-warn" title="Video nên dài tối đa 3 phút. Dài hơn vẫn gửi duyệt và xuất bản được.">Dài hơn 3 phút</span>}
          {production && <span className="text-[13px] text-slate-600">Từ kịch bản phiên bản {production.scriptVersionNo}</span>}
          {production?.saving && <span role="status" className="flex items-center gap-1 text-[13px] text-slate-600"><Spinner /> Đang lưu</span>}
          {actionableQaFails.length > 0
            ? <button type="button" onClick={() => setShowQaPanel(true)} className="btn btn-danger btn-sm"><AlertTriangle aria-hidden="true" className="h-4 w-4" /> {actionableQaFails.length} lỗi kỹ thuật cần sửa</button>
            : qaReport && <span className="badge badge-success"><Check aria-hidden="true" className="h-3.5 w-3.5" /> Không có lỗi kỹ thuật</span>}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {statusEditable && (
            <Select size="sm" className="w-56" icon={<Palette aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />} aria-label="Phong cách hình ảnh" value={selectedTheme} disabled={isLocked}
              title={isLocked ? lockReason : 'Màu và phong cách chung cho cả video'} onChange={(e) => onUpdateTheme?.(e.target.value as VisualTheme)}>
              {THEME_OPTIONS.map((theme) => <option key={theme.id} value={theme.id} data-swatch={theme.swatch}>{theme.name}</option>)}
            </Select>
          )}
          <StemReadOnlySummary compact script={script} compositionVersionNo={production?.scriptVersionNo} compositionRevision={production?.revision}>
            <p role="note">{PRESENTATION_REVIEW_NOTICE}</p>
          </StemReadOnlySummary>
          {!narrationReady && (
            <button type="button" disabled={ttsPreview.isPreloadingAll} aria-busy={ttsPreview.isPreloadingAll} onClick={() => void ttsPreview.preloadAllScenes()} title="Tải giọng đọc để nghe thử đúng như video sẽ kết xuất" className="btn btn-secondary btn-sm">
              {ttsPreview.isPreloadingAll ? <Spinner /> : <Volume2 aria-hidden="true" className="h-4 w-4" />}
              {ttsPreview.isPreloadingAll ? 'Đang tải giọng đọc…' : ttsPreview.readyAudioCount > 0 ? `Tải giọng đọc (${ttsPreview.readyAudioCount}/${ttsPreview.narrationSceneCount} cảnh)` : 'Tải giọng đọc'}
            </button>
          )}
          {statusEditable && notSynced && onSubmitForReview && <button type="button" disabled title="Cần khớp giọng đọc và phụ đề trước" className="btn btn-secondary btn-sm"><Send aria-hidden="true" className="h-4 w-4" /> Gửi duyệt</button>}
          {nextStep}
          <Menu label="Thao tác khác với video" items={[
            statusEditable && !notSynced && Boolean(onSyncDurations) && { label: 'Khớp lại giọng đọc và phụ đề', icon: AudioLines, disabled: isLocked, hint: isLocked ? lockReason : 'Dùng khi bạn vừa đổi lời thoại', onSelect: () => void onSyncDurations!() },
            statusEditable && { label: 'Kết xuất video', icon: Play, disabled: isLocked, hint: isLocked ? lockReason : 'Không bắt buộc: Reviewer duyệt được trên bản xem trước', onSelect: startRender },
            { label: 'Lịch sử kết xuất', icon: History, hint: 'Các lần kết xuất và tệp MP4', onSelect: () => void handleOpenHistory() },
          ]} />
        </div>
      </div>

      <NoticeStack>
        {renderError && <Notice bar tone="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleOpenHistory()}>Xem lịch sử kết xuất</button>}>{renderError} Nếu vừa mất mạng, lượt kết xuất có thể vẫn đang chạy.</Notice>}
        {renderFailure && !renderError && <Notice bar tone="error" title="Lần kết xuất gần nhất thất bại:">{renderFailure}{status === 'APPROVED' && ' Hãy bấm “Kết xuất lại”, không cần duyệt lại video.'}</Notice>}
        {notSynced && (
          <Notice bar tone="warn" title="Chưa gửi duyệt được:" data-testid="narration-not-synced">
            {unsyncedScenes.length === script.scenes.length ? 'các cảnh' : `cảnh ${unsyncedScenes.join(', ')}`} chưa có giọng đọc và phụ đề khớp lời thoại.
          </Notice>
        )}
        {statusEditable && !notSynced && hasTechnicalErrors && (
          <Notice bar tone="warn" title="Chưa gửi duyệt được:" data-testid="technical-errors"
            action={<button type="button" onClick={() => setShowQaPanel(true)} className="btn btn-secondary btn-sm">Xem lỗi</button>}>
            còn {actionableQaFails.length} lỗi kỹ thuật cần sửa.
          </Notice>
        )}
        {isLocked && (
          <Notice bar tone="info" title="Chỉ xem được." action={statusEditable && (lease.error || lease.heldBy) && <button type="button" onClick={lease.retry} className="btn btn-secondary btn-sm">Thử lại</button>}>{lockReason}</Notice>
        )}
      </NoticeStack>

      {actionableQaFails.length > 0 && showQaPanel && (
        <Dialog title={`Còn ${actionableQaFails.length} lỗi kỹ thuật cần sửa`} label="Các lỗi kỹ thuật cần sửa" icon={AlertTriangle} onClose={() => setShowQaPanel(false)} closeLabel="Đóng danh sách lỗi"
          description="Còn lỗi thì không xuất bản được. Hãy sửa trước khi gửi duyệt."
          footer={<button type="button" disabled={loadingQa} onClick={() => void refreshQaReport()} className="btn btn-secondary">{loadingQa ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Kiểm tra lại</button>}>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {actionableQaFails.map((f, idx) => {
              const at = f.sceneId ? script.scenes.findIndex((s) => s.id === f.sceneId) : -1;
              return (
                <li key={`${f.check}-${f.sceneId ?? idx}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <p className="min-w-0">{at >= 0 && <b>Cảnh {at + 1}: </b>}{f.message}</p>
                  {at >= 0 && !isLocked && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setActiveSceneId(script.scenes[at].id); setShowQaPanel(false); }}>Sửa cảnh {at + 1}</button>
                  )}
                </li>
              );
            })}
          </ul>
          {status === 'APPROVED' && <Notice tone="warn">Video đã duyệt nên bản dựng bị khóa. Hãy nhờ Reviewer trả lại để sửa các lỗi trên trước khi xuất bản.</Notice>}
        </Dialog>
      )}

      <ClipNotesBar projectId={script.id} videoStatus={status} canResolve={!isLocked} onSeek={setSeekSec} showToast={showToast}
        reason={script.videoStatus === 'NOT_RENDERED' ? historyRejectNote || (script as any).videoReviewNote : null} />

      {clipFile && !rendering && <div data-testid="producer-clip-file" className="shrink-0 border-b border-slate-200 bg-white px-4 py-1.5"><ClipFileInfo file={clipFile} /></div>}

      <div className="studio-columns flex min-h-0 flex-1 overflow-hidden">
        <SceneListColumn
          scenes={script.scenes}
          activeSceneId={activeSceneId}
          onSelectScene={setActiveSceneId}
          onDeleteScene={handleDeleteScene}
          onReorderScenes={handleReorderScenes}
          onDuplicateScene={handleDuplicateScene}
          onChangeDuration={handleChangeDuration}
          onOpenTemplateCatalog={onOpenTemplateCatalog}
          disabled={isLocked}
          structureLocked={script.scriptStatus === 'APPROVED'}
        />

        <main className="player-fill custom-scrollbar-dark order-first flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-900 p-3 lg:order-none">
          <RemotionPlayerWrapper
            script={previewScript}
            originalScenes={originalScenes}
            activeSceneId={selectedScene.id}
            onSceneChange={(id) => setActiveSceneId(id)}
            updateSceneProperty={statusEditable ? updatePresentation : undefined}
            activeLegoPieceId={activeLegoPieceId}
            onSelectLegoPiece={setActiveLegoPieceId}
            disabled={isLocked}
            seekTimestampSec={seekSec}
            onSeekHandled={clearSeek}
            stem={stemOverlay ?? null}
            showSceneBar={false}
          />
          {isRendering && (
            <div className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-3 text-white">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold"><Spinner /> {renderStageText}</span>
                <span className="tabular-nums">{renderPercentageText}</span>
              </div>
              <div role="progressbar" aria-label="Tiến độ kết xuất" aria-valuenow={Math.round(renderProgress)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-brand-500 transition-all duration-300" style={{ width: `${renderProgress}%` }} />
              </div>
            </div>
          )}
        </main>

        <SceneInspector
          selectedScene={selectedScene}
          updateSceneProperty={updatePresentation}
          onStartRender={startRender}
          activeLegoPieceId={activeLegoPieceId}
          onSelectLegoPiece={setActiveLegoPieceId}
          disabled={isLocked}
          workflowLocked={!statusEditable}
        />
      </div>

      {showHistoryModal && (
        <Dialog title="Lịch sử kết xuất" label="Lịch sử kết xuất video" icon={History} size="lg" onClose={() => setShowHistoryModal(false)}>
          {historyError && <Notice tone="error" action={<button type="button" disabled={loadingHistory} onClick={() => void handleOpenHistory()} className="btn btn-secondary btn-sm">Thử lại</button>}>{historyError}</Notice>}
          {loadingHistory ? <Loading what="lịch sử kết xuất" className="py-12" />
            : historyJobs.length === 0 && !historyError ? <Empty title="Chưa có lần kết xuất nào." />
            : (
              <ul className="divide-y divide-slate-100">
                {historyJobs.map((job, idx) => {
                  const cancellable = ['PROCESSING', 'RENDERING', 'QUEUED', 'PENDING'].includes(job.status);
                  const cancelling = cancellingJobId === job.jobId;
                  return (
                    <li key={job.jobId || idx} className="flex flex-wrap items-center gap-2 py-2.5">
                      <span className="font-semibold text-slate-900">{job.createdAt ? formatDateTime(job.createdAt) : 'Không rõ thời gian'}</span>
                      <StatusBadge status={renderStatus(job.status)} />
                      {job.scriptVersionNo && <span className="text-[13px] text-slate-600">Kịch bản phiên bản {job.scriptVersionNo}</span>}
                      <span className="ml-auto flex gap-2">
                        {job.status === 'COMPLETED' && job.videoUrl && (
                          <a href={clipDownloadUrl(job.videoUrl, `${script.title}.mp4`)} target="_blank" rel="noreferrer" download className="btn btn-secondary btn-sm"><Download aria-hidden="true" className="h-4 w-4" /> Tải MP4</a>
                        )}
                        {(statusEditable || (!workspaceReadOnly && status === 'APPROVED')) && cancellable && (
                          <button type="button" onClick={() => void handleCancelJob(job.jobId)} disabled={cancelling} className="btn btn-danger btn-sm">{cancelling && <Spinner />} {cancelling ? 'Đang hủy…' : 'Hủy kết xuất'}</button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
        </Dialog>
      )}
    </section>
  );
};
