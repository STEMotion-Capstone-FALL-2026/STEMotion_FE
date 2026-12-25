import { useEffect, useState } from 'react';
import { publicationService, type PublicationResponse, type VideoFileResult, type WithdrawResponse } from '../../services/publicationService';
import { RETRY_WITHDRAWAL, describeVideoFiles, needsReconnect } from './withdrawalText';
import { notifyError } from '../../lib/toast';
import { formatDateTime } from '../../lib/format';
import { Dialog } from '../ui/Dialog';
import { Missing } from '../ui/Missing';
import { Notice } from '../ui/Notice';
import { Spinner } from '../ui/States';

interface Props {
  projectId: string;
  videoStatus?: string;
  /** Reviewer of the project, workspace Leader or Admin (BR-NEW-E); the backend checks again. */
  canWithdraw: boolean;
  onWithdrawn: (result: WithdrawResponse) => void;
}

const safeUrl = (url?: string | null) => (url && /^https:\/\//.test(url) ? url : null);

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
  const [youtube, setYoutube] = useState<PublicationResponse | null>(null);
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null);
  // Known after a withdrawal or a retry in this session; the server keeps no record of the files.
  const [files, setFiles] = useState<Files | null>(null);
  const [reload, setReload] = useState(0);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    setFiles(null);
  }, [projectId]);

  useEffect(() => {
    setOpen(false);
    setReason('');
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
    try {
      const effects = await publicationService.applyWithdrawalEffects(projectId);
      setFiles({ settled: effects.videoFilesSettled, files: effects.videoFiles });
      setReload((n) => n + 1);
    } catch (e) {
      notifyError(e, 'Không gỡ lại được. Hãy thử lại sau.');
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
      <Notice bar tone="warn" title="Đã gỡ xuất bản." action={canRetry && (
        <button type="button" onClick={retry} disabled={retrying} title="Ẩn video trên YouTube và chặn tệp video trên máy kết xuất" className="btn btn-secondary btn-sm">{retrying && <Spinner />} {retrying ? 'Đang gỡ lại…' : RETRY_WITHDRAWAL}</button>
      )}>
        Video không còn trong thư viện và không kết xuất, duyệt hay xuất bản lại được. Muốn sửa, hãy lưu trữ dự án này và tạo dự án mới.
        {withdrawal && <span className="block">Lý do gỡ: “{withdrawal.reason}”{[withdrawal.byName, formatDateTime(withdrawal.at)].filter(Boolean).map((part) => ` · ${part}`).join('')}</span>}
        {youtube && (
          <span role="alert" className="block">
            {inFlight
              ? 'Video đang được tải lên YouTube. Tải xong, hệ thống tự chuyển sang riêng tư nếu kênh đã cấp quyền; nếu chưa, bạn cần gỡ trên kênh.'
              : reconnect
                ? 'Video trên YouTube vẫn công khai vì kênh chưa cấp quyền đổi chế độ hiển thị. Producer hoặc Quản trị viên kết nối lại kênh rồi bấm nút gỡ lại, hoặc gỡ trên kênh.'
                : 'Video trên YouTube vẫn công khai. Hãy bấm nút gỡ lại hoặc gỡ trên kênh.'}{' '}
            {url && <a href={url} target="_blank" rel="noopener noreferrer" className="btn-link">Mở video trên YouTube</a>}
          </span>
        )}
        {files && <span role={files.settled ? undefined : 'alert'} className="block">{describeVideoFiles(files.settled, files.files)}</span>}
      </Notice>
    );
  }

  if (videoStatus !== 'PUBLISHED' || !canWithdraw) return null;

  const submit = async () => {
    const trimmed = reason.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const result = await publicationService.withdraw(projectId, trimmed);
      setOpen(false);
      setReason('');
      setFiles(result.videoFilesSettled == null ? null
        : { settled: result.videoFilesSettled, files: result.videoFiles ?? [] });
      onWithdrawn(result);
    } catch (e) {
      notifyError(e, 'Không gỡ được xuất bản. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Notice bar tone="info" action={<button type="button" onClick={() => setOpen(true)} className="btn btn-danger btn-sm">Gỡ xuất bản</button>}>Video đã xuất bản. Nếu phát hiện sai sót, bạn có thể gỡ xuất bản.</Notice>
      {open && (
        <Dialog title="Gỡ xuất bản?" label="Gỡ xuất bản" description="Thao tác này không hoàn tác được." onClose={() => setOpen(false)} busy={busy}
          footer={<>
            <Missing items={[!reason.trim() && 'lý do']} />
            <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">Hủy</button>
            <button type="button" onClick={submit} disabled={!reason.trim()} className="btn btn-danger-solid">{busy && <Spinner />} {busy ? 'Đang gỡ…' : 'Xác nhận gỡ xuất bản'}</button>
          </>}>
          <ul className="list-disc space-y-1 pl-5">
            <li>Video rời thư viện ngay, không kết xuất, duyệt hay xuất bản lại được.</li>
            <li>Video đã đăng YouTube tự chuyển sang <b>riêng tư</b>, không bị xóa. Nếu kênh chưa cấp quyền, hệ thống sẽ nhắc bạn kết nối lại kênh.</li>
            <li>Mã nhúng LMS đã dán ở nơi khác <b>ngừng phát</b>. Nên gỡ cả khung nhúng khỏi LMS.</li>
          </ul>
          <label className="block">
            <span className="field-label field-required">Lý do gỡ xuất bản</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} rows={3} placeholder="Ví dụ: sai công thức ở cảnh 3" className="field" />
          </label>
        </Dialog>
      )}
    </>
  );
}
