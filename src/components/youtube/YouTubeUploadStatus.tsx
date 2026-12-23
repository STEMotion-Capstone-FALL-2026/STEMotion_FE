import { useEffect, useState } from 'react';
import { publicationService, type PublicationResponse, type YouTubeUploadProgress, type YouTubeUploadStatus as UploadStatus } from '../../services/publicationService';
import { translateYouTubeUploadError } from '../../lib/errorMessages';
import { notifyError } from '../../lib/toast';

export const POLL_INTERVAL_MS = 2000;
const ACTIVE: UploadStatus[] = ['PENDING', 'UPLOADING'];

/** The YouTube state of a project: every publication row carries it, so the first one that has it wins. */
export function youtubeStateOf(rows: PublicationResponse[]): PublicationResponse | null {
  return rows.find(row => row.uploadStatus) ?? null;
}

const MB = 1024 * 1024;
const mb = (bytes: number) => (bytes / MB).toFixed(1);
const sizeOf = (progress: YouTubeUploadProgress) =>
  progress.bytesTotal ? `${mb(progress.bytesDone)}/${mb(progress.bytesTotal)} MB` : `${mb(progress.bytesDone)} MB`;

/** The line shown for each step of an upload the server is running. */
export function progressLabel(progress: YouTubeUploadProgress): string {
  switch (progress.phase) {
    case 'QUEUED': return 'Đang chờ đến lượt tải lên…';
    case 'FETCHING_VIDEO': return `Đang lấy video từ máy kết xuất ${sizeOf(progress)}`;
    case 'STARTING': return 'Đang mở phiên tải lên YouTube…';
    case 'SENDING': return `Đang gửi lên YouTube ${progress.percent ?? 0}% (${sizeOf(progress)})`;
    case 'PROCESSING': return 'YouTube đang xử lý video…';
  }
}

/**
 * Fetching and sending are each half of the bar, so it never moves backwards from one step to the
 * next; the bar is indeterminate while a size is unknown.
 */
function barPercent(progress: YouTubeUploadProgress): number | null {
  switch (progress.phase) {
    case 'QUEUED': return 0;
    case 'FETCHING_VIDEO': return progress.percent == null ? null : Math.round(progress.percent / 2);
    case 'STARTING': return 50;
    case 'SENDING': return 50 + Math.round((progress.percent ?? 0) / 2);
    case 'PROCESSING': return 100;
  }
}

function UploadProgressBar({ progress }: { progress: YouTubeUploadProgress }) {
  const value = barPercent(progress);
  const label = progressLabel(progress);
  return (
    <div className="space-y-1">
      <p className="text-[13px] text-slate-600">{label}</p>
      <div role="progressbar" aria-label="Tiến độ tải lên YouTube" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={value ?? undefined} aria-valuetext={label}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full bg-rose-500 transition-[width] duration-500 ${value == null || progress.phase === 'PROCESSING' ? 'animate-pulse' : ''}`}
          style={{ width: `${value ?? 100}%` }} />
      </div>
    </div>
  );
}

interface Props {
  projectId: string;
  /** The answer of the publish call, shown at once and polled from. */
  initial?: PublicationResponse | null;
  onRetry?: () => void;
  retryDisabled?: boolean;
  /** Offered when the project was never sent to YouTube (published to the library only). */
  onFirstUpload?: () => void;
}

/**
 * Polls the publications every 2 seconds while the upload is PENDING/UPLOADING, showing the byte
 * progress the server reports; stops on a final state or unmount.
 */
export function YouTubeUploadStatus({ projectId, initial = null, onRetry, retryDisabled, onFirstUpload }: Props) {
  const [state, setState] = useState<PublicationResponse | null>(initial?.uploadStatus ? initial : null);
  const [readError, setReadError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => { if (initial?.uploadStatus) setState(initial); }, [initial]);

  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      try {
        const next = youtubeStateOf(await publicationService.listPublications(projectId));
        if (!current) return;
        setReadError(false);
        setLoaded(true);
        if (next) setState(next);
        // No YouTube row means the project was never sent to YouTube: one read, no polling.
        if (next?.uploadStatus && ACTIVE.includes(next.uploadStatus)) timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch {
        if (!current) return;
        setReadError(true);
        notifyError('Chưa đọc được trạng thái tải lên YouTube. Hệ thống đang thử lại.');
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };
    const status = initial?.uploadStatus;
    if (!status || ACTIVE.includes(status)) void poll();
    return () => { current = false; if (timer) clearTimeout(timer); };
  }, [projectId, initial]);

  if (!state?.uploadStatus) {
    if (readError) return <p className="text-[13px] text-amber-700">Chưa đọc được trạng thái YouTube, đang thử lại…</p>;
    if (loaded && onFirstUpload) return (
      <div aria-label="Trạng thái YouTube" className="space-y-1 rounded-lg border border-slate-200 px-3 py-2 text-[15px]">
        <p>YouTube: clip này chưa được đăng lên YouTube.</p>
        <button type="button" onClick={onFirstUpload} disabled={retryDisabled} className="rounded-lg border border-rose-300 px-3 py-1.5 text-rose-700 disabled:opacity-50">Đăng lên YouTube</button>
      </div>
    );
    return null;
  }
  const status = state.uploadStatus;
  return (
    <div aria-label="Trạng thái YouTube" aria-live="polite" className="space-y-1 rounded-lg border border-slate-200 px-3 py-2 text-[15px]">
      {status === 'PENDING' && <p>YouTube: đang chờ tải lên…</p>}
      {status === 'UPLOADING' && <p>YouTube: đang tải lên…</p>}
      {ACTIVE.includes(status) && state.uploadProgress && <UploadProgressBar progress={state.uploadProgress} />}
      {status === 'UPLOADED' && <p className="text-emerald-700">YouTube: đã đăng.{' '}
        {state.youtubeUrl && /^https:\/\//.test(state.youtubeUrl) && <a href={state.youtubeUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Mở video trên YouTube</a>}
      </p>}
      {status === 'FAILED' && <>
        <p role="alert" className="text-rose-700">YouTube: tải lên thất bại{state.uploadError ? `: ${translateYouTubeUploadError(state.uploadError)}` : '.'}</p>
        {onRetry && <button type="button" onClick={onRetry} disabled={retryDisabled} className="rounded-lg border border-rose-300 px-3 py-1.5 text-rose-700 disabled:opacity-50">Đăng lại lên YouTube</button>}
      </>}
      {status === 'WITHDRAW_MANUAL_REQUIRED' && <p role="alert" className="text-rose-700">YouTube: clip đã bị gỡ xuất bản nhưng video trên kênh vẫn công khai (chưa chuyển được sang riêng tư); thử lại từ thanh gỡ xuất bản hoặc gỡ thủ công trên kênh.{' '}
        {state.youtubeUrl && /^https:\/\//.test(state.youtubeUrl) && <a href={state.youtubeUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Mở video trên YouTube</a>}
      </p>}
      {status === 'WITHDRAWN' && <p className="text-slate-600">YouTube: clip đã bị gỡ xuất bản; video trên kênh đã chuyển sang riêng tư (hoặc không có trên kênh).</p>}
      {readError && <p className="text-[13px] text-amber-700">Mất kết nối khi đọc trạng thái, đang thử lại…</p>}
    </div>
  );
}
