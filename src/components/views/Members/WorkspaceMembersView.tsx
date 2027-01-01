import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PauseCircle, PlayCircle, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
import { initialsOf } from '../../../utils/initials';
import { notifyError, notifySuccess } from '../../../lib/toast';
import { useActionGuard } from '../../../hooks/useActionGuard';
import { formatDate } from '../../../lib/format';
import { ROLE_HINTS, roleName, WORKSPACE_ROLES, type SeatRole } from '../../../lib/roles';
import { workspaceService, type PendingMemberDto, type WorkspaceMemberDto } from '../../../services/workspaceService';
import { confirmAction } from '../../ui/confirm';
import { Menu } from '../../ui/Menu';
import { Notice } from '../../ui/Notice';
import { Select } from '../../ui/Select';
import { Empty, Loading, Spinner } from '../../ui/States';

export interface WorkspaceItemSummary {
  id: string;
  name: string;
  department?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
}

export interface WorkspaceMembersProps {
  workspaceId: string;
  workspaceName: string;
  currentUserId: string;
  isAdmin?: boolean;
  workspaceReadOnly?: boolean;
  onMembersUpdated?: () => void;
  workspaces?: WorkspaceItemSummary[];
  onSelectWorkspace?: (workspaceId: string) => void;
}

const summary = (w: WorkspaceItemSummary): WorkspaceItemSummary => ({
  id: w.id,
  name: w.name,
  department: w.department,
  status: w.status,
});

/** A Leader who can act; a locked account cannot sign in, so the workspace needs another one. */
export const isWorkingLeader = (m: WorkspaceMemberDto) => m.isLeader && m.status === 'ACTIVE' && !m.accountLocked;

