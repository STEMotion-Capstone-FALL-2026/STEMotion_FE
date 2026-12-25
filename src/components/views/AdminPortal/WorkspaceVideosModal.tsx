import React from 'react';
import { Download, Film, Play, Send, Youtube } from 'lucide-react';
import { VideoMetadataPanel } from '../../production/VideoMetadataPanel';
import { StemProfilePanel } from '../../stem/StemProfilePanel';
import { clipDownloadUrl, formatDuration } from '../../../utils/fileInfo';
import type { STEMScript } from '../../../types/stem';
import { formatSubjectByGrade, parseGradeNumber } from '../../../lib/stemCurriculum';
import { projectStatus } from '../../../lib/status';
import { Dialog } from '../../ui/Dialog';
import { Notice } from '../../ui/Notice';
import { Empty, Loading, Spinner } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';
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
}

const gradeText = (grade?: string) => {
  if (!grade) return null;
  const number = parseGradeNumber(grade);
  return number != null ? `Lớp ${number}` : /lớp|khối/i.test(grade) ? grade : `Lớp ${grade}`;
};

export const WorkspaceVideosModal: React.FC<WorkspaceVideosModalProps> = ({
  selectedWsForVideos, wsVideosList, loadingWsVideos, videoFilterTab, setVideoFilterTab, previewVideo, setPreviewVideo,
  loadingPreviewUrl, onPreviewVideo, onPublish, loadingPublishId = null, onClose,
}) => {
  const completed = wsVideosList.filter(isCompletedVideo);
  const filtered = videoFilterTab === 'completed' ? completed : wsVideosList;

  return (
    <Dialog title={`Video của "${selectedWsForVideos.workspaceName}"`} label="Danh sách video bài giảng" icon={Film} size="xl" onClose={onClose} bodyClassName="space-y-3"
      description={`${selectedWsForVideos.completedVideos} video hoàn thành trong ${selectedWsForVideos.totalScripts} dự án · ${selectedWsForVideos.membersCount} thành viên`}
      toolbar={
        <div className="tabs" role="group" aria-label="Lọc video">
          <button type="button" aria-pressed={videoFilterTab === 'completed'} onClick={() => setVideoFilterTab('completed')} className="tab">Đã hoàn thành ({completed.length})</button>
          <button type="button" aria-pressed={videoFilterTab === 'all'} onClick={() => setVideoFilterTab('all')} className="tab">Tất cả ({wsVideosList.length})</button>
        </div>
      }>
      {previewVideo && (
        <section aria-label="Video đang xem" className="space-y-3 rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="heading-section min-w-0 flex-1 break-words">{previewVideo.title}</h3>
            {previewVideo.videoUrl && (
              <a href={clipDownloadUrl(previewVideo.videoUrl, `${previewVideo.title}.mp4`)} download={`${previewVideo.title}.mp4`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <Download aria-hidden="true" className="h-4 w-4" /> Tải MP4
              </a>
            )}
            <button type="button" onClick={() => setPreviewVideo(null)} className="btn btn-ghost btn-sm">Đóng video</button>
          </div>
          {previewVideo.videoUrl ? (
            <video src={previewVideo.videoUrl} controls autoPlay className="mx-auto max-h-[50vh] w-full rounded-lg bg-black object-contain" />
          ) : loadingPreviewUrl ? <Loading what="video" />
            : <Notice tone="warn">Dự án đã được duyệt nhưng máy chủ chưa có tệp video.</Notice>}
          <VideoMetadataPanel projectId={previewVideo.id} />
          <StemProfilePanel script={previewVideo} />
        </section>
      )}

      {loadingWsVideos ? <Loading what="danh sách video" className="py-12" />
        : filtered.length === 0 ? <Empty title={videoFilterTab === 'completed' ? 'Chưa có video nào hoàn thành.' : 'Chưa có dự án nào.'} />
        : (
          <ul className="space-y-2">
            {filtered.map((script) => {
              const seconds = script.totalDurationSeconds || script.estimatedDurationSeconds || 0;
              const facts = [
                formatSubjectByGrade(script.subject, script.gradeLevel), gradeText(script.gradeLevel),
                `${script.scenes?.length || script.sceneCount || 0} cảnh`, seconds > 0 && formatDuration(seconds), script.ownerName,
              ].filter(Boolean);
              const publishing = loadingPublishId === script.id;
              return (
                <li key={script.id} className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${previewVideo?.id === script.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                  <div className="min-w-0 flex-1 basis-64">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words font-semibold text-slate-900">{script.title}</h3>
                      <StatusBadge status={projectStatus(script)} />
                    </div>
                    <p className="text-[13px] text-slate-600">{facts.join(' · ')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {script.videoUrl ? (
                      <>
                        <a href={clipDownloadUrl(script.videoUrl, `${script.title}.mp4`)} download={`${script.title}.mp4`} target="_blank" rel="noopener noreferrer"
                          className="btn btn-ghost btn-sm btn-icon" aria-label={`Tải MP4 của ${script.title}`} title="Tải MP4 về máy"><Download aria-hidden="true" className="h-4 w-4" /></a>
                        <button type="button" onClick={() => onPreviewVideo(script)} className="btn btn-secondary btn-sm"><Play aria-hidden="true" className="h-4 w-4" /> Phát video</button>
                      </>
                    ) : isCompletedVideo(script)
                      ? <button type="button" onClick={() => onPreviewVideo(script)} className="btn btn-secondary btn-sm">Xem chi tiết</button>
                      : <span className="text-[13px] text-slate-600">Chưa có video</span>}
                    {onPublish && script.videoStatus === 'PUBLISHED' && (
                      <button type="button" onClick={() => onPublish(script)} disabled={loadingPublishId !== null} aria-busy={publishing} title="Xem trạng thái YouTube, hoặc đăng lên nếu video chưa có trên kênh" className="btn btn-secondary btn-sm">
                        {publishing ? <Spinner /> : <Youtube aria-hidden="true" className="h-4 w-4" />} YouTube
                      </button>
                    )}
                    {onPublish && script.videoStatus === 'APPROVED' && (
                      <button type="button" onClick={() => onPublish(script)} disabled={loadingPublishId !== null} aria-busy={publishing} className="btn btn-primary btn-sm">
                        {publishing ? <Spinner /> : <Send aria-hidden="true" className="h-4 w-4" />} Xuất bản
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </Dialog>
  );
};
