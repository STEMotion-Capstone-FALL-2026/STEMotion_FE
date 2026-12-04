import React, { useEffect, useState } from 'react';
import { publicationService, type PublicationResponse, type VideoFileResult, type WithdrawResponse } from '../../services/publicationService';
import { ApiError } from '../../services/apiClient';
import { describeVideoFiles, needsReconnect } from './withdrawalText';

interface Props {
  projectId: string;
  videoStatus?: string;
  /** Reviewer of the project, workspace Leader or Admin (BR-NEW-E); the backend checks again. */
  canWithdraw: boolean;
  onWithdrawn: (result: WithdrawResponse) => void;
}

const safeUrl = (url?: string | null) => (url && /^https:\/\//.test(url) ? url : null);

const formatTime = (iso?: string | null) => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

type Withdrawal = { at?: string | null; byName?: string | null; reason: string };
type Files = { settled: boolean; files: VideoFileResult[] };

/**
 * BR-NEW-E: the "withdraw publication" control of an open project. On a PUBLISHED clip it offers
 * the withdrawal (reason required, with what it reaches); on a WITHDRAWN clip it says so, reports
 * the YouTube video (private now, or still public and why) and the video files on the render
 * worker, and lets the people who may withdraw apply those effects again.
 */
export function WithdrawPublicationBar({ projectId, videoStatus, canWithdraw, onWithdrawn }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [youtube, setYoutube] = useState<PublicationResponse | null>(null);
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null);
  // Known after a withdrawal or a retry in this session; the server keeps no record of the files.
  const [files, setFiles] = useState<Files | null>(null);
  const [reload, setReload] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    setFiles(null);
    setRetryError(null);
  }, [projectId]);

  useEffect(() => {
    setOpen(false);
    setReason('');
    setError(null);
    setYoutube(null);
    setWithdrawal(null);
    if (videoStatus !== 'WITHDRAWN' || !projectId) return;
    let current = true;
    publicationService.listPublications(projectId)
      .then((rows) => {
        if (!current) return;
        setYoutube(rows.find((row) => row.uploadStatus === 'WITHDRAW_MANUAL_REQUIRED'
          || row.uploadStatus === 'PENDING' || row.uploadStatus === 'UPLOADING') ?? null);
        const withdrawn = rows.find((row) => row.withdrawReason);
        setWithdrawal(withdrawn?.withdrawReason
          ? { at: withdrawn.withdrawnAt, byName: withdrawn.withdrawnByName, reason: withdrawn.withdrawReason }
          : null);
      })
      .catch(() => undefined);
    return () => { current = false; };
  }, [projectId, videoStatus, reload]);

  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    setRetryError(null);
    try {
      const effects = await publicationService.applyWithdrawalEffects(projectId);
      setFiles({ settled: effects.videoFilesSettled, files: effects.videoFiles });
      setReload((n) => n + 1);
    } catch (e) {
      setRetryError(e instanceof ApiError || e instanceof Error ? e.message : 'Không áp lại được.');
    } finally {
      setRetrying(false);
    }
  };

  if (videoStatus === 'WITHDRAWN') {
    const url = safeUrl(youtube?.youtubeUrl);
    const inFlight = youtube?.uploadStatus === 'PENDING' || youtube?.uploadStatus === 'UPLOADING';
    const reconnect = !inFlight && needsReconnect(youtube?.uploadError);
    const canRetry = canWithdraw && (!!youtube || !files || !files.settled);
    return (
      <div role="status" className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 space-y-1">
        <p>
          <span className="font-bold">Đã gỡ xuất bản.</span> Clip không còn trong thư viện và không được render,
          duyệt hay xuất bản lại. Muốn sửa: lưu trữ dự án này và tạo dự án mới.
        </p>
        {withdrawal && (
          <p>
            <span className="font-semibold">Lý do gỡ:</span> {withdrawal.reason}
            {(withdrawal.byName || withdrawal.at) && (
              <span className="text-rose-700">
                {' '}({[withdrawal.byName && `bởi ${withdrawal.byName}`, formatTime(withdrawal.at) && `lúc ${formatTime(withdrawal.at)}`]
                  .filter(Boolean).join(', ')})
              </span>
            )}
          </p>
        )}
        {youtube && (
          <p role="alert">
            {inFlight
              ? 'Video đang được tải lên YouTube: tải xong sẽ tự chuyển sang riêng tư nếu kênh đã cấp quyền; nếu không, cần gỡ thủ công.'
              : reconnect
                ? 'Video trên YouTube vẫn công khai: kênh được kết nối khi chưa cấp quyền đổi chế độ hiển thị. Leader kết nối lại kênh trong cài đặt không gian làm việc rồi bấm "Thử lại", hoặc gỡ thủ công trên kênh.'
                : 'Video trên YouTube vẫn công khai: chưa chuyển được sang riêng tư. Bấm "Thử lại" hoặc gỡ thủ công trên kênh.'}{' '}
            {url && <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Mở video trên YouTube</a>}
          </p>
        )}
        {files && <p role={files.settled ? undefined : 'alert'}>{describeVideoFiles(files.settled, files.files)}</p>}
        {retryError && <p role="alert" className="text-rose-700">{retryError}</p>}
        {canRetry && (
          <button type="button" onClick={retry} disabled={retrying}
            className="px-3 py-1 rounded-lg border border-rose-300 text-rose-700 font-bold hover:bg-rose-100 disabled:opacity-50">
            {retrying ? 'Đang áp lại…' : 'Thử lại: ẩn video YouTube và chặn file video'}
          </button>
        )}
      </div>
    );
  }

  if (videoStatus !== 'PUBLISHED' || !canWithdraw) return null;

  const submit = async () => {
    const trimmed = reason.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await publicationService.withdraw(projectId, trimmed);
      setOpen(false);
      setReason('');
      setFiles(result.videoFilesSettled == null ? null
        : { settled: result.videoFilesSettled, files: result.videoFiles ?? [] });
      onWithdrawn(result);
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Không gỡ được xuất bản.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-700">
      {!open ? (
        <div className="flex items-center justify-between gap-3">
          <span>Clip đã xuất bản. Nếu phát hiện sai sót, Reviewer, Leader hoặc Admin có thể gỡ xuất bản.</span>
          <button type="button" onClick={() => setOpen(true)}
            className="shrink-0 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-bold hover:bg-rose-50">
            Gỡ xuất bản
          </button>
        </div>
      ) : (
        <div role="dialog" aria-label="Gỡ xuất bản" className="space-y-2">
          <p className="font-bold text-rose-800">Gỡ xuất bản là thao tác cuối, không hoàn tác được.</p>
          <ul className="list-disc pl-5 space-y-0.5">
            <li>Clip rời thư viện nội bộ ngay; không render, duyệt hay xuất bản lại được.</li>
            <li>Video đã đăng YouTube được tự chuyển sang <strong>riêng tư</strong> (không xoá). Nếu kênh chưa cấp quyền đổi chế độ hiển thị, bạn sẽ được nhắc kết nối lại kênh hoặc gỡ thủ công.</li>
            <li>File video trên máy render bị chặn: mã nhúng LMS đã dán ở nơi khác <strong>ngừng phát</strong>. Nên gỡ cả khung nhúng khỏi LMS.</li>
          </ul>
          <textarea aria-label="Lý do gỡ xuất bản" value={reason} onChange={(e) => setReason(e.target.value)}
            maxLength={2000} rows={2} placeholder="Lý do (bắt buộc), ví dụ: sai công thức ở cảnh 3"
            className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => { setOpen(false); setError(null); }} disabled={busy}
              className="px-3 py-1.5 rounded-lg border border-slate-300">Huỷ</button>
            <button type="button" onClick={submit} disabled={busy || !reason.trim()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold disabled:opacity-50">
              {busy ? 'Đang gỡ…' : 'Xác nhận gỡ xuất bản'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
