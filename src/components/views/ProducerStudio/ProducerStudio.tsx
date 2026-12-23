import { unsyncedNarrationScenes, withPreviewAudio } from '../../../utils/narration';
import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { useEditLease } from '../../../hooks/useEditLease';
import { useActionGuard } from '../../../hooks/useActionGuard';
import { useDialog } from '../../../hooks/useDialog';
import { notifyError } from '../../../lib/toast';
import {
  Play,
  Cpu,
  Sparkles,
  Send,
  Lock,
  Loader2,
  History,
  CheckCircle2,
  AlertTriangle,
  X,
  RefreshCw,
  Download,
  Palette,
  Clock,
  Volume2,
  ChevronDown,
  Check,
} from 'lucide-react';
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
import { clipDownloadUrl } from '../../../utils/fileInfo';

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

export const THEME_OPTIONS: { id: VisualTheme; name: string; icon: string; previewClass: string }[] = [
  { id: 'default', name: 'Hiện đại (Indigo)', icon: '✨', previewClass: 'from-brand-600 to-brand-700' },
  { id: 'cyber', name: 'Dark Cyber (Tin / Lý)', icon: '⚡', previewClass: 'from-slate-900 via-cyan-950 to-slate-900' },
  { id: 'emerald', name: 'Nature Lab (Sinh / Hóa)', icon: '🌿', previewClass: 'from-emerald-700 to-teal-800' },
  { id: 'sunset', name: 'Sáng tạo (Đại chúng)', icon: '🌅', previewClass: 'from-amber-600 to-rose-600' },
  { id: 'academic', name: 'Học thuật (Toán học)', icon: '📘', previewClass: 'from-slate-800 to-slate-900' },
  { id: 'chalkboard', name: 'Bảng Phấn Lớp Học (Toán / Lý)', icon: '🖍️', previewClass: 'from-emerald-950 to-green-900' },
  { id: 'daylight', name: 'Canva Pastel Sáng (Bài giảng)', icon: '☀️', previewClass: 'from-amber-100 via-sky-100 to-brand-100' },
  { id: 'blueprint', name: 'Kỹ thuật & Robotics (Blueprint)', icon: '📐', previewClass: 'from-brand-800 to-brand-950' },
  { id: 'solar', name: 'Quang học & Thực nghiệm (Vids Lab)', icon: '🧪', previewClass: 'from-teal-800 to-amber-700' },
  { id: 'notebook', name: 'Sổ tay STEM (Nền giấy, viền mực)', icon: '📒', previewClass: 'from-amber-50 via-orange-50 to-yellow-100' },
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
  handleMoveScene: (index: number, direction: 'up' | 'down') => void;
  handleReorderScenes: (fromIndex: number, toIndex: number) => void;
  handleDuplicateScene: (scene: SceneData) => void;
  handleChangeDuration: (sceneId: string, seconds: number) => void;
  handleUpdateSceneTitle: (sceneId: string, newTitle: string) => void;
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
  showToast?: (message: string, type?: 'success' | 'info' | 'warn') => void;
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
  handleMoveScene,
  handleReorderScenes,
  handleDuplicateScene,
  handleChangeDuration,
  handleUpdateSceneTitle,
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
  const clipFile = useClipFile(script.id, script.videoUrl);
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
  const lockReason = rendering ? 'Đang kết xuất. Có thể chỉnh sửa sau khi hoàn tất.'
    : statusEditable && lease.heldBy
    ? `${lease.heldBy} đang chỉnh bản dựng này. Bạn đang xem ở chế độ chỉ đọc; bạn sửa được khi họ đóng trình dựng (chậm nhất 90 giây sau khi họ rời đi).`
    : statusEditable && lease.error ? lease.error
    : isSubmittingForReview
    ? 'Đang lưu và gửi bản dựng. Vui lòng chờ trước khi chỉnh sửa.'
    : isSyncingDurations
    ? 'Đang đồng bộ thời lượng. Vui lòng chờ trước khi chỉnh sửa hoặc gửi duyệt.'
    : withdrawn
      ? 'Clip đã bị gỡ xuất bản: không render hay xuất bản lại được. Muốn sửa, lưu trữ dự án này và tạo dự án mới.'
    : status === 'IN_QA'
      ? 'Clip đang chờ thẩm định.'
      : status === 'APPROVED' || status === 'PUBLISHED'
      ? 'Clip đã được phê duyệt hoặc xuất bản. Không thể chỉnh sửa thêm.'
      : production?.lockedReason || 'Bản dựng đang ở chế độ chỉ đọc.';

  // Approving a clip starts its MP4. Publishing needs that file, so the button follows the render.
  const approvedRender = useRenderProgress(script.id, status === 'APPROVED' && !isRendering, (url) => onVideoReady?.(url), true);
  const [renderFailure, setRenderFailure] = useState<string | null>(null);
  useEffect(() => {
    setRenderFailure(null);
    if (isRendering || !(status === 'NOT_RENDERED' || approvedRender.status === 'FAILED')) return;
    let active = true;
    renderService
      .getHistory(script.id)
      .then(([latest]) => {
        // A render somebody cancelled is not a fault to report.
        if (active && latest?.status === 'FAILED' && latest.errorMessage !== 'Cancelled by user') {
          setRenderFailure(translateRenderJobError(latest.errorMessage));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [script.id, status, isRendering, approvedRender.status]);

  const canPublish = status === 'PUBLISHED' || (status === 'APPROVED' && approvedRender.status === 'COMPLETED' && !isRendering);
  const action = withdrawn
    ? { label: 'Đã gỡ xuất bản', run: undefined, disabled: true }
    : status === 'PUBLISHED'
    ? { label: 'Xem clip đã xuất bản', run: onOpenPublishModal, disabled: !onOpenPublishModal }
    : canPublish
    ? { label: 'Xuất bản (đã duyệt)', run: onOpenPublishModal, disabled: !onOpenPublishModal }
    : status === 'APPROVED'
    ? !isRendering && approvedRender.status === 'FAILED'
      ? { label: 'Kết xuất lại', run: startRender, disabled: false }
      : { label: 'Đang kết xuất MP4…', run: undefined, disabled: true }
    : rendering
      ? { label: 'Đang kết xuất…', run: undefined, disabled: true }
      : { label: production ? `Kết xuất bản dựng r${production.revision} (Tùy chọn)` : 'Kết xuất MP4 (Tùy chọn)', run: startRender, disabled: isRendering };

  const [activeLegoPieceId, setActiveLegoPieceId] = useState<string | null>(null);
  const [seekSec, setSeekSec] = useState<number | null>(null);
  const clearSeek = useCallback(() => setSeekSec(null), []);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const historyDialog = useDialog(showHistoryModal, 'Lịch sử kết xuất video', () => setShowHistoryModal(false));
  const [historyJobs, setHistoryJobs] = useState<RenderHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [qaReport, setQaReport] = useState<QaReport | null>(null);
  const [loadingQa, setLoadingQa] = useState(false);
  const [showQaPanel, setShowQaPanel] = useState(false);

  const refreshQaReport = async () => {
    if (!script.id) return;
    setLoadingQa(true);
    try {
      const rep = await reviewService.getQaReport(script.id);
      setQaReport(rep);
    } catch {
      setQaReport(null);
    } finally {
      setLoadingQa(false);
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
          message: `Tổng thời lượng clip hiện tại là ${totalDurationSec}s, ngắn hơn ngưỡng tối thiểu 20s. Hãy tăng thời lượng phân cảnh lên ≥ 20s.`,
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
  const activeThemeOption = THEME_OPTIONS.find((t) => t.id === selectedTheme) ?? THEME_OPTIONS[0];
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!themeMenuOpen) return;
    if (isLocked) {
      setThemeMenuOpen(false);
      return;
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [themeMenuOpen, isLocked]);

  const ttsPreview = useTtsPreview(script.id, script.scenes, showToast);

  const previewScript = useMemo<STEMScript>(
    () => withPreviewAudio(script, ttsPreview.previewAudioBySceneId),
    [script, ttsPreview.previewAudioBySceneId]
  );

  const handleSelectTheme = (themeId: VisualTheme) => {
    if (isLocked) {
      showToast?.(lockReason, 'warn');
      return;
    }
    onUpdateTheme?.(themeId);
    showToast?.(`Đã áp dụng phong cách hình ảnh: ${THEME_OPTIONS.find(t => t.id === themeId)?.name}`, 'info');
  };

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
        const msg = err.message || 'Lỗi khi tải lịch sử render.';
        setHistoryError(msg);
        notifyError(err, 'Lỗi khi tải lịch sử render.');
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
      showToast?.('Đã hủy tiến trình kết xuất video.', 'info');
      try {
        const jobs = await renderService.getHistory(projectId);
        if (activeProject.current === projectId) setHistoryJobs(jobs);
      } catch {
        const msg = 'Đã gửi lệnh hủy nhưng chưa tải lại được danh sách. Hãy tải lại lịch sử.';
        setHistoryError(msg);
        notifyError(msg);
      }
    } catch (err: any) {
      showToast?.(err.message || 'Không thể hủy job render này.', 'warn');
    } finally {
      setCancellingJobId(null);
    }
  });

  const updatePresentation: typeof updateSceneProperty = updater => updateSceneProperty((before: SceneData) => {
    const identity={...before};
    let after:SceneData;
    try{after=assertPresentationIdentity(identity,updater({...before}));}
    catch(error){showToast?.((error as Error).message,'warn');return before;}
    // Conditional/unclassified visual fields still need semantic review; no P5 proof is claimed.
    return after;
  });
  return (
    <section className="studio-workspace flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Top Bar Studio */}
      <div className="bg-white border-b px-4 py-2 text-[13px] shrink-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-2">
          <h1 className="min-w-0 break-words text-base font-bold text-slate-900">{script.title}</h1>
          <span className="text-slate-500 whitespace-nowrap">
            {script.scenes.length} cảnh · {totalDurationSec}s
          </span>
          {overRecommendedLength && (
            <span
              data-testid="qa-length-recommendation"
              className="px-2 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-800 text-[13px] font-semibold flex items-center gap-1"
              title={`Clip dài ${totalDurationSec}s, vượt mức khuyến nghị ${RECOMMENDED_MAX_CLIP_SECONDS}s. Đây chỉ là cảnh báo: clip vẫn gửi duyệt và xuất bản được.`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Dài hơn khuyến nghị {RECOMMENDED_MAX_CLIP_SECONDS}s</span>
            </span>
          )}
          {production && (
            <span
              className={`px-2 py-0.5 rounded border text-[13px] font-semibold flex items-center gap-1 ${
                production.editable
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
              title={isLocked ? lockReason : 'Chỉnh thuộc tính từng cảnh; kịch bản đã duyệt không đổi'}
            >
              {production.editable ? null : <Lock className="w-3.5 h-3.5" />}
              {production.saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Bản dựng {production.revision === 0 ? 'chưa chỉnh' : `r${production.revision}`} · từ kịch bản v{production.scriptVersionNo}
            </span>
          )}
          {actionableQaFails.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowQaPanel((v) => !v)}
              className="px-2.5 py-0.5 rounded-full border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[13px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Bấm để xem/ẩn danh sách lỗi Kiểm định kỹ thuật sẽ chặn xuất bản"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>QA kỹ thuật: {actionableQaFails.length} lỗi cần sửa</span>
            </button>
          ) : qaReport ? (
            <span className="px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-[13px] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đạt QA kỹ thuật</span>
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 [&>button]:whitespace-nowrap">
          {/* Google Vids Theme Selector (scrollable popover when editable, read-only badge when workflow-locked) */}
          <div ref={themeMenuRef} className="relative flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
            <Palette className="w-4 h-4 text-brand-600 shrink-0" />
            <span className="text-[13px] text-slate-500 font-medium whitespace-nowrap">Phong cách</span>
            {statusEditable ? (
              <>
                <button
                  type="button"
                  aria-label="Phong cách bản dựng"
                  aria-haspopup="listbox"
                  aria-expanded={themeMenuOpen}
                  disabled={isLocked}
                  onClick={() => {
                    if (isLocked) {
                      showToast?.(lockReason, 'warn');
                      return;
                    }
                    setThemeMenuOpen((prev) => !prev);
                  }}
                  className={`bg-transparent text-[13px] font-semibold border-none outline-none flex items-center gap-1.5 pr-0.5 whitespace-nowrap ${
                    isLocked ? 'cursor-not-allowed opacity-60 text-slate-500' : 'cursor-pointer text-slate-800 hover:text-brand-700'
                  }`}
                  title={isLocked ? lockReason : 'Chọn bộ Theme màu & phong cách hình ảnh đồng nhất (Google Vids style)'}
                >
                  <span>{activeThemeOption.icon} {activeThemeOption.name}</span>
                  <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${themeMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {themeMenuOpen && !isLocked && (
                  <div
                    role="listbox"
                    aria-label="Danh sách phong cách bản dựng"
                    className="absolute left-0 top-full mt-1.5 z-50 w-64 max-h-52 overflow-y-auto overscroll-contain bg-white border border-slate-200 rounded-xl shadow-lg py-1"
                  >
                    {THEME_OPTIONS.map((theme) => {
                      const isSelected = theme.id === selectedTheme;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          data-theme-id={theme.id}
                          onClick={() => {
                            handleSelectTheme(theme.id);
                            setThemeMenuOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-brand-50 text-brand-700 font-bold'
                              : 'text-slate-700 hover:bg-slate-50 font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`w-3 h-3 rounded-full shrink-0 ${theme.previewClass} border border-black/10`}
                            />
                            <span className="truncate">{theme.icon} {theme.name}</span>
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-brand-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <span className="text-[13px] font-semibold text-slate-700 whitespace-nowrap pr-0.5">
                {activeThemeOption.icon} {activeThemeOption.name}
              </span>
            )}
          </div>

          {statusEditable && (
            <button
              disabled={isLocked || !onSyncDurations}
              aria-busy={isSyncingDurations}
              onClick={() => {
                if (isLocked) {
                  showToast?.(lockReason, 'warn');
                  return;
                }
                if (!onSyncDurations) {
                  showToast?.('Chưa kết nối được dịch vụ đo giọng đọc từ máy chủ.', 'warn');
                  return;
                }
                void onSyncDurations();
              }}
              className={`px-3 py-1.5 font-semibold rounded-lg border flex items-center space-x-1.5 transition-colors ${
                isLocked || !onSyncDurations
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200 cursor-pointer'
              }`}
              title={
                isLocked
                  ? lockReason
                  : !onSyncDurations
                  ? 'Chưa sẵn sàng kết nối dịch vụ đồng bộ giọng đọc máy chủ'
                  : 'Đồng bộ thời lượng các phân cảnh theo giọng đọc trên máy chủ'
              }
            >
              {isSyncingDurations ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Sparkles className={`w-4 h-4 ${isLocked || !onSyncDurations ? 'text-slate-400' : 'text-amber-600'}`} />}
              <span>{isSyncingDurations ? 'Đang đồng bộ…' : 'Khớp giọng đọc'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={ttsPreview.isPreloadingAll || ttsPreview.narrationSceneCount === 0}
            aria-busy={ttsPreview.isPreloadingAll}
            onClick={() => void ttsPreview.preloadAllScenes()}
            className={`px-3 py-1.5 font-semibold rounded-lg border flex items-center space-x-1.5 transition-colors ${
              ttsPreview.isPreloadingAll || ttsPreview.narrationSceneCount === 0
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                : ttsPreview.readyAudioCount >= ttsPreview.narrationSceneCount && ttsPreview.narrationSceneCount > 0
                  ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-200 cursor-pointer'
                  : 'bg-sky-50 text-sky-800 hover:bg-sky-100 border-sky-200 cursor-pointer'
            }`}
            title="Tải giọng đọc TTS thật từ máy chủ Render vào trình phát xem trước (đồng bộ với video kết xuất)"
          >
            {ttsPreview.isPreloadingAll ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            <span>
              {ttsPreview.isPreloadingAll
                ? 'Đang tải giọng đọc…'
                : ttsPreview.readyAudioCount >= ttsPreview.narrationSceneCount && ttsPreview.narrationSceneCount > 0
                  ? `Giọng TTS (${ttsPreview.readyAudioCount}/${ttsPreview.narrationSceneCount})`
                  : ttsPreview.readyAudioCount > 0
                    ? `Tải giọng TTS (${ttsPreview.readyAudioCount}/${ttsPreview.narrationSceneCount})`
                    : 'Tải giọng đọc thật'}
            </span>
          </button>
          {statusEditable && onSubmitForReview ? (
            <button
              onClick={onSubmitForReview}
              aria-busy={isSubmittingForReview}
              disabled={isLocked}
              className={`px-4 py-1.5 rounded-lg flex items-center space-x-1.5 transition-colors font-bold ${
                isLocked ? 'bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed'
                  : 'bg-brand-600 hover:bg-brand-700 text-white cursor-pointer'
              }`}
              title={isLocked ? lockReason : 'Gửi bản dựng cho Reviewer thẩm định'}
            >
              {isSubmittingForReview ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>Đang lưu và gửi duyệt…</span></>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Gửi duyệt</span>
                </>
              )}
            </button>
          ) : status === 'IN_QA' ? (
            <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="w-4 h-4 text-amber-700" />
              <span>Đang chờ duyệt</span>
            </span>
          ) : status === 'APPROVED' || status === 'PUBLISHED' ? (
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold flex items-center gap-1.5 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>Đã duyệt</span>
            </span>
          ) : null}
          <button
            onClick={() => void handleOpenHistory()}
            className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg flex items-center space-x-1 cursor-pointer"
            title="Xem các lần kết xuất và tải MP4"
          >
            <History className="w-4 h-4 text-slate-600" />
            <span>Lịch sử Render</span>
          </button>
          {(statusEditable || (!workspaceReadOnly && status === 'APPROVED') || status === 'PUBLISHED') && (
            <button
              onClick={action.run}
              disabled={action.disabled || (statusEditable && isLocked) || isSyncingDurations || isSubmittingForReview}
              className={`px-3.5 py-1.5 font-bold rounded-lg border flex items-center space-x-1.5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                canPublish
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs border-emerald-500'
                  : status === 'APPROVED' && !action.disabled
                  ? 'bg-brand-600 hover:bg-brand-700 text-white border-brand-600'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 shadow-2xs'
              }`}
              title={
                status === 'PUBLISHED'
                  ? 'Clip đã xuất bản: tải MP4 và xem trạng thái tải lên YouTube'
                  : canPublish
                  ? 'Clip đã được Reviewer duyệt - xuất bản YouTube hoặc thư viện'
                  : status === 'APPROVED'
                  ? action.disabled ? 'Xuất bản được khi MP4 kết xuất xong' : 'Kết xuất lại MP4 của bản đã duyệt'
                  : statusEditable && isLocked
                  ? lockReason
                  : 'Kết xuất MP4 1080p từ bản dựng hiện tại, rồi chuyển Reviewer duyệt clip'
              }
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{action.label}</span>
            </button>
          )}
        </div>
      </div>

      <StemReadOnlySummary compact script={script} compositionVersionNo={production?.scriptVersionNo} compositionRevision={production?.revision}>
        <p role="note" className="text-slate-600">{PRESENTATION_REVIEW_NOTICE}</p>
      </StemReadOnlySummary>
      {isLocked && (
        <div role="status" className="bg-amber-50 border-b border-amber-200 px-4 py-1 flex items-center justify-between text-amber-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-800">
              <Lock className="w-4 h-4" />
            </div>
            <div className="text-[13px]">
              <span className="font-bold text-amber-950">Chỉ đọc: </span>
              <span className="text-amber-900 font-medium">{lockReason}</span>
              {statusEditable && (lease.error || lease.heldBy) && <button type="button" onClick={lease.retry} className="ml-2 underline">Thử lại</button>}
            </div>
          </div>
        </div>
      )}

      {/* Modal Chi Tiết Lỗi Kiểm Định Kỹ Thuật (Pre-publish QA) */}
      {actionableQaFails.length > 0 && showQaPanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết lỗi kiểm định kỹ thuật"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowQaPanel(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl border border-slate-200 max-w-xl w-full max-h-[80vh] flex flex-col shadow-2xl overflow-hidden text-[13px]"
          >
            <div className="px-5 py-4 border-b border-slate-100 bg-rose-50/80 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-extrabold text-[15px] text-slate-900">
                    Kiểm định kỹ thuật chưa đạt ({actionableQaFails.length} lỗi)
                  </h3>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    Các lỗi dưới đây sẽ chặn bước Xuất bản vào Thư viện. Hãy khắc phục trước khi gửi duyệt.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQaPanel(false)}
                aria-label="Đóng danh sách lỗi QA"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer shrink-0"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-2.5">
              {actionableQaFails.map((f, idx) => {
                const targetSceneIdx = f.sceneId ? script.scenes.findIndex((s) => s.id === f.sceneId) : -1;
                return (
                  <div
                    key={`${f.check}-${f.sceneId ?? idx}`}
                    className="rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <p className="text-rose-950 leading-snug">
                      {targetSceneIdx >= 0 && <b className="mr-1">[Cảnh #{targetSceneIdx + 1}]</b>}
                      {f.message}
                    </p>
                    {targetSceneIdx >= 0 && !isLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSceneId(script.scenes[targetSceneIdx].id);
                          setShowQaPanel(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[13px] shrink-0 cursor-pointer"
                      >
                        Sửa Cảnh #{targetSceneIdx + 1} →
                      </button>
                    )}
                  </div>
                );
              })}

              {status === 'APPROVED' && (
                <p className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[13px] text-amber-900 leading-relaxed">
                  Clip đang ở trạng thái <b>Đã duyệt</b> nên bị khóa chỉnh sửa. Hãy yêu cầu mở lại bản dựng (trả về sản xuất) để khắc phục các lỗi trên trước khi xuất bản.
                </p>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={loadingQa}
                onClick={() => void refreshQaReport()}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[13px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingQa ? 'animate-spin' : ''}`} />
                <span>Quét lại QA</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQaPanel(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-[13px] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Banner Thông Báo Nếu Clip Bị Reviewer Trả Về */}
      {Boolean(historyRejectNote || (script as any).videoReviewNote) && script.videoStatus === 'NOT_RENDERED' && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-start gap-3 text-amber-900 shrink-0 z-10 animate-in fade-in">
          <AlertTriangle className="w-[18px] h-[18px] text-amber-600 shrink-0 mt-0.5" />
          <div className="text-[13px]">
            <span className="font-bold text-slate-900">Reviewer yêu cầu sửa lại clip: </span>
            <span className="font-medium text-amber-900 italic">
              &ldquo;{historyRejectNote || (script as any).videoReviewNote || (script as any).reviewNote}&rdquo;
            </span>
          </div>
        </div>
      )}

      <ClipNotesBar
        projectId={script.id}
        videoStatus={status}
        canResolve={statusEditable}
        onSeek={setSeekSec}
        showToast={showToast}
      />

      {clipFile && !rendering && (
        <div className="border-b border-slate-200 bg-white px-6 py-2 shrink-0" data-testid="producer-clip-file">
          <ClipFileInfo file={clipFile} />
        </div>
      )}

      {renderFailure && !renderError && (
        <div role="alert" className="bg-rose-50 border-b border-rose-200 px-6 py-2.5 flex items-start gap-3 text-rose-900 text-[13px] shrink-0">
          <AlertTriangle className="w-[18px] h-[18px] text-rose-600 shrink-0 mt-0.5" />
          <p>
            <span className="font-bold">Lần kết xuất gần nhất thất bại: </span>{renderFailure}
            {status === 'APPROVED' && ' Bấm “Kết xuất lại”; không cần duyệt lại video.'}
          </p>
        </div>
      )}

      {statusEditable && unsyncedScenes.length > 0 && (
        <div role="status" data-testid="narration-not-synced" className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-3 text-amber-900 shrink-0 z-10">
          <AlertTriangle className="w-[18px] h-[18px] text-amber-600 shrink-0" />
          <p className="text-[13px] flex-1">
            <span className="font-bold text-slate-900">Chưa thể gửi duyệt: </span>
            {unsyncedScenes.length} cảnh chưa có giọng đọc và phụ đề khớp lời thoại (cảnh {unsyncedScenes.join(', ')}).
            Reviewer sẽ không nghe được giọng đọc và không thấy phụ đề chạy theo.
          </p>
          {onSyncDurations && (
            <button
              type="button"
              disabled={isLocked}
              aria-busy={isSyncingDurations}
              onClick={() => void onSyncDurations()}
              className="px-3 py-1.5 text-[13px] font-semibold rounded-lg border border-amber-300 bg-white text-amber-800 hover:bg-amber-100 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {isSyncingDurations ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-600" />}
              <span>{isSyncingDurations ? 'Đang đồng bộ…' : 'Đồng bộ giọng đọc & phụ đề'}</span>
            </button>
          )}
        </div>
      )}

      {renderError && <div role="alert" className="bg-rose-50 border-b border-rose-200 p-3 text-[15px] text-rose-900"><p>{renderError}</p><p>Job có thể vẫn chạy trên máy chủ nếu mất kết nối. Kiểm tra lịch sử trước khi gửi yêu cầu kết xuất mới.</p><button className="underline font-semibold" onClick={() => void handleOpenHistory()}>Kiểm tra lịch sử render</button></div>}
      {/* 3 CỘT ĐỘNG: Cột Trái (Scenes list) - Cột Giữa (Remotion Player Live) - Cột Phải (Live Props Inspector) */}
      <div className="studio-columns flex-1 min-h-0 flex overflow-hidden">
        {/* Cột 1: Danh sách cảnh */}
        <SceneListColumn
          scenes={script.scenes}
          activeSceneId={activeSceneId}
          onSelectScene={setActiveSceneId}
          onDeleteScene={handleDeleteScene}
          onMoveScene={handleMoveScene}
          onReorderScenes={handleReorderScenes}
          onDuplicateScene={handleDuplicateScene}
          onChangeDuration={handleChangeDuration}
          onUpdateSceneTitle={handleUpdateSceneTitle}
          onOpenTemplateCatalog={onOpenTemplateCatalog}
          disabled={isLocked}
          structureLocked={script.scriptStatus === 'APPROVED'}
        />

        {/* Cột 2: LIVE REMOTION PLAYER (Chạy Animation, KaTeX thật) */}
        <main className="order-first lg:order-none flex-1 min-h-0 bg-slate-900 p-3 md:p-5 overflow-y-auto custom-scrollbar-dark flex flex-col justify-start">
          <div className="w-full max-w-5xl mx-auto space-y-4 pb-6">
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
            />

            {/* BullMQ Render Progress Simulator (Khi bấm Kết Xuất MP4) */}
            {isRendering && (
              <div className="w-full bg-slate-800 border border-slate-700 rounded-xl p-4 text-[13px] text-white animate-fade-in">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold flex items-center space-x-2">
                    <Cpu className="w-[18px] h-[18px] text-brand-400 animate-spin" />
                    <span>{renderStageText}</span>
                  </span>
                  <span className="font-mono text-brand-400 font-bold">{renderPercentageText}</span>
                </div>
                <div className="w-full bg-slate-700 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-brand-500 h-full transition-all duration-300 rounded-full"
                    style={{ width: `${renderProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Cột 3: LIVE PROPS INSPECTOR */}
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

      {/* Modal Lịch Sử Render & Retry Job */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div ref={historyDialog} className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-brand-600" />
                <h2 className="text-base font-bold text-slate-900">Lịch Sử Kết Xuất Video (Render Jobs)</h2>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 text-[13px]">
              {historyError && <div role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-rose-800">{historyError} <button disabled={loadingHistory} onClick={() => void handleOpenHistory()} className="font-bold underline">Tải lại lịch sử</button></div>}
              {loadingHistory ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                  Đang tải danh sách các tiến trình render...
                </div>
              ) : historyJobs.length === 0 && !historyError ? (
                <div className="py-12 text-center text-slate-500">
                  Chưa có lần kết xuất nào cho dự án này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {historyJobs.map((job, idx) => {
                    const isFailed = job.status === 'FAILED';
                    const isCompleted = job.status === 'COMPLETED';
                    const isProcessing = job.status === 'PROCESSING' || job.status === 'RENDERING';
                    const isCancellable = isProcessing || job.status === 'QUEUED' || job.status === 'PENDING';
                    return (
                      <div
                        key={job.jobId || idx}
                        className="py-3.5 flex items-center justify-between hover:bg-slate-50/80 px-3 rounded-xl transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">
                              Job #{job.jobId.slice(0, 8)}
                            </span>
                            {isCompleted ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-emerald-100 text-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn tất
                              </span>
                            ) : isFailed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-rose-100 text-rose-800">
                                <AlertTriangle className="w-3.5 h-3.5" /> Thất bại
                              </span>
                            ) : isProcessing ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-brand-100 text-brand-800">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang render
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[13px] font-bold bg-amber-100 text-amber-800">
                                {job.status}
                              </span>
                            )}
                            {job.scriptVersionNo && (
                              <span className="text-slate-500 text-[13px]">
                                • Kịch bản v{job.scriptVersionNo}
                              </span>
                            )}
                          </div>
                          <div className="text-[13px] text-slate-500 flex items-center gap-3">
                            <span>
                              Thời gian: {job.createdAt ? new Date(job.createdAt).toLocaleString('vi-VN') : 'N/A'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isCompleted && job.videoUrl && (
                            <a
                              href={clipDownloadUrl(job.videoUrl, `${script.title}.mp4`)}
                              target="_blank"
                              rel="noreferrer"
                              download
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[13px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>Tải MP4</span>
                            </a>
                          )}
                          {(statusEditable || (!workspaceReadOnly && status === 'APPROVED')) && isCancellable && (
                            <button
                              type="button"
                              onClick={() => void handleCancelJob(job.jobId)}
                              disabled={cancellingJobId === job.jobId}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-800 border border-amber-200 rounded-lg text-[13px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Hủy tiến trình kết xuất đang chờ hoặc đang chạy"
                            >
                              {cancellingJobId === job.jobId ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <X className="w-4 h-4" />
                              )}
                              <span>{cancellingJobId === job.jobId ? 'Đang hủy…' : 'Hủy'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-[13px] font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
