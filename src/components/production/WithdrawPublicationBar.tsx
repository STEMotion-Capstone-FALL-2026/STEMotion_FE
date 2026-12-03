import React, { useEffect, useState } from 'react';
import { publicationService, type PublicationResponse, type WithdrawResponse } from '../../services/publicationService';
import { ApiError } from '../../services/apiClient';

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

/**
 * BR-NEW-E: the "withdraw publication" control of an open project. On a PUBLISHED clip it offers
 * the withdrawal (reason required, with what it does and does not reach); on a WITHDRAWN clip it
 * says so, and points at a YouTube video that still has to be removed by hand.
 */
export function WithdrawPublicationBar({ projectId, videoStatus, canWithdraw, onWithdrawn }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [youtube, setYoutube] = useState<PublicationResponse | null>(null);
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null);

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
  }, [projectId, videoStatus]);

  if (videoStatus === 'WITHDRAWN') {
    const url = safeUrl(youtube?.youtubeUrl);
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
            Video trên YouTube vẫn còn (hoặc đang được tải lên): cần gỡ thủ công trên kênh.{' '}
            {url && <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Mở video trên YouTube</a>}
          </p>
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
            <li>Video đã đăng YouTube <strong>không</strong> tự gỡ: bạn sẽ nhận đường dẫn để gỡ thủ công trên kênh.</li>
            <li>Mã nhúng LMS đã dán ở nơi khác <strong>vẫn phát</strong> được; hãy gỡ chúng khỏi LMS.</li>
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
