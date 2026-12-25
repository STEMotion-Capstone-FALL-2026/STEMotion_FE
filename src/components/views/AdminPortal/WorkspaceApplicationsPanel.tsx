import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, RefreshCw } from 'lucide-react';
import { formatDateTime } from '../../../lib/format';
import { roleName } from '../../../lib/roles';
import { Notice } from '../../ui/Notice';
import { Empty, Loading, Spinner } from '../../ui/States';
import {
  workspaceApplicationService,
  type ApplicationDetail,
  type ApplicationStatus,
  type ApplicationSummary,
  type MemberState,
} from '../../../services/workspaceApplicationService';
import { notifyError, notifySuccess } from '../../../lib/toast';
import { ApiError } from '../../../services/apiClient';

/**
 * Workspace applications sent from the public form. Approving opens the workspace, led by the
 * contact, who manages it from then on; people without an account join at their first sign-in.
 */

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt, chưa mở',
  REJECTED: 'Đã từ chối',
  WORKSPACE_CREATED: 'Đã duyệt',
};

const STATUS_LOOK: Record<ApplicationStatus, string> = { PENDING: 'badge badge-warn', APPROVED: 'badge badge-brand', REJECTED: 'badge badge-danger', WORKSPACE_CREATED: 'badge badge-success' };

const FILTERS: { id: ApplicationStatus | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ duyệt' },
  { id: 'WORKSPACE_CREATED', label: 'Đã duyệt' },
  { id: 'REJECTED', label: 'Đã từ chối' },
];

/** This account cannot join a workspace: locked, or a system administrator. */
const isBlocked = (m: MemberState) => m.whitelist === 'REVOKED' || m.account === 'INACTIVE' || m.account === 'ADMIN';

const accountState = (m: MemberState) =>
  m.whitelist === 'REVOKED' ? 'Gmail bị thu hồi'
    : m.account === 'INACTIVE' ? 'Tài khoản bị khóa'
    : m.account === 'ADMIN' ? 'Là Quản trị viên'
    : m.userId ? 'Đã có tài khoản' : 'Chưa đăng nhập lần nào';

/** The address goes before "?", so a "?", "&" or "#" in it must not start the query. */
const mailtoAddress = (email: string) => encodeURIComponent(email).replace(/%40/g, '@');

/** The email the administrator sends from their own mail client after refusing. */
const refusalMail = (d: ApplicationDetail) => {
  const subject = `Kết quả đơn đăng ký không gian làm việc STEMotion: ${d.organizationName} · ${d.teamName}`;
  const body = `Chào ${d.contactName},\n\nĐơn đăng ký không gian làm việc của ${d.organizationName} · ${d.teamName} chưa được duyệt.\n`
    + `Lý do: ${d.rejectReason ?? ''}\n\nBạn có thể gửi lại đơn sau khi bổ sung thông tin.\n\nQuản trị viên STEMotion`;
  return `mailto:${mailtoAddress(d.contactEmail)}?${new URLSearchParams({ subject, body }).toString().replace(/\+/g, '%20')}`;
};

interface Props {
  /** Called after a change, so the tab can refresh its pending count. */
  onChanged?: () => void;
  /** Called with the workspace an approval opened, so the app shell can load it. */
  onWorkspaceCreated?: (workspace: { id: string }) => void;
}