export function useWorkspaceMembers({
  active = true,
  workspaceId,
  workspaceName,
  currentUserId,
  isAdmin = false,
  workspaceReadOnly = false,
  onMembersUpdated,
  workspaces,
  onSelectWorkspace,
}: WorkspaceMembersProps & { active?: boolean }) {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(workspaceId);
  const [workspaceList, setWorkspaceList] = useState<WorkspaceItemSummary[]>(workspaces ?? []);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [pending, setPending] = useState<PendingMemberDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [login, setLogin] = useState('');
  const [newRole, setNewRole] = useState<SeatRole>('WRITER');
  const actions = useActionGuard();
  const loadRequest = useRef(0);

  useEffect(() => {
    if (workspaceId) setActiveWorkspaceId(workspaceId);
  }, [workspaceId]);

  // The list the app holds is shown at once, then refreshed.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    if (workspaces?.length) setWorkspaceList(workspaces.map(summary));
    void (async () => {
      const fresh = await (isAdmin ? workspaceService.getAllWorkspaces() : workspaceService.getMyWorkspaces(true)).catch(() => []);
      if (cancelled || !fresh?.length) return;
      setWorkspaceList(fresh.map(summary));
      setActiveWorkspaceId((current) => (fresh.some((w) => w.id === current) ? current : fresh[0].id));
    })();
    return () => { cancelled = true; };
  }, [active, isAdmin, workspaces]);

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
      if (current()) notifyError(err, 'Không tải được danh sách thành viên. Hãy thử lại.');
    } finally {
      if (current()) setIsLoading(false);
    }
  }, [currentUserId, isAdmin]);

  useEffect(() => {
    if (active && activeWorkspaceId) {
      setMembers([]);
      setPending([]);
      void loadData(activeWorkspaceId);
    }
    return () => { loadRequest.current++; };
  }, [active, activeWorkspaceId, loadData]);

  const workingLeader = members.find(isWorkingLeader) ?? null;
  const activeWorkspace = workspaceList.find((w) => w.id === activeWorkspaceId);
  const isReadOnly = activeWorkspace?.status ? activeWorkspace.status !== 'ACTIVE' : workspaceReadOnly;
  const canManage = !isReadOnly && workingLeader !== null && workingLeader.userId === currentUserId;
  const canAppoint = !isReadOnly && isAdmin && !isLoading && members.length > 0 && workingLeader === null;
  const displayName = activeWorkspace?.name ?? workspaceName;

  /** The back end refuses these changes; the button is off up front, with the reason. */
  const blockReason = (member: WorkspaceMemberDto): string | null => {
    if (member.status !== 'ACTIVE') return null;
    if (member.isLeader) return 'Hãy chuyển quyền Trưởng nhóm cho người khác trước.';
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
        ? `Đã thêm "${added.member.name}".`
        : `Đã gửi email mời ${added.pending?.email}. Người này vào không gian làm việc ngay khi đăng nhập bằng Gmail đó.`;
    }, 'Không thêm được người này. Hãy thử lại.');
  });

  const handleAppoint = actions.wrap(async (member: WorkspaceMemberDto) => {
    const yes = await confirmAction(canManage
      ? { title: `Chuyển quyền Trưởng nhóm cho "${member.name}"?`, message: 'Bạn sẽ không quản lý thành viên của không gian làm việc này nữa.', confirmLabel: 'Chuyển quyền' }
      : { title: `Chỉ định "${member.name}" làm Trưởng nhóm?`, message: 'Người này sẽ quản lý thành viên của không gian làm việc.', confirmLabel: 'Chỉ định' });
    if (!yes) return;
    await change(async () => {
      await workspaceService.updateMember(activeWorkspaceId, member.id, { isLeader: true });
      return `Đã chuyển quyền Trưởng nhóm cho "${member.name}".`;
    }, 'Không đổi được Trưởng nhóm. Hãy thử lại.');
  });

  const handleToggleStatus = actions.wrap(async (member: WorkspaceMemberDto) => {
    const status = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (status === 'INACTIVE' && !(await confirmAction({
      title: `Tạm ngưng "${member.name}"?`,
      message: 'Người này vẫn thuộc không gian làm việc nhưng không thao tác được cho đến khi được bật lại.',
      confirmLabel: 'Tạm ngưng', danger: true,
    }))) return;
    await change(async () => {
      await workspaceService.updateMember(activeWorkspaceId, member.id, { status });
      return status === 'ACTIVE' ? `Đã bật lại "${member.name}".` : `Đã tạm ngưng "${member.name}".`;
    }, 'Không đổi được trạng thái. Hãy thử lại.');
  });

  const handleRemove = actions.wrap(async (member: WorkspaceMemberDto) => {
    const yes = await confirmAction({
      title: `Đưa "${member.name}" ra khỏi không gian làm việc?`,
      message: 'Người này không mở được các dự án ở đây nữa. Phần đã làm vẫn được giữ.',
      confirmLabel: 'Đưa ra', danger: true,
    });
    if (!yes) return;
    await change(async () => {
      await workspaceService.removeMember(activeWorkspaceId, member.id);
      return `Đã đưa "${member.name}" ra khỏi không gian làm việc.`;
    }, 'Không đưa được người này ra. Hãy thử lại.');
  });

  const handleCancelPending = actions.wrap(async (row: PendingMemberDto) => {
    await change(async () => {
      await workspaceService.cancelPendingMember(activeWorkspaceId, row.id);
      return `Đã hủy lời mời ${row.email}.`;
    }, 'Không hủy được lời mời. Hãy thử lại.');
  });

  return {
    activeWorkspaceId,
    workspaceList,
    members,
    pending,
    isLoading,
    actionBusy,
    login,
    setLogin,
    newRole,
    setNewRole,
    canManage,
    canAppoint,
    displayName,
    blockReason,
    handleSwitchWorkspace,
    handleAdd,
    handleAppoint,
    handleToggleStatus,
    handleRemove,
    handleCancelPending,
  };
}

