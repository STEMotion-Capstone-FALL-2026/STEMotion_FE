import React from 'react';
import { VideoMetadataPanel } from '../../production/VideoMetadataPanel';
import { StemProfilePanel } from '../../stem/StemProfilePanel';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Loader2,
  Play,
  Send,
  ShieldCheck,
  X,
  Youtube,
} from 'lucide-react';
import { clipDownloadUrl } from '../../../utils/fileInfo';
import type { STEMScript } from '../../../types/stem';
import { formatSubjectByGrade, parseGradeNumber } from '../../../lib/stemCurriculum';
import { SUBJECT_LABELS } from './adminConstants';
import { isCompletedVideo, type WorkspaceVideoStat } from './workspaceVideoStats';

interface WorkspaceVideosModalProps {
  selectedWsForVideos: WorkspaceVideoStat;
  wsVideosList: STEMScript[];
  loadingWsVideos: boolean;
  videoFilterTab: 'completed' | 'all';
  setVideoFilterTab: (tab: 'completed' | 'all') => void;
  previewVideo: STEMScript | null;
  setPreviewVideo: (video: STEMScript | null) => void;
  loadingPreviewUrl: boolean;
  onPreviewVideo: (script: STEMScript) => void;
  /** Opens the publish dialog: for an approved clip, or a published one to send it to YouTube. */
  onPublish?: (script: STEMScript) => void;
  loadingPublishId?: string | null;
  onClose: () => void;
  dialogRef: React.RefObject<HTMLDivElement>;
}