export const WorkspaceApplicationsPanel: React.FC<Props> = ({ onChanged, onWorkspaceCreated }) => {
  const [rows, setRows] = useState<ApplicationSummary[]>([]);
  const [filter, setFilter] = useState<ApplicationStatus | 'ALL'>('ALL');
  const [selected, setSelected] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await workspaceApplicationService.list());
    } catch (err) {
      notifyError(err, 'Không tải được danh sách đơn đăng ký. Hãy bấm Làm mới.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const list = filter === 'ALL' ? rows : rows.filter((r) => r.status === filter);
    return [...list].sort((a, b) =>
      Number(b.status === 'PENDING') - Number(a.status === 'PENDING') || b.createdAt.localeCompare(a.createdAt));
  }, [rows, filter]);

  const openApplication = async (id: string) => {
    setRefusing(false);
    setReason('');
    try {
      setSelected(await workspaceApplicationService.detail(id));
    } catch (err) {
      notifyError(err, 'Không mở được đơn đăng ký. Hãy thử lại.');
    }
  };

  /** Another administrator handled the application first: show it as it is now. */
  const reloadAfterConflict = async (err: unknown, id: string) => {
    if (!(err instanceof ApiError) || err.status !== 409) return;
    setRefusing(false);
    setReason('');
    try {
      setSelected(await workspaceApplicationService.detail(id));
    } catch {
      // The error toast already shown is enough.
    }
    onChanged?.();
    await load();
  };

  const changed = async (next: ApplicationDetail, message: string) => {
    setSelected(next);
    notifySuccess(message);
    onChanged?.();
    await load();
  };

  const approve = async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const approved = await workspaceApplicationService.approve(selected.id, selected.version);
      await changed(approved, `Đã duyệt đơn. ${approved.contactName} là Trưởng nhóm.`);
      if (approved.workspaceId) onWorkspaceCreated?.({ id: approved.workspaceId });
    } catch (err) {
      notifyError(err, 'Không duyệt được đơn. Hãy thử lại.');
      await reloadAfterConflict(err, selected.id);
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!selected || busy || !reason.trim()) return;
    setBusy(true);
    try {
      await changed(await workspaceApplicationService.reject(selected.id, selected.version, reason.trim()), `Đã từ chối đơn của "${selected.organizationName}".`);
      setRefusing(false);
    } catch (err) {
      notifyError(err, 'Không từ chối được đơn. Hãy thử lại.');
      await reloadAfterConflict(err, selected.id);
    } finally {
      setBusy(false);
    }
  };

  const blocked = selected ? selected.members.filter(isBlocked) : [];
  const newcomers = selected ? selected.members.filter((m) => !m.userId).length : 0;
  const awaitsApproval = selected?.status === 'PENDING' || selected?.status === 'APPROVED';

  return (
    <section aria-labelledby="applications-title" className="card space-y-4 text-sm text-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="applications-title" className="heading-section">Đơn đăng ký không gian làm việc</h2>
          <p className="text-slate-600">Duyệt đơn là mở không gian làm việc ngay. Người đại diện làm Trưởng nhóm và tự quản lý thành viên.</p>
        </div>
        <button type="button" disabled={loading} onClick={() => void load()} className="btn btn-ghost btn-sm">{loading ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới</button>
      </div>

      <div className="tabs" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className="tab">{f.label}</button>)}
      </div>

      {shown.length === 0 ? (loading ? <Loading what="đơn đăng ký" /> : <Empty title={filter === 'ALL' ? 'Chưa có đơn nào.' : 'Không có đơn nào ở trạng thái này.'} />) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <ul className="space-y-2">
            {shown.map((r) => (
              <li key={r.id}>
                <button type="button" aria-current={selected?.id === r.id || undefined} onClick={() => void openApplication(r.id)} className="card-link">
                  <span className="block font-semibold text-slate-900">{r.organizationName} · {r.teamName}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600">
                    <span className={STATUS_LOOK[r.status]}>{APPLICATION_STATUS_LABELS[r.status]}</span>
                    <span>{r.contactName} · {r.people} người</span>
                    <span>{formatDateTime(r.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <article className="panel space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="heading-section">{selected.organizationName} · {selected.teamName}</h3>
                <span className={STATUS_LOOK[selected.status]}>{APPLICATION_STATUS_LABELS[selected.status]}</span>
              </div>
              <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[8rem_1fr]">
                <dt className="text-slate-600">Người đại diện</dt><dd>{selected.contactName}</dd>
                <dt className="text-slate-600">Gmail</dt><dd className="break-all">{selected.contactEmail}</dd>
                <dt className="text-slate-600">Điện thoại</dt><dd>{selected.contactPhone}</dd>
                <dt className="text-slate-600">Mục đích</dt><dd className="whitespace-pre-line">{selected.purpose}</dd>
                <dt className="text-slate-600">Gửi lúc</dt><dd>{formatDateTime(selected.createdAt)}</dd>
                {selected.reviewedAt && (<><dt className="text-slate-600">Xử lý lúc</dt><dd>{formatDateTime(selected.reviewedAt)}</dd></>)}
              </dl>

              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="data-table">
                  <thead><tr><th>Họ tên</th><th>Gmail</th><th>Vai trò</th><th>Tài khoản</th></tr></thead>
                  <tbody>
                    {selected.members.map((m) => (
                      <tr key={m.email}>
                        <td className="min-w-32">{m.fullName}{m.contact && <span className="block text-[13px] text-slate-600">Trưởng nhóm</span>}</td>
                        <td className="whitespace-nowrap">{m.email}</td>
                        <td>{roleName(m.role)}</td>
                        <td className={isBlocked(m) ? 'font-medium text-rose-700' : 'text-slate-600'}>{accountState(m)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {awaitsApproval && !refusing && (
                <div className="space-y-3">
                  {blocked.length > 0 ? (
                    <Notice tone="warn" title="Chưa duyệt được:">{blocked.map((m) => m.fullName).join(', ')} không vào không gian làm việc được. Khôi phục Gmail hoặc mở khóa tài khoản trước, hoặc từ chối đơn và nêu lý do.</Notice>
                  ) : newcomers > 0 && (
                    <p className="text-slate-700">Khi duyệt, {newcomers} người chưa có tài khoản nhận email mời và vào không gian làm việc ngay khi đăng nhập lần đầu.</p>
                  )}
                  <div className="flex flex-wrap justify-end gap-2">
                    {selected.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => setRefusing(true)} className="btn btn-danger">Từ chối</button>}
                    <button type="button" disabled={busy || blocked.length > 0} onClick={() => void approve()} className="btn btn-primary">Duyệt đơn</button>
                  </div>
                </div>
              )}

              {selected.status === 'PENDING' && refusing && (
                <div className="space-y-3">
                  <label className="block"><span className="field-label field-required">Lý do từ chối</span>
                    <textarea value={reason} rows={3} maxLength={500} onChange={(e) => setReason(e.target.value)} className="field" />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => { setRefusing(false); setReason(''); }} className="btn btn-secondary">Hủy</button>
                    <button type="button" disabled={busy || !reason.trim()} title={reason.trim() ? undefined : 'Hãy ghi lý do trước'} onClick={() => void reject()} className="btn btn-danger-solid">Từ chối đơn</button>
                  </div>
                </div>
              )}

              {selected.status === 'REJECTED' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p><span className="text-slate-600">Lý do từ chối: </span>{selected.rejectReason}</p>
                  <a href={refusalMail(selected)} className="btn btn-secondary"><Mail aria-hidden="true" className="h-4 w-4" /> Gửi email báo kết quả</a>
                </div>
              )}

              {selected.status === 'WORKSPACE_CREATED' && <Notice tone="success">Không gian làm việc đã mở. {selected.contactName} là Trưởng nhóm và quản lý thành viên từ đây.</Notice>}
            </article>
          ) : <Empty className="panel py-10" title="Chọn một đơn để xem chi tiết." />}
        </div>
      )}
    </section>
  );
};
