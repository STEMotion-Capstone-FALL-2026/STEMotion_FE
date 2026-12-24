import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Mail, RefreshCw, XCircle } from 'lucide-react';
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
  APPROVED: 'Đã duyệt, chưa mở tổ',
  REJECTED: 'Đã từ chối',
  WORKSPACE_CREATED: 'Đã duyệt',
};

const STATUS_TONE: Record<ApplicationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  APPROVED: 'bg-brand-50 text-brand-800',
  REJECTED: 'bg-rose-50 text-rose-800',
  WORKSPACE_CREATED: 'bg-emerald-50 text-emerald-800',
};

const ROLE_LABELS: Record<string, string> = { WRITER: 'Biên kịch', REVIEWER: 'Duyệt', PRODUCER: 'Sản xuất' };

const FILTERS: { id: ApplicationStatus | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ duyệt' },
  { id: 'WORKSPACE_CREATED', label: 'Đã duyệt' },
  { id: 'REJECTED', label: 'Đã từ chối' },
];

const formatTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('vi-VN') : '');

/** This account cannot join a workspace: locked, or a system administrator. */
const isBlocked = (m: MemberState) => m.whitelist === 'REVOKED' || m.account === 'INACTIVE' || m.account === 'ADMIN';

const accountState = (m: MemberState) =>
  m.whitelist === 'REVOKED' ? 'Gmail bị thu hồi'
    : m.account === 'INACTIVE' ? 'Tài khoản bị khóa'
    : m.account === 'ADMIN' ? 'Là quản trị hệ thống'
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
      notifyError(err, 'Không tải được danh sách đơn đăng ký.');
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
      notifyError(err, 'Không mở được đơn đăng ký.');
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
      await changed(approved, `Đã duyệt. Từ đây ${approved.contactName} quản lý tổ.`);
      if (approved.workspaceId) onWorkspaceCreated?.({ id: approved.workspaceId });
    } catch (err) {
      notifyError(err, 'Không duyệt được đơn.');
      await reloadAfterConflict(err, selected.id);
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!selected || busy || !reason.trim()) return;
    setBusy(true);
    try {
      await changed(await workspaceApplicationService.reject(selected.id, selected.version, reason.trim()), 'Đã từ chối đơn.');
      setRefusing(false);
    } catch (err) {
      notifyError(err, 'Không từ chối được đơn.');
      await reloadAfterConflict(err, selected.id);
    } finally {
      setBusy(false);
    }
  };

  const blocked = selected ? selected.members.filter(isBlocked) : [];
  const newcomers = selected ? selected.members.filter((m) => !m.userId).length : 0;
  const awaitsApproval = selected?.status === 'PENDING' || selected?.status === 'APPROVED';

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-[13px]">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <ClipboardList className="w-[18px] h-[18px]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-extrabold text-[15px] text-slate-900">Đơn đăng ký không gian làm việc</h2>
            <p className="text-[13px] text-slate-500 mt-0.5 max-w-2xl leading-relaxed">
              Tổ chức gửi đơn từ trang đăng nhập. Duyệt đơn là mở tổ ngay; người đại diện làm trưởng nhóm và tự quản lý thành viên.
            </p>
          </div>
        </div>
        <button type="button" disabled={loading} onClick={() => void load()}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-[13px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Làm mới danh sách</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg font-semibold ${filter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ul className="space-y-2">
          {shown.length === 0 && !loading && <li className="text-slate-500">Chưa có đơn nào.</li>}
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => void openApplication(r.id)}
                className={`w-full rounded-xl px-4 py-3 text-left transition-colors ${selected?.id === r.id ? 'bg-brand-50' : 'bg-slate-50 hover:bg-slate-100'}`}>
                <span className="block font-semibold text-[14px] text-slate-900">{r.organizationName} · {r.teamName}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-slate-600">
                  <span className={`rounded-md px-2 py-0.5 font-medium ${STATUS_TONE[r.status]}`}>{APPLICATION_STATUS_LABELS[r.status]}</span>
                  <span>{r.contactName} · {r.people} người</span>
                  <span>{formatTime(r.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {selected && (
          <article className="rounded-xl bg-slate-50 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-[17px] font-bold text-slate-900">{selected.organizationName} · {selected.teamName}</h3>
              <span className={`rounded-md px-2 py-0.5 font-medium ${STATUS_TONE[selected.status]}`}>{APPLICATION_STATUS_LABELS[selected.status]}</span>
            </div>
            <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[140px_1fr] text-[14px]">
              <dt className="text-slate-500">Người đại diện</dt><dd>{selected.contactName}</dd>
              <dt className="text-slate-500">Gmail</dt><dd>{selected.contactEmail}</dd>
              <dt className="text-slate-500">Điện thoại</dt><dd>{selected.contactPhone}</dd>
              <dt className="text-slate-500">Mục đích</dt><dd className="whitespace-pre-line">{selected.purpose}</dd>
              <dt className="text-slate-500">Gửi lúc</dt><dd>{formatTime(selected.createdAt)}</dd>
              {selected.reviewedAt && (<><dt className="text-slate-500">Xử lý lúc</dt><dd>{formatTime(selected.reviewedAt)}</dd></>)}
            </dl>

            <table className="w-full text-left text-[14px]">
              <thead className="text-slate-500">
                <tr><th className="py-1.5 font-medium">Họ tên</th><th className="py-1.5 font-medium">Gmail</th><th className="py-1.5 font-medium">Vai</th><th className="py-1.5 font-medium">Tài khoản</th></tr>
              </thead>
              <tbody>
                {selected.members.map((m) => (
                  <tr key={m.email} className="align-top">
                    <td className="py-1.5 pr-2">{m.fullName}{m.contact && <span className="ml-1.5 text-slate-500">(trưởng nhóm)</span>}</td>
                    <td className="py-1.5 pr-2 break-all">{m.email}</td>
                    <td className="py-1.5 pr-2">{ROLE_LABELS[m.role]}</td>
                    <td className={`py-1.5 ${isBlocked(m) ? 'text-rose-700' : m.userId ? 'text-emerald-700' : 'text-slate-600'}`}>{accountState(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {awaitsApproval && !refusing && (
              <div className="space-y-3">
                {blocked.length > 0 ? (
                  <p className="text-[14px] text-rose-800">
                    Chưa duyệt được vì {blocked.map((m) => m.fullName).join(', ')} không vào tổ được. Khôi phục Gmail hoặc mở khóa tài khoản trước, hoặc từ chối đơn và nêu lý do.
                  </p>
                ) : newcomers > 0 && (
                  <p className="text-[14px] text-slate-700">
                    Khi duyệt, {newcomers} người chưa có tài khoản nhận email mời và vào tổ ngay khi đăng nhập lần đầu.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy || blocked.length > 0} onClick={() => void approve()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />Duyệt và mở tổ
                  </button>
                  {selected.status === 'PENDING' && (
                    <button type="button" disabled={busy} onClick={() => setRefusing(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-white px-4 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">
                      <XCircle className="w-4 h-4" aria-hidden="true" />Từ chối
                    </button>
                  )}
                </div>
              </div>
            )}

            {selected.status === 'PENDING' && refusing && (
              <div className="space-y-2">
                <label className="block">
                  <span className="font-semibold text-slate-700">Lý do từ chối</span>
                  <textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)}
                    className="mt-1 w-full h-24 rounded-lg border border-slate-300 bg-white p-3 text-[14px] focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                </label>
                <div className="flex gap-2">
                  <button type="button" disabled={busy || !reason.trim()} onClick={() => void reject()}
                    className="inline-flex h-10 items-center rounded-lg bg-rose-600 px-4 font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
                    Xác nhận từ chối
                  </button>
                  <button type="button" onClick={() => { setRefusing(false); setReason(''); }}
                    className="inline-flex h-10 items-center rounded-lg px-4 font-semibold text-slate-700 hover:bg-slate-200">
                    Hủy
                  </button>
                </div>
              </div>
            )}

            {selected.status === 'REJECTED' && (
              <div className="space-y-2">
                <p className="text-[14px]"><span className="text-slate-500">Lý do từ chối: </span>{selected.rejectReason}</p>
                <a href={refusalMail(selected)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-white px-4 font-semibold text-brand-700 hover:bg-brand-50">
                  <Mail className="w-4 h-4" aria-hidden="true" />Gửi email báo kết quả
                </a>
              </div>
            )}

            {selected.status === 'WORKSPACE_CREATED' && (
              <p className="text-[14px] text-emerald-800">
                Tổ đã mở. {selected.contactName} là trưởng nhóm và quản lý thành viên từ đây.
              </p>
            )}
          </article>
        )}
      </div>
    </section>
  );
};
