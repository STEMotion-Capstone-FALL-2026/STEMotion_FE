import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Building, ChevronDown, Clock, Lock, RefreshCw, ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';
import { initialsOf } from '../../utils/initials';
import { notifyError, notifySuccess } from '../../lib/toast';
import { useActionGuard } from '../../hooks/useActionGuard';
import { useDialog } from '../../hooks/useDialog';
import { workspaceService, type PendingMemberDto, type WorkspaceMemberDto } from '../../services/workspaceService';

export interface WorkspaceItemSummary {
  id: string;
  name: string;
  department?: string;
}

interface ManageMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName: string;
  currentUserId: string;
  isAdmin?: boolean;
  onMembersUpdated?: () => void;
  workspaces?: WorkspaceItemSummary[];
  onSelectWorkspace?: (workspaceId: string) => void;
}

type SeatRole = 'WRITER' | 'REVIEWER' | 'PRODUCER';

const ROLE_NAMES: Record<string, string> = {
  WRITER: 'Writer (Biên kịch)',
  REVIEWER: 'Reviewer (Thẩm định)',
  PRODUCER: 'Producer (Dựng video)',
};
const roleName = (role: string) => ROLE_NAMES[role.toUpperCase()] ?? role;

const summary = (w: WorkspaceItemSummary): WorkspaceItemSummary => ({ id: w.id, name: w.name, department: w.department });

/** A Leader who can act; a locked account cannot sign in, so the workspace needs another one. */
const isWorkingLeader = (m: WorkspaceMemberDto) => m.isLeader && m.status === 'ACTIVE' && !m.accountLocked;

/**
 * The people of a workspace. Its Leader adds them by Gmail, switches them off, removes them and hands
 * over the designation. An administrator only reads the list, and appoints a Leader when the
 * workspace has none who can act.
 */
