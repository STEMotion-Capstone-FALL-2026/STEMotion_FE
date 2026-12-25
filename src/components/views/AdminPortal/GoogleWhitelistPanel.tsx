import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { confirmAction } from '../../ui/confirm';
import { Pagination } from '../../ui/Pagination';
import { Empty, Loading, Spinner } from '../../ui/States';
import { apiClient } from '../../../services/apiClient';
import { notifyError, notifySuccess } from '../../../lib/toast';

type Notification = { status: string; canResend: boolean; nextAttemptAt?: string | null };
type Row = { id: string; email: string; status: 'ACTIVE' | 'REVOKED'; version: number; boundUserId?: string | null; notification?: Notification };

const MAIL_LABELS: Record<string, string> = {
  DISABLED: 'Chưa bật email thông báo',
  NONE: 'Chưa gửi thông báo',
  PENDING: 'Email đang chờ gửi',
  SENDING: 'Đang gửi email',
  ACCEPTED: 'Đã gửi',
  PREVIEW: 'Chỉ tạo bản xem trước, chưa gửi thật',
  RETRY: 'Email đang chờ thử lại',
  FAILED: 'Gửi email thất bại',
  CANCELLED: 'Đã hủy gửi',
  UNKNOWN: 'Chưa rõ đã gửi được chưa',
};

export const GoogleWhitelistPanel: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [email, setEmail] = useState('');
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const polls = useRef(0);
  const load = useCallback(async () => {
    const r = await apiClient.get<Row[]>(
      `/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`
    );
    setRows(r);
  }, [page, search]);

  useEffect(() => {
    let active = true;
    polls.current = 0;
    setBusy(true);
    apiClient
      .get<Row[]>(`/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`)
      .then((r) => active && setRows(r))
      .catch((e) => active && notifyError(e))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [page, search]);

  useEffect(() => {
    if (polls.current >= 30 || !rows.some((r) => ['PENDING', 'SENDING', 'RETRY'].includes(r.notification?.status || ''))) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      polls.current++;
      apiClient
        .get<Row[]>(`/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`)
        .then((r) => {
          if (active) setRows(r);
        })
        .catch(() => {});
    }, 5000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [rows, page, search]);

  const change = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      polls.current = 0;
      await load();
      notifySuccess(done, { id: 'admin-whitelist-notice' });
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    void change(async () => {
      await apiClient.post<Row>('/admin/google-whitelist', { email: address });
      setEmail('');
    }, `Đã thêm "${address}".`);
  };

  const resend = async (r: Row) => {
    if (r.notification?.status === 'UNKNOWN' && !(await confirmAction({
      title: 'Gửi lại email thông báo?', message: `Email trước tới ${r.email} có thể đã được gửi.`, confirmLabel: 'Gửi lại',
    }))) return;
    void change(() => apiClient.post(`/admin/google-whitelist/${r.id}/notifications/resend`, { version: r.version }), `Đã xếp hàng gửi lại email cho "${r.email}".`);
  };

  const toggle = async (r: Row) => {
    const revoke = r.status === 'ACTIVE';
    if (revoke && !(await confirmAction({
      title: `Thu hồi "${r.email}"?`, message: 'Người này không đăng nhập được bằng Google nữa. Bạn khôi phục lại được sau.', confirmLabel: 'Thu hồi', danger: true,
    }))) return;
    void change(() => apiClient.patch(`/admin/google-whitelist/${r.id}`, { status: revoke ? 'REVOKED' : 'ACTIVE', version: r.version }),
      `${revoke ? 'Đã thu hồi' : 'Đã khôi phục'} quyền đăng nhập Google của "${r.email}".`);
  };

  return (
    <section aria-labelledby="gmail-title" className="card space-y-4 text-sm text-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="gmail-title" className="heading-section">Gmail được phép</h2>
          <p className="text-slate-600">Chỉ Gmail trong danh sách mới đăng nhập được bằng Google. Trưởng nhóm tự thêm thành viên vào không gian làm việc của mình.</p>
        </div>
        <button type="button" disabled={busy} className="btn btn-ghost btn-sm" onClick={() => { polls.current = 0; void load().catch((e) => notifyError(e)); }}>
          {busy ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(0); setSearch(query); }}>
          <input type="search" aria-label="Tìm Gmail" placeholder="Tìm theo địa chỉ Gmail" className="field min-w-0 flex-1" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button disabled={busy} className="btn btn-secondary"><Search aria-hidden="true" className="h-4 w-4" /> Tìm</button>
        </form>
        <form className="flex gap-2" onSubmit={add}>
          <input aria-label="Gmail được phép" required type="email" pattern="[^@]+@gmail\.com" disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@gmail.com" className="field min-w-0 flex-1" />
          <button disabled={busy} className="btn btn-primary"><Plus aria-hidden="true" className="h-4 w-4" /> Thêm Gmail</button>
        </form>
      </div>

      {rows.length === 0 ? (busy ? <Loading what="danh sách Gmail" /> : <Empty title={search ? 'Không có Gmail nào khớp.' : 'Chưa có Gmail nào.'} />) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead><tr><th>Gmail</th><th>Trạng thái</th><th>Email thông báo</th><th className="text-right">Thao tác</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="break-all font-semibold text-slate-900">{r.email}</td>
                  <td>{r.status === 'REVOKED' ? <span className="badge badge-danger">Đã thu hồi</span> : r.boundUserId ? <span className="badge badge-success">Đã liên kết</span> : <span className="badge badge-neutral">Chưa đăng nhập</span>}</td>
                  <td className="text-slate-600">{MAIL_LABELS[r.notification?.status || 'DISABLED'] || 'Chưa có trạng thái email'}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {r.status === 'ACTIVE' && r.notification?.canResend && <button type="button" disabled={busy} className="btn btn-secondary btn-sm" onClick={() => void resend(r)}>Gửi thông báo</button>}
                      <button type="button" disabled={busy} className={`btn btn-sm ${r.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`} onClick={() => void toggle(r)}>{r.status === 'ACTIVE' ? 'Thu hồi' : 'Khôi phục'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(page > 0 || rows.length >= 20) && <Pagination page={page} pages={rows.length >= 20 ? page + 2 : page + 1} onPage={setPage} disabled={busy} />}
    </section>
  );
};
