import { useCallback, useEffect, useRef, useState } from 'react';
import { youtubeService, type YouTubeConnection } from '../../services/youtubeService';
import { isYoutubeUnavailable, youtubeErrorMessage } from './youtubeErrors';
import { notifyError, type AppToastType } from '../../lib/toast';
import { formatDateTime } from '../../lib/format';
import { confirmAction } from '../ui/confirm';
import { Notice } from '../ui/Notice';
import { Loading } from '../ui/States';

interface Props {
  workspaceId: string;
  /** Producer of this workspace or system Admin: the API refuses connect/disconnect to anyone else. */
  canManage: boolean;
  onNotify?: (message: string, type?: AppToastType) => void;
  /** True right after Google sent the browser back: say whether the channel is now connected. */
  announceReturn?: boolean;
  /** Lets the caller send the browser to Google; replaced in tests. */
  navigate?: (url: string) => void;
}

export function YouTubeChannelPanel({ workspaceId, canManage, onNotify, announceReturn = false, navigate = url => window.location.assign(url) }: Props) {
  const [connection, setConnection] = useState<YouTubeConnection | null>(null);
  const [loadFailed, setLoadFailed] = useState<'off' | 'error' | null>(null);
  const [busy, setBusy] = useState(false);
  const announced = useRef(false);
  // The parent's toast function changes every render; reading it from a ref keeps the load effect stable.
  const notify = useRef(onNotify);
  notify.current = onNotify;

  const load = useCallback(async () => {
    setLoadFailed(null);
    try {
      const value = await youtubeService.getConnection(workspaceId);
      setConnection(value);
      return value;
    } catch (err) {
      setLoadFailed(isYoutubeUnavailable(err) ? 'off' : 'error');
      return null;
    }
  }, [workspaceId]);

  useEffect(() => {
    let current = true;
    setConnection(null);
    void load().then(value => {
      if (!current || !announceReturn || announced.current || !value) return;
      announced.current = true;
      if (value.connected) notify.current?.(`Đã kết nối kênh YouTube "${value.channelTitle || 'chưa đặt tên'}".`, 'success');
      else notify.current?.('Không kết nối được kênh YouTube. Hãy thử lại.', 'error');
    });
    return () => { current = false; };
  }, [load, announceReturn]);

  const connect = async () => {
    setBusy(true);
    try {
      navigate(await youtubeService.startConnect(workspaceId));
    } catch (err) {
      notifyError(youtubeErrorMessage(err) ?? 'Không kết nối được kênh YouTube. Hãy thử lại.');
      setBusy(false);
    }
  };

  const disconnect = async () => {
    const yes = await confirmAction({
      title: 'Ngắt kết nối kênh YouTube?',
      message: 'Không gian làm việc này không đăng video lên kênh được nữa cho tới khi kết nối lại.',
      confirmLabel: 'Ngắt kết nối', danger: true,
    });
    if (!yes) return;
    setBusy(true);
    try {
      await youtubeService.disconnect(workspaceId);
      notify.current?.('Đã ngắt kết nối kênh YouTube.', 'success');
      await load();
    } catch (err) {
      notifyError(youtubeErrorMessage(err) ?? 'Không ngắt kết nối được kênh YouTube. Hãy thử lại.');
    } finally { setBusy(false); }
  };

  const connectButton = (label: string) => (
    <button type="button" onClick={connect} disabled={busy} className="btn btn-primary btn-sm">{busy ? 'Đang chuyển sang Google…' : label}</button>
  );
  return (
    <section aria-label="Kênh YouTube" className="space-y-3 text-sm">
      {!connection && !loadFailed && <Loading what="trạng thái kênh" className="py-3" />}
      {loadFailed === 'off' && <Notice tone="info">YouTube đang tắt trên máy chủ nên chưa kết nối được kênh. Video vẫn xuất bản vào thư viện được.</Notice>}
      {loadFailed === 'error' && <Notice tone="error" action={<button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">Thử lại</button>}>Không đọc được trạng thái kênh YouTube.</Notice>}
      {connection && (connection.connected ? (
        <Notice tone="success" title={`Đã kết nối: ${connection.channelTitle || 'Kênh chưa đặt tên'}`}
          action={canManage && <button type="button" onClick={disconnect} disabled={busy} className="btn btn-danger btn-sm">Ngắt kết nối</button>}>
          {connection.connectedAt && <p>Kết nối lúc {formatDateTime(connection.connectedAt)}</p>}
        </Notice>
      ) : (
        <Notice tone="info" action={canManage && connectButton('Kết nối kênh YouTube')}><p>Chưa kết nối kênh YouTube.</p></Notice>
      ))}
      {connection?.connected && connection.canHideVideos === false && (
        <Notice tone="warn" action={canManage && connectButton('Kết nối lại kênh')}>
          Kênh được kết nối khi ứng dụng chưa xin quyền đổi chế độ hiển thị video: khi gỡ xuất bản, video trên kênh
          không tự chuyển sang riêng tư được. Kết nối lại kênh một lần để cấp quyền này.
        </Notice>
      )}
      {connection && !canManage && <p className="text-slate-600">Chỉ Producer của không gian làm việc hoặc Quản trị viên kết nối hay ngắt kết nối được kênh.</p>}
    </section>
  );
}