export const WorkspaceVideosModal: React.FC<WorkspaceVideosModalProps> = ({
  selectedWsForVideos,
  wsVideosList,
  loadingWsVideos,
  videoFilterTab,
  setVideoFilterTab,
  previewVideo,
  setPreviewVideo,
  loadingPreviewUrl,
  onPreviewVideo,
  onPublish,
  loadingPublishId = null,
  onClose,
  dialogRef,
}) => {
  const filtered =
    videoFilterTab === 'completed' ? wsVideosList.filter(isCompletedVideo) : wsVideosList;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 animate-in fade-in duration-150">
      <div
        ref={dialogRef}
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <span>Video Bài Giảng — {selectedWsForVideos.workspaceName}</span>
                <span className="text-[13px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200">
                  Khoa: {selectedWsForVideos.department}
                </span>
              </h3>
              <p className="text-[13px] text-slate-500 mt-0.5">
                {selectedWsForVideos.completedVideos} video hoàn thành • {selectedWsForVideos.totalScripts} kịch bản tổng số • {selectedWsForVideos.membersCount} thành viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition cursor-pointer"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {previewVideo && (
          <div className="p-4 bg-slate-900 text-white border-b border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-bold text-[15px] truncate">Đang phát: {previewVideo.title}</span>
                {previewVideo.subject && (
                  <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-white border border-white/20 shrink-0">
                    {formatSubjectByGrade(previewVideo.subject, previewVideo.gradeLevel)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewVideo.videoUrl && (
                  <a
                    href={clipDownloadUrl(previewVideo.videoUrl, `${previewVideo.title}.mp4`)}
                    download={`${previewVideo.title}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13px] font-semibold bg-white/10 hover:bg-white/20 text-white transition"
                  >
                    <Download className="w-4 h-4" />
                    Tải MP4
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewVideo(null)}
                  className="px-2.5 py-1 rounded-lg text-[13px] font-semibold bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
                >
                  Đóng video
                </button>
              </div>
            </div>
            {previewVideo.videoUrl ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black max-h-[360px] flex items-center justify-center border border-white/10">
                <video
                  src={previewVideo.videoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              </div>
            ) : loadingPreviewUrl ? (
              <div role="status" className="py-8 bg-slate-800/80 rounded-xl text-center text-slate-300 text-[13px] flex flex-col items-center justify-center gap-2 border border-slate-700">
                <span>Đang tải liên kết video...</span>
              </div>
            ) : (
              <div className="py-8 bg-slate-800/80 rounded-xl text-center text-slate-300 text-[13px] flex flex-col items-center justify-center gap-2 border border-slate-700">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
                <span>Bài giảng đã được duyệt nhưng chưa có URL video MP4 trực tiếp trên máy chủ.</span>
              </div>
            )}
            <div className="mt-3 space-y-3">
              <VideoMetadataPanel projectId={previewVideo.id} />
              <StemProfilePanel script={previewVideo} />
            </div>
          </div>
        )}

        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVideoFilterTab('completed')}
              className={'px-3 py-1.5 rounded-lg text-[13px] font-bold transition-colors cursor-pointer ' + (videoFilterTab === 'completed' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-200/60')}
            >
              Đã hoàn thành ({wsVideosList.filter(isCompletedVideo).length})
            </button>
            <button
              type="button"
              onClick={() => setVideoFilterTab('all')}
              className={'px-3 py-1.5 rounded-lg text-[13px] font-bold transition-colors cursor-pointer ' + (videoFilterTab === 'all' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-200/60')}
            >
              Tất cả bài giảng ({wsVideosList.length})
            </button>
          </div>
          <span className="text-[13px] text-slate-400 font-medium">
            {videoFilterTab === 'completed' ? 'Chỉ hiển thị video đã duyệt / xuất bản' : 'Hiển thị toàn bộ kịch bản và tiến độ'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[55vh]">
          {loadingWsVideos ? (
            <div className="py-12 text-center text-slate-400 text-[13px]">Đang tải danh sách video của không gian làm việc...</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-[13px] flex flex-col items-center justify-center gap-2 bg-slate-50/80 rounded-xl border border-dashed border-slate-200">
              <Film className="w-8 h-8 opacity-30 text-slate-400" />
              <span>Không có video bài giảng nào phù hợp với bộ lọc hiện tại.</span>
            </div>
          ) : (
            filtered.map((script) => {
              const isCompleted = isCompletedVideo(script);
              const isPublished = script.videoStatus === 'PUBLISHED';
              const isRendering = script.videoStatus === 'RENDERING';
              const isQa = script.videoStatus === 'IN_QA';
              const subjMeta = SUBJECT_LABELS[script.subject] || SUBJECT_LABELS.Physics;

              return (
                <div
                  key={script.id}
                  className={'p-4 rounded-xl border transition-all ' + (previewVideo?.id === script.id ? 'border-brand-500 bg-brand-50/30 ring-1 ring-brand-500' : 'border-slate-200 hover:border-slate-300 bg-white')}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={'px-2 py-0.5 rounded text-xs font-bold border ' + subjMeta.badgeClass}>
                          {formatSubjectByGrade(script.subject, script.gradeLevel)}
                        </span>
                        {script.gradeLevel && (
                          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            {(() => {
                              const g = parseGradeNumber(script.gradeLevel);
                              if (g != null) return `Lớp ${g}`;
                              return /lớp|khối/i.test(script.gradeLevel) ? script.gradeLevel : `Lớp ${script.gradeLevel}`;
                            })()}
                          </span>
                        )}
                        {isPublished ? (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã xuất bản (Thư viện)
                          </span>
                        ) : isCompleted ? (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã phê duyệt (Sẵn sàng)
                          </span>
                        ) : isRendering ? (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            Đang kết xuất MP4
                          </span>
                        ) : isQa ? (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-brand-50 text-brand-700 border border-brand-200 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Đang chờ duyệt video
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                            Bản nháp ({script.scriptStatus})
                          </span>
                        )}
                      </div>

                      <h4 className="font-bold text-[15px] text-slate-900 leading-snug">{script.title}</h4>

                      <div className="flex flex-wrap items-center gap-3 text-[13px] text-slate-400">
                        <span>Số cảnh: <b className="text-slate-600">{script.scenes?.length || script.sceneCount || 0}</b></span>
                        <span>•</span>
                        <span>Thời lượng: <b className="text-slate-600">{script.totalDurationSeconds || script.estimatedDurationSeconds || 0}s</b></span>
                        {script.ownerName && (
                          <>
                            <span>•</span>
                            <span>Tác giả: <b className="text-slate-600">{script.ownerName}</b></span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-0.5">
                      {onPublish && script.videoStatus === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => onPublish(script)}
                          disabled={loadingPublishId !== null}
                          aria-busy={loadingPublishId === script.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          title="Xuất bản clip đã duyệt vào thư viện (mã nhúng LMS) và YouTube"
                        >
                          {loadingPublishId === script.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                          <span>Xuất bản</span>
                        </button>
                      )}
                      {onPublish && isPublished && (
                        <button
                          type="button"
                          onClick={() => onPublish(script)}
                          disabled={loadingPublishId !== null}
                          aria-busy={loadingPublishId === script.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          title="Xem trạng thái YouTube; đăng lên YouTube nếu clip chưa có trên kênh"
                        >
                          {loadingPublishId === script.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Youtube className="w-4 h-4" />}
                          <span>YouTube</span>
                        </button>
                      )}
                      {script.videoUrl ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onPreviewVideo(script)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold bg-brand-600 hover:bg-brand-700 text-white transition-all cursor-pointer"
                            title="Phát video này"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Phát video</span>
                          </button>
                          <a
                            href={clipDownloadUrl(script.videoUrl, `${script.title}.mp4`)}
                            download={`${script.title}.mp4`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-brand-600 hover:bg-slate-50 transition"
                            title="Tải MP4 về máy"
                          >
                            <Download className="w-[18px] h-[18px]" />
                          </a>
                        </>
                      ) : isCompleted ? (
                        <button
                          type="button"
                          onClick={() => onPreviewVideo(script)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[13px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition cursor-pointer"
                        >
                          <span>Xem chi tiết</span>
                        </button>
                      ) : (
                        <span className="text-[13px] text-slate-400 italic">Chưa có MP4</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-[13px] text-slate-500">
            Hiển thị tổng số {wsVideosList.length} bài giảng trong không gian này.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-[13px] font-bold bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