export const ManageMembersModal: React.FC<ManageMembersModalProps> = ({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserId,
  isAdmin = false,
  onMembersUpdated,
  workspaces,
  onSelectWorkspace,
}) => {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(workspaceId);
  const [workspaceList, setWorkspaceList] = useState<WorkspaceItemSummary[]>(workspaces ?? []);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [pending, setPending] = useState<PendingMemberDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [login, setLogin] = useState('');
  const [newRole, setNewRole] = useState<SeatRole>('WRITER');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const actions = useActionGuard();
  const dialog = useDialog(isOpen, 'Thành viên của tổ', onClose, actionBusy);
  const loadRequest = useRef(0);

  useEffect(() => {
    if (workspaceId) setActiveWorkspaceId(workspaceId);
  }, [workspaceId]);

  // The list the app holds is shown at once, then refreshed.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    if (workspaces?.length) setWorkspaceList(workspaces.map(summary));
    void (async () => {
      const fresh = await (isAdmin ? workspaceService.getAllWorkspaces() : workspaceService.getMyWorkspaces(true)).catch(() => []);
      if (cancelled || !fresh?.length) return;
      setWorkspaceList(fresh.map(summary));
      setActiveWorkspaceId((current) => (fresh.some((w) => w.id === current) ? current : fresh[0].id));
    })();
    return () => { cancelled = true; };
  }, [isOpen, isAdmin, workspaces]);

  const loadData = useCallback(async (target: string) => {
    if (!target) return;
    const request = ++loadRequest.current;
    const current = () => request === loadRequest.current;
    setIsLoading(true);
    try {
      const list = await workspaceService.getMembers(target);
      if (!current()) return;
      setMembers(list);
      const leads = list.some((m) => m.userId === currentUserId && isWorkingLeader(m));
      const waiting = leads || isAdmin ? await workspaceService.getPendingMembers(target) : [];
      if (current()) setPending(waiting);
    } catch (err) {
      if (current()) notifyError(err, 'Không thể tải danh sách thành viên.');
    } finally {
      if (current()) setIsLoading(false);
    }
  }, [currentUserId, isAdmin]);

  useEffect(() => {
    if (isOpen && activeWorkspaceId) {
      setMembers([]);
      setPending([]);
      setConfirmRemoveId(null);
      void loadData(activeWorkspaceId);
    }
    return () => { loadRequest.current++; };
  }, [isOpen, activeWorkspaceId, loadData]);

  if (!isOpen) return null;

  const workingLeader = members.find(isWorkingLeader) ?? null;
  const canManage = workingLeader !== null && workingLeader.userId === currentUserId;
  const canAppoint = isAdmin && !isLoading && members.length > 0 && workingLeader === null;
  const displayName = workspaceList.find((w) => w.id === activeWorkspaceId)?.name ?? workspaceName;

  /** The back end refuses these changes; the button is off up front, with the reason. */
  const blockReason = (member: WorkspaceMemberDto): string | null => {
    if (member.status !== 'ACTIVE') return null;
    if (member.isLeader) return 'Hãy chuyển quyền trưởng nhóm cho người khác trước.';
    const sameRole = members.filter((m) => m.status === 'ACTIVE' && m.role === member.role).length;
    return sameRole <= 1
      ? `${member.name} là ${roleName(member.role)} duy nhất đang hoạt động. Hãy thêm một người có vai trò này trước.`
      : null;
  };

  /** Runs one change, then shows the list as the server has it, whether the change went through or not. */
  const change = async (action: () => Promise<string>, failure: string) => {
    setActionBusy(true);
    try {
      notifySuccess(await action());
    } catch (err) {
      notifyError(err, failure);
    } finally {
      await loadData(activeWorkspaceId);
      onMembersUpdated?.();
      setActionBusy(false);
    }
  };

  const handleSwitchWorkspace = (id: string) => {
    if (id === activeWorkspaceId || actionBusy) return;
    setActiveWorkspaceId(id);
    workspaceService.setActiveWorkspaceId(id);
    onSelectWorkspace?.(id);
    onMembersUpdated?.();
  };

  const handleAdd = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();
    const value = login.trim();
    if (!value || !canManage) return;
    await change(async () => {
      const added = await workspaceService.addMember(activeWorkspaceId, { login: value, role: newRole });
      setLogin('');
      return added.member
        ? `Đã thêm ${added.member.name} vào tổ.`
        : `Đã gửi email mời ${added.pending?.email}. Người này vào tổ ngay khi đăng nhập bằng Gmail đó.`;
    }, 'Không thể thêm người này vào tổ.');
  });

  const handleAppoint = actions.wrap(async (member: WorkspaceMemberDto) => {
    const question = canManage
      ? `Chuyển quyền trưởng nhóm cho ${member.name}? Bạn sẽ không quản lý thành viên của tổ này nữa.`
      : `Chỉ định ${member.name} làm trưởng nhóm của tổ này?`;
    if (!window.confirm(question)) return;
    await change(async () => {
      await workspaceService.updateMember(activeWorkspaceId, member.id, { isLeader: true });
      return `${member.name} là trưởng nhóm của tổ.`;
    }, 'Không thể đổi trưởng nhóm.');
  });

  const handleToggleStatus = actions.wrap(async (member: WorkspaceMemberDto) => {
    const status = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (status === 'INACTIVE'
      && !window.confirm(`Tạm ngưng ${member.name}? Người này vẫn thuộc tổ nhưng không thao tác được cho đến khi được bật lại.`)) return;
    await change(async () => {
      await workspaceService.updateMember(activeWorkspaceId, member.id, { status });
      return status === 'ACTIVE' ? `${member.name} hoạt động trở lại.` : `Đã tạm ngưng ${member.name}.`;
    }, 'Không thể đổi trạng thái.');
  });

  const handleRemove = actions.wrap(async (member: WorkspaceMemberDto) => {
    await change(async () => {
      await workspaceService.removeMember(activeWorkspaceId, member.id);
      return `Đã đưa ${member.name} ra khỏi tổ.`;
    }, 'Không thể đưa người này ra khỏi tổ.');
    setConfirmRemoveId(null);
  });

  const handleCancelPending = actions.wrap(async (row: PendingMemberDto) => {
    await change(async () => {
      await workspaceService.cancelPendingMember(activeWorkspaceId, row.id);
      return `Đã hủy lời mời ${row.email}.`;
    }, 'Không thể hủy lời mời.');
  });

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div ref={dialog} className="bg-white rounded-xl max-w-3xl w-full p-6 shadow-2xl space-y-5 text-[14px] animate-fade-in max-h-[90vh] flex flex-col">
        {actionBusy && <p role="status">Đang cập nhật thành viên…</p>}
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <Users className="w-5 h-5 text-brand-600" aria-hidden="true" />
              <h3 className="font-bold text-[17px] text-slate-900 shrink-0">{canManage ? 'Quản lý thành viên' : 'Thành viên của tổ'}</h3>
              {workspaceList.length > 1 ? (
                <div className="relative inline-flex items-center">
                  <Building className="w-4 h-4 text-brand-600 absolute left-2.5 pointer-events-none" aria-hidden="true" />
                  <select
                    aria-label="Tổ đang xem"
                    value={activeWorkspaceId}
                    disabled={actionBusy}
                    onChange={(e) => handleSwitchWorkspace(e.target.value)}
                    title="Chọn tổ khác thì cả ứng dụng cũng chuyển sang tổ đó"
                    className="font-semibold text-brand-800 bg-brand-50 hover:bg-brand-100 rounded-lg pl-8 pr-7 py-1 focus:ring-2 focus:ring-brand-500 focus:outline-hidden cursor-pointer appearance-none max-w-xs truncate"
                  >
                    {workspaceList.map((ws) => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
                  </select>
                  <ChevronDown className="w-4 h-4 text-brand-600 absolute right-2 pointer-events-none" aria-hidden="true" />
                </div>
              ) : (
                <span className="font-semibold text-brand-800 text-[17px] truncate">{displayName}</span>
              )}
            </div>
            <p className="text-slate-600 mt-1">
              {canManage
                ? 'Bạn là trưởng nhóm: thêm người bằng Gmail, tạm ngưng hoặc đưa ra khỏi tổ.'
                : 'Trưởng nhóm của tổ quản lý danh sách này.'}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={actionBusy} aria-label="Đóng danh sách thành viên"
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors shrink-0">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {canManage && (
          <form onSubmit={handleAdd} aria-label="Thêm thành viên" className="p-4 bg-slate-50 rounded-xl shrink-0 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 items-end">
              <label className="block">
                <span className="block font-semibold text-slate-700 mb-1">Gmail hoặc tên tài khoản</span>
                <input value={login} onChange={(e) => setLogin(e.target.value)} disabled={actionBusy} required maxLength={254}
                  autoComplete="off" placeholder="ten.nguoi@gmail.com"
                  className="w-full h-10 border border-slate-300 bg-white rounded-lg px-3 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
              </label>
              <label className="block">
                <span className="block font-semibold text-slate-700 mb-1">Vai trò</span>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value as SeatRole)} disabled={actionBusy}
                  className="h-10 border border-slate-300 bg-white rounded-lg px-2">
                  {(Object.keys(ROLE_NAMES) as SeatRole[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
                </select>
              </label>
              <button type="submit" disabled={actionBusy || !login.trim()}
                className="h-10 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold disabled:opacity-50 inline-flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" aria-hidden="true" />Thêm vào tổ
              </button>
            </div>
            <p className="text-slate-600 text-[13px]">
              Vai trò không đổi được sau khi vào tổ. Người chưa có tài khoản sẽ nhận email và vào tổ khi đăng nhập lần đầu.
            </p>
          </form>
        )}

        {canAppoint && (
          <p role="alert" className="p-3 rounded-lg bg-amber-50 text-amber-900 flex items-start gap-2 shrink-0">
            <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Tổ này không còn trưởng nhóm hoạt động nên không ai quản lý được thành viên. Hãy chỉ định một người trong tổ.</span>
          </p>
        )}

        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          <section aria-label="Danh sách thành viên">
            <h4 className="font-semibold text-slate-700 flex items-center gap-2">
              Trong tổ ({members.length})
              {isLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-400" aria-label="Đang tải" />}
            </h4>
            {members.length === 0 && !isLoading && (
              <p className="text-slate-500 py-4">{pending.length > 0 ? 'Chưa ai trong tổ đăng nhập.' : 'Tổ chưa có thành viên nào.'}</p>
            )}
            <ul className="divide-y divide-slate-100">
              {members.map((m) => (
                <li key={m.id} className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[13px] font-bold shrink-0" aria-hidden="true">
                      {initialsOf(m.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-semibold text-slate-900 sm:whitespace-nowrap">{m.name}</span>
                        {m.isLeader && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-medium text-[13px] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />Trưởng nhóm
                          </span>
                        )}
                        {m.status === 'INACTIVE' && <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[13px]">Tạm ngưng</span>}
                        {m.accountLocked && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 text-[13px]" title="Quản trị viên đã khóa tài khoản này">Tài khoản bị khóa</span>
                        )}
                      </div>
                      <div className="text-slate-500 text-[13px] truncate">{m.googleEmail || m.username || m.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center flex-wrap justify-end gap-x-1 gap-y-1.5 shrink-0 self-end sm:self-center">
                    {/* The role is fixed from the moment the member joined (BR-NEW-A): shown, never edited. */}
                    <span aria-label={`Vai trò của ${m.name}`} title="Vai trò cố định từ lúc vào tổ"
                      className="px-2.5 py-0.5 rounded-md bg-brand-50 text-brand-800 font-medium inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />{roleName(m.role)}
                    </span>
                    {(canManage || canAppoint) && !m.isLeader && m.status === 'ACTIVE' && !m.accountLocked && (
                      <button type="button" disabled={actionBusy} onClick={() => void handleAppoint(m)} aria-label={`Đặt ${m.name} làm trưởng nhóm`}
                        className="px-2 py-1 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50">
                        {canManage ? 'Chuyển quyền trưởng nhóm' : 'Chỉ định trưởng nhóm'}
                      </button>
                    )}
                    {canManage && !m.isLeader && (
                      <button type="button" disabled={actionBusy || Boolean(blockReason(m))} onClick={() => void handleToggleStatus(m)}
                        aria-label={m.status === 'ACTIVE' ? `Tạm ngưng ${m.name}` : `Bật lại ${m.name}`} title={blockReason(m) ?? undefined}
                        className="px-2 py-1 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed">
                        {m.status === 'ACTIVE' ? 'Tạm ngưng' : 'Bật lại'}
                      </button>
                    )}
                    {canManage && !m.isLeader && (confirmRemoveId === m.id ? (
                      <span className="inline-flex items-center gap-1 bg-rose-50 rounded-lg px-1.5 py-0.5">
                        <button type="button" disabled={actionBusy} onClick={() => void handleRemove(m)}
                          className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold disabled:opacity-50">
                          Đưa ra khỏi tổ
                        </button>
                        <button type="button" disabled={actionBusy} onClick={() => setConfirmRemoveId(null)}
                          className="px-1.5 py-0.5 rounded text-slate-600 hover:bg-white text-[13px]">
                          Hủy
                        </button>
                      </span>
                    ) : (
                      <button type="button" disabled={actionBusy || Boolean(blockReason(m))} onClick={() => setConfirmRemoveId(m.id)}
                        aria-label={`Xóa thành viên ${m.name}`} title={blockReason(m) ?? `Đưa ${m.name} ra khỏi tổ`}
                        className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {pending.length > 0 && (
            <section aria-label="Chờ đăng nhập lần đầu">
              <h4 className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />Chờ đăng nhập lần đầu ({pending.length})
              </h4>
              <ul className="divide-y divide-slate-100">
                {pending.map((row) => (
                  <li key={row.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-slate-900 break-all">{row.fullName ? `${row.fullName} · ${row.email}` : row.email}</span>
                      <p className={`text-[13px] ${row.revoked ? 'text-rose-700' : 'text-slate-500'}`}>
                        {row.revoked
                          ? 'Quản trị viên đã thu hồi quyền đăng nhập của Gmail này.'
                          : `${roleName(row.role)}${row.isLeader ? ', sẽ là trưởng nhóm' : ''} · mời ngày ${new Date(row.createdAt).toLocaleDateString('vi-VN')}`}
                      </p>
                    </div>
                    {canManage && (
                      <button type="button" disabled={actionBusy} onClick={() => void handleCancelPending(row)} aria-label={`Hủy lời mời ${row.email}`}
                        className="px-2 py-1 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50">
                        Hủy lời mời
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
