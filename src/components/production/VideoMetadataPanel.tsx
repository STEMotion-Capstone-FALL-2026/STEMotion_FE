import { useEffect, useState, type ReactNode } from 'react';
import { formatSubjectByGrade, parseGradeNumber } from '../../lib/stemCurriculum';
import { videoMetadataService, type VideoMetadata } from '../../services/videoMetadataService';

const YOUTUBE_STATUS: Record<string, string> = {
  PENDING: 'Đang chờ tải lên',
  UPLOADING: 'Đang tải lên',
  UPLOADED: 'Đã đăng',
  FAILED: 'Tải lên thất bại',
  WITHDRAW_MANUAL_REQUIRED: 'Đã gỡ, video trên kênh vẫn công khai',
  WITHDRAWN: 'Đã gỡ',
};

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const minutes = (sec: number) => (sec < 60 ? `${sec} giây` : `${Math.round(sec / 60)} phút`);

function lesson(meta: VideoMetadata): string | null {
  const subject = meta.subject ? formatSubjectByGrade(meta.subject, meta.gradeLevel) : null;
  const gradeNum = parseGradeNumber(meta.gradeLevel);
  const grade =
    gradeNum != null
      ? `Lớp ${gradeNum}`
      : meta.gradeLevel
      ? /lớp/i.test(meta.gradeLevel)
        ? meta.gradeLevel
        : `Lớp ${meta.gradeLevel}`
      : null;
  return [subject, grade].filter(Boolean).join(' · ') || null;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-slate-400">{label}</dt>
      <dd className="min-w-0 text-slate-100">{children}</dd>
    </div>
  );
}

/** "Thông tin video": technical, lesson and publication facts of a project's current clip. */
export function VideoMetadataPanel({ projectId }: { projectId: string }) {
  const [meta, setMeta] = useState<VideoMetadata | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setMeta(null);
    setFailed(false);
    videoMetadataService.get(projectId)
      .then((data) => { if (current) setMeta(data); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [projectId]);

  return (
    <section aria-labelledby={`video-meta-${projectId}`} className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-[13px]">
      <h3 id={`video-meta-${projectId}`} className="mb-2 text-[15px] font-semibold text-slate-100">Thông tin video</h3>
      {failed && <p role="status" className="text-amber-300">Chưa tải được thông tin video.</p>}
      {!failed && !meta && <p role="status" className="text-slate-400">Đang tải thông tin video…</p>}
      {meta && (
        <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {lesson(meta) && <Row label="Môn · Khối">{lesson(meta)}</Row>}
          {meta.renderedAt == null ? (
            <Row label="Video">Chưa có video đã kết xuất.</Row>
          ) : (
            <>
              {meta.durationSec != null && <Row label="Thời lượng">{formatDuration(meta.durationSec)}</Row>}
              {meta.width != null && meta.height != null && (
                <Row label="Độ phân giải">{`${meta.width}×${meta.height}${meta.fps ? ` · ${meta.fps} fps` : ''}`}</Row>
              )}
              <Row label="Dung lượng">
                {meta.fileSizeBytes != null ? formatBytes(meta.fileSizeBytes) : <span className="text-amber-300">Chưa đọc được (máy render đang tắt?)</span>}
              </Row>
              <Row label="Kết xuất">
                {dateTime(meta.renderedAt)}
                <span className="block text-slate-400">
                  {[meta.renderAttempt != null ? `Lượt ${meta.renderAttempt}` : null,
                    meta.renderSeconds != null ? minutes(meta.renderSeconds) : null,
                    meta.renderedByName].filter(Boolean).join(' · ')}
                </span>
              </Row>
              {meta.scriptVersionNo != null && (
                <Row label="Phiên bản">{`Kịch bản v${meta.scriptVersionNo}${meta.compositionRevision != null ? ` · composition r${meta.compositionRevision}` : ''}`}</Row>
              )}
            </>
          )}
          {meta.libraryPublishedAt && <Row label="Thư viện">{`Đã xuất bản ${dateTime(meta.libraryPublishedAt)}`}</Row>}
          {meta.youtubeStatus && (
            <Row label="YouTube">
              {YOUTUBE_STATUS[meta.youtubeStatus] ?? meta.youtubeStatus}
              {meta.youtubePublishedAt && ` · ${dateTime(meta.youtubePublishedAt)}`}
              {meta.youtubeUrl && /^https:\/\//.test(meta.youtubeUrl) && (
                <>
                  {' · '}
                  <a href={meta.youtubeUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-300 underline">Mở trên YouTube</a>
                </>
              )}
            </Row>
          )}
        </dl>
      )}
    </section>
  );
}