export const WorkspaceMembersBody: React.FC<{
  state: ReturnType<typeof useWorkspaceMembers>;
  boxed?: boolean;
}> = ({ state, boxed = false }) => {
  const {
    members,
    pending,
    isLoading,
    actionBusy,
    login,
    setLogin,
    newRole,
    setNewRole,
    canManage,
    canAppoint,
    blockReason,
    handleAdd,
    handleAppoint,
    handleToggleStatus,
    handleRemove,
    handleCancelPending,
  } = state;

  const sectionClass = boxed ? 'card space-y-3' : '';

  return (
    <>
      {actionBusy && <p role="status" className="flex items-center gap-2 text-slate-600"><Spinner /> Đang cập nhật thành viên…</p>}

      {canManage && (
        <form
          onSubmit={handleAdd}
          aria-label="Thêm thành viên"
          className={boxed ? 'card space-y-3' : 'space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3'}
        >
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_11rem_auto]">
            <label className="block">
              <span className="field-label">Gmail hoặc tên tài khoản</span>
              <input value={login} onChange={(e) => setLogin(e.target.value)} disabled={actionBusy} required maxLength={254}
                autoComplete="off" placeholder="ten.nguoi@gmail.com" className="field" />
            </label>
            <div>
              <span className="field-label">Vai trò</span>
              <Select aria-label="Vai trò" value={newRole} onChange={(e) => setNewRole(e.target.value as SeatRole)} disabled={actionBusy}>
                {WORKSPACE_ROLES.map((r) => <option key={r} value={r} data-hint={ROLE_HINTS[r]}>{roleName(r)}</option>)}
              </Select>
            </div>
            <button type="submit" disabled={actionBusy || !login.trim()} className="btn btn-primary">
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Thêm
            </button>
          </div>
          <p className="field-hint">Vai trò không đổi được sau khi thêm. Người chưa có tài khoản sẽ nhận email và vào không gian làm việc khi đăng nhập lần đầu.</p>
        </form>
      )}

      {canAppoint && (
        <Notice tone="error">Không gian làm việc này không còn Trưởng nhóm hoạt động nên không ai quản lý được thành viên. Hãy chỉ định một người trong danh sách.</Notice>
      )}

      <section aria-label="Danh sách thành viên" className={sectionClass}>
        <h3 className="heading-section">Thành viên ({members.length})</h3>
        {isLoading && members.length === 0 && <Loading what="danh sách thành viên" />}
        {members.length === 0 && !isLoading && (
          <Empty title={pending.length > 0 ? 'Chưa ai đăng nhập.' : 'Chưa có thành viên nào.'} />
        )}
        <ul className="divide-y divide-slate-100">
          {members.map((m) => {
            const blocked = blockReason(m);
            const canAct = m.status === 'ACTIVE' && !m.accountLocked && !m.isLeader;
            return (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[13px] font-bold text-slate-700" aria-hidden="true">{initialsOf(m.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-slate-900">{m.name}</span>
                    {m.isLeader && <span className="badge badge-warn"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Trưởng nhóm</span>}
                    {m.status === 'INACTIVE' && <span className="badge badge-neutral">Tạm ngưng</span>}
                    {m.accountLocked && <span className="badge badge-danger" title="Quản trị viên đã khóa tài khoản này">Tài khoản bị khóa</span>}
                  </div>
                  <div className="break-all text-[13px] text-slate-600">{m.googleEmail || m.username || m.email}</div>
                </div>
                {/* The role is fixed from the moment the member joined (BR-NEW-A): shown, never edited. */}
                <span aria-label={`Vai trò của ${m.name}`} title="Vai trò cố định từ lúc được thêm" className="badge badge-brand">{roleName(m.role)}</span>
                {canAppoint && canAct && (
                  <button type="button" onClick={() => void handleAppoint(m)} aria-label={`Đặt ${m.name} làm Trưởng nhóm`} className="btn btn-secondary btn-sm">Chỉ định Trưởng nhóm</button>
                )}
                {canManage && !m.isLeader && (
                  <Menu label={`Thao tác với ${m.name}`} disabled={actionBusy} items={[
                    canAct && { label: 'Chuyển quyền Trưởng nhóm', icon: ShieldCheck, onSelect: () => void handleAppoint(m) },
                    m.status === 'ACTIVE'
                      ? { label: 'Tạm ngưng', icon: PauseCircle, disabled: Boolean(blocked), hint: blocked ?? undefined, onSelect: () => void handleToggleStatus(m) }
                      : { label: 'Bật lại', icon: PlayCircle, onSelect: () => void handleToggleStatus(m) },
                    { label: 'Đưa ra khỏi không gian làm việc', icon: UserMinus, danger: true, disabled: Boolean(blocked), hint: blocked ?? undefined, onSelect: () => void handleRemove(m) },
                  ]} />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {pending.length > 0 && (
        <section aria-label="Chờ đăng nhập lần đầu" className={sectionClass}>
          <h3 className="heading-section">Chờ đăng nhập lần đầu ({pending.length})</h3>
          <ul className="divide-y divide-slate-100">
            {pending.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <span className="break-all font-medium text-slate-900">{row.fullName ? `${row.fullName} · ${row.email}` : row.email}</span>
                  <p className={`text-[13px] ${row.revoked ? 'text-rose-700' : 'text-slate-600'}`}>
                    {row.revoked
                      ? 'Quản trị viên đã thu hồi quyền đăng nhập của Gmail này.'
                      : `${roleName(row.role)}${row.isLeader ? ', sẽ là Trưởng nhóm' : ''} · mời ngày ${formatDate(row.createdAt)}`}
                  </p>
                </div>
                {canManage && (
                  <button type="button" disabled={actionBusy} onClick={() => void handleCancelPending(row)} aria-label={`Hủy lời mời ${row.email}`} className="btn btn-secondary btn-sm">Hủy lời mời</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

/**
 * Full-page view of a workspace's members, reachable directly from the main navigation for all roles.
 */
export const WorkspaceMembersView: React.FC<WorkspaceMembersProps> = (props) => {
  const state = useWorkspaceMembers({ ...props, active: true });
  const { canManage, members } = state;

  const activeMembers = members.filter((m) => m.status === 'ACTIVE');
  const writerCount = activeMembers.filter((m) => m.role === 'writer').length;
  const reviewerCount = activeMembers.filter((m) => m.role === 'reviewer').length;
  const producerCount = activeMembers.filter((m) => m.role === 'producer').length;

  return (
    <main className="flex flex-1 flex-col overflow-y-auto bg-slate-50 p-4 text-sm text-slate-800 sm:p-6">
      <div className="mx-auto w-full max-w-4xl space-y-5">
        <div>
          <h1 className="heading-page">{canManage ? 'Quản lý thành viên' : 'Thành viên'}</h1>
          <p className="text-slate-600">
            {canManage
              ? 'Bạn là Trưởng nhóm: thêm người bằng Gmail, tạm ngưng hoặc đưa ra khỏi không gian làm việc.'
              : 'Trưởng nhóm quản lý danh sách này.'}
          </p>
        </div>

        {members.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card !p-3.5">
              <p className="text-[13px] text-slate-600">Đang hoạt động</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{activeMembers.length}</p>
            </div>
            <div className="card !p-3.5">
              <p className="text-[13px] text-slate-600">Writer</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{writerCount}</p>
            </div>
            <div className="card !p-3.5">
              <p className="text-[13px] text-slate-600">Reviewer</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{reviewerCount}</p>
            </div>
            <div className="card !p-3.5">
              <p className="text-[13px] text-slate-600">Producer</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{producerCount}</p>
            </div>
          </div>
        )}

        <WorkspaceMembersBody state={state} boxed />
      </div>
    </main>
  );
};
