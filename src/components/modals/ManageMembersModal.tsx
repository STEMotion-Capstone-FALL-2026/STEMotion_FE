import { initialsOf } from '../../utils/initials';
import { formatErrorForUser } from '../../lib/errorMessages';
import { notifyError, notifySuccess } from '../../lib/toast';
import { useActionGuard } from '../../hooks/useActionGuard';
import { useDialog } from '../../hooks/useDialog';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Users,
  X,
  UserPlus,
  ShieldCheck,
  Trash2,
  AlertCircle,
  RefreshCw,
  Building,
  ChevronDown,
  Lock,
} from 'lucide-react';
import {
  workspaceService,
  WorkspaceMemberDto,
  CandidateUser,
} from '../../services';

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
  isAdmin?: boolean;
  isCurrentUserAdminOrLeader: boolean;
  onMembersUpdated?: () => void;
  workspaces?: WorkspaceItemSummary[];
  onSelectWorkspace?: (workspaceId: string) => void;
}

export const ManageMembersModal: React.FC<ManageMembersModalProps> = ({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  isAdmin = false,
  isCurrentUserAdminOrLeader,
  onMembersUpdated,
  workspaces,
  onSelectWorkspace,
}) => {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(workspaceId);
  const [workspaceList, setWorkspaceList] = useState<WorkspaceItemSummary[]>(workspaces || []);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [candidates, setCandidates] = useState<CandidateUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const actions = useActionGuard();
  const dialog = useDialog(isOpen, 'Thành viên không gian làm việc', onClose, actionBusy);
  const setError = useCallback((msg: string | null) => {
    if (msg) notifyError(msg);
  }, []);
  const setSuccessMsg = useCallback((msg: string | null) => {
    if (msg) notifySuccess(msg);
  }, []);
  const loadRequest = useRef(0);

  const canAdmin = Boolean(isAdmin);
  void isCurrentUserAdminOrLeader;

  // Add Member Form state (Admin only)
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'WRITER' | 'REVIEWER' | 'PRODUCER'>('WRITER');
  const [newMemberIsLeader, setNewMemberIsLeader] = useState(false);

  // Fetch / sync workspace list whenever modal opens
  useEffect(() => {
    if (isOpen) {
      void (async () => {
        try {
          if (workspaces && workspaces.length > 0) {
            setWorkspaceList(workspaces.map((w) => ({ id: w.id, name: w.name, department: w.department })));
          }

          let list: WorkspaceItemSummary[] = [];
          try {
            const rawList = canAdmin
              ? await workspaceService.getAllWorkspaces()
              : await workspaceService.getMyWorkspaces(true);
            list = (rawList || []).map((w) => ({ id: w.id, name: w.name, department: w.department }));
          } catch {
            const rawList = await workspaceService.getMyWorkspaces(true).catch(() => []);
            list = (rawList || []).map((w) => ({ id: w.id, name: w.name, department: w.department }));
          }

          if (list && list.length > 0) {
            setWorkspaceList(list);
            if (!activeWorkspaceId || !list.some((w) => w.id === activeWorkspaceId)) {
              const matched = workspaceId && list.some((w) => w.id === workspaceId) ? workspaceId : list[0].id;
              setActiveWorkspaceId(matched);
            }
          } else if (workspaces && workspaces.length > 0) {
            const mapped = workspaces.map((w) => ({ id: w.id, name: w.name, department: w.department }));
            setWorkspaceList(mapped);
            if (!activeWorkspaceId || !mapped.some((w) => w.id === activeWorkspaceId)) {
              const matched = workspaceId && mapped.some((w) => w.id === workspaceId) ? workspaceId : mapped[0].id;
              setActiveWorkspaceId(matched);
            }
          } else if (workspaceId) {
            setActiveWorkspaceId(workspaceId);
          }
        } catch {
          if (workspaces && workspaces.length > 0) {
            setWorkspaceList(workspaces.map((w) => ({ id: w.id, name: w.name, department: w.department })));
          }
          if (workspaceId) setActiveWorkspaceId(workspaceId);
        }
      })();
    }
  }, [isOpen, canAdmin, workspaceId, workspaces]);

  useEffect(() => {
    if (workspaceId) {
      setActiveWorkspaceId(workspaceId);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspaces && workspaces.length > 0) {
      setWorkspaceList(workspaces);
    }
  }, [workspaces]);

  const loadData = useCallback(async (targetWsId: string) => {
    if (!targetWsId) return;
    const request = ++loadRequest.current;
    setIsLoading(true);
    setError(null);
    try {
      const memberList = await workspaceService.getMembers(targetWsId);
      if (request !== loadRequest.current) return;
      setMembers(memberList);

      // Only an administrator can list candidates (BE returns 403 for Leaders)
      if (canAdmin) {
        const candidateList = await workspaceService.getCandidates(targetWsId);
        if (request !== loadRequest.current) return;
        setCandidates(candidateList);
        if (candidateList.length > 0) {
          setSelectedUserId((prev) => (candidateList.some((c) => c.id === prev) ? prev : candidateList[0].id));
        } else {
          setSelectedUserId('');
        }
      }
    } catch (err: any) {
      if (request === loadRequest.current) setError(formatErrorForUser(err, 'Không thể tải danh sách thành viên.'));
    } finally {
      if (request === loadRequest.current) setIsLoading(false);
    }
  }, [canAdmin]);

  useEffect(() => {
    if (isOpen && activeWorkspaceId) {
      setMembers([]);
      setCandidates([]);
      void loadData(activeWorkspaceId);
      setError(null);
      setSuccessMsg(null);
    }
    return () => { loadRequest.current++; };
  }, [isOpen, activeWorkspaceId, loadData]);

  const currentLeaders = members.filter((m) => m.isLeader);
  const activeLeaders = currentLeaders.filter((m) => m.status === 'ACTIVE');
  const hasActiveLeader = activeLeaders.length > 0;
  const soleActiveLeaderId = activeLeaders.length === 1 ? activeLeaders[0].id : null;
  const primaryLeader = activeLeaders[0] || currentLeaders[0] || null;

  /**
   * The back end refuses any change that leaves WRITER, REVIEWER or PRODUCER without an active member,
   * or the workspace without an active Leader. Those buttons are disabled up front with the reason.
   */
  const ROLE_VI: Record<string, string> = { WRITER: 'Biên kịch', REVIEWER: 'Người duyệt', PRODUCER: 'Người sản xuất' };
  const blockReason = (member: WorkspaceMemberDto, action: 'deactivate' | 'remove'): string | null => {
    if (member.status !== 'ACTIVE') return null;
    const role = member.role.toUpperCase();
    const activeWithRole = members.filter((m) => m.status === 'ACTIVE' && m.role.toUpperCase() === role).length;
    if (activeWithRole <= 1) {
      return `${member.name} là ${ROLE_VI[role] ?? role} duy nhất đang hoạt động. Hãy thêm một thành viên có vai trò này trước.`;
    }
    if (member.isLeader && soleActiveLeaderId === member.id) {
      return `${member.name} là Trưởng nhóm duy nhất. Hãy bổ nhiệm Trưởng nhóm khác trước khi ${action === 'remove' ? 'xóa' : 'tắt'}.`;
    }
    return null;
  };

  useEffect(() => {
    if (hasActiveLeader) {
      setNewMemberIsLeader(false);
    }
  }, [hasActiveLeader]);

  // Every hook runs before this return: a hook after it breaks the modal when it opens.
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSwitchWorkspace = (newWsId: string) => {
    if (newWsId === activeWorkspaceId || actionBusy) return;
    setActiveWorkspaceId(newWsId);
    workspaceService.setActiveWorkspaceId(newWsId);
    setError(null);
    setSuccessMsg(null);
    onSelectWorkspace?.(newWsId);
    onMembersUpdated?.();
  };

  const handleAddMember = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !activeWorkspaceId || !canAdmin) return;
    // Roles are fixed once a member joins (BR-NEW-A), so the choice is confirmed up front.
    if (!window.confirm(`Thêm thành viên với vai trò ${newMemberRole}? Vai trò này không đổi được sau khi thêm.`)) {
      return;
    }
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    const assignAsLeader = hasActiveLeader ? false : newMemberIsLeader;
    let added = false;
    try {
      await workspaceService.addMember(activeWorkspaceId, {
        userId: selectedUserId,
        role: newMemberRole,
        isLeader: assignAsLeader,
      });
      added = true;
      if (assignAsLeader && currentLeaders.length > 0) {
        for (const prevLeader of currentLeaders) {
          await workspaceService.updateMember(activeWorkspaceId, prevLeader.id, {
            isLeader: false,
          });
        }
      }
      setSuccessMsg(
        assignAsLeader
          ? 'Đã thêm thành viên và bổ nhiệm làm Trưởng nhóm.'
          : 'Đã thêm thành viên vào tổ thành công.'
      );
      setSelectedUserId('');
      setNewMemberIsLeader(false);
      await loadData(activeWorkspaceId);
      onMembersUpdated?.();
    } catch (err: any) {
      if (added) {
        await loadData(activeWorkspaceId).catch(() => {});
        onMembersUpdated?.();
      }
      setError(formatErrorForUser(err, 'Không thể thêm thành viên vào tổ.'));
    } finally {
      setActionBusy(false);
    }
  });

  const handleToggleLeader = actions.wrap(async (member: WorkspaceMemberDto) => {
    if (!activeWorkspaceId || !canAdmin) return;
    if (member.isLeader) {
      if (soleActiveLeaderId === member.id) {
        setError('Mỗi nhóm phải có đúng 1 Trưởng nhóm. Hãy chọn thành viên khác và bấm "Chuyển làm Trưởng nhóm" để thay đổi.');
        return;
      }
    } else if (member.status !== 'ACTIVE') {
      setError('Chỉ thành viên đang hoạt động (ACTIVE) mới có thể làm Trưởng nhóm.');
      return;
    }

    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    let promoted = false;
    try {
      if (!member.isLeader) {
        // Promote target first so the workspace never hits 0 active leaders on BE,
        // then demote every other existing leader so exactly 1 leader remains.
        await workspaceService.updateMember(activeWorkspaceId, member.id, {
          isLeader: true,
        });
        promoted = true;
        const previousLeaders = members.filter((m) => m.isLeader && m.id !== member.id);
        for (const prevLeader of previousLeaders) {
          await workspaceService.updateMember(activeWorkspaceId, prevLeader.id, {
            isLeader: false,
          });
        }
        setSuccessMsg(
          previousLeaders.length > 0
            ? `Đã chuyển quyền Trưởng nhóm sang ${member.name} (đã gỡ quyền Trưởng nhóm của ${previousLeaders.map((l) => l.name).join(', ')}).`
            : `Đã bổ nhiệm ${member.name} làm Trưởng nhóm.`
        );
      } else {
        await workspaceService.updateMember(activeWorkspaceId, member.id, {
          isLeader: false,
        });
        setSuccessMsg(`Đã hạ quyền Trưởng nhóm của ${member.name}.`);
      }
      await loadData(activeWorkspaceId);
      onMembersUpdated?.();
    } catch (err: any) {
      if (promoted) {
        await loadData(activeWorkspaceId).catch(() => {});
        onMembersUpdated?.();
      }
      setError(formatErrorForUser(err, 'Không thể thay đổi quyền Trưởng nhóm.'));
    } finally {
      setActionBusy(false);
    }
  });

  const handleToggleStatus = actions.wrap(async (member: WorkspaceMemberDto) => {
    if (!activeWorkspaceId || !canAdmin) return;
    const newStatus = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (
      newStatus === 'INACTIVE' &&
      !window.confirm(`Tắt ${member.name}? Họ vẫn ở trong nhóm nhưng không thao tác được cho đến khi được bật lại.`)
    ) {
      return;
    }
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await workspaceService.updateMember(activeWorkspaceId, member.id, {
        status: newStatus,
      });
      setSuccessMsg(`Đã ${newStatus === 'ACTIVE' ? 'bật' : 'tắt'} ${member.name}.`);
      await loadData(activeWorkspaceId);
      onMembersUpdated?.();
    } catch (err: any) {
      setError(formatErrorForUser(err, 'Không thể thay đổi trạng thái.'));
    } finally {
      setActionBusy(false);
    }
  });

  const currentWsObj = workspaceList.find((w) => w.id === activeWorkspaceId);
  const currentWsDisplayName =
    currentWsObj?.name ||
    (activeWorkspaceId === workspaceId && workspaceName !== 'Chưa có nhóm' ? workspaceName : 'Không gian làm việc');

  const handleRemoveMember = actions.wrap(async (member: WorkspaceMemberDto) => {
    if (!activeWorkspaceId || !canAdmin) return;
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await workspaceService.removeMember(activeWorkspaceId, member.id);
      setConfirmRemoveId(null);
      setSuccessMsg(`Đã xóa ${member.name} khỏi nhóm.`);
      await loadData(activeWorkspaceId);
      onMembersUpdated?.();
    } catch (err: any) {
      setError(formatErrorForUser(err, 'Không thể xóa thành viên khỏi nhóm.'));
    } finally {
      setActionBusy(false);
    }
  });

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div ref={dialog} className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-5 text-[13px] animate-fade-in max-h-[90vh] flex flex-col">
        {actionBusy && <p role="status">Đang cập nhật thành viên…</p>}
        {/* Header */}
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center border border-brand-100 shrink-0">
              <Users className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="font-extrabold text-[15px] text-slate-900 shrink-0">
                  {canAdmin ? 'Quản Lý Thành Viên (Admin):' : 'Thành Viên Nhóm:'}
                </h3>
                {workspaceList.length > 0 ? (
                  <div className="relative inline-flex items-center">
                    <Building className="w-4 h-4 text-brand-600 absolute left-2.5 pointer-events-none" />
                    <select
                      value={activeWorkspaceId} disabled={actionBusy}
                      onChange={(e) => handleSwitchWorkspace(e.target.value)}
                      className="font-bold text-[13px] text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-200 rounded-lg pl-8 pr-7 py-1 focus:ring-2 focus:ring-brand-500 focus:outline-hidden cursor-pointer transition-colors shadow-2xs appearance-none max-w-xs truncate"
                      title="Chuyển sang không gian làm việc khác: cả ứng dụng cũng chuyển theo không gian làm việc này"
                    >
                      {workspaceList.map((ws) => (
                        <option key={ws.id} value={ws.id}>
                          {ws.name} {ws.department ? `(${ws.department})` : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-brand-600 absolute right-2 pointer-events-none" />
                  </div>
                ) : (
                  <div className="relative inline-flex items-center">
                    <Building className="w-4 h-4 text-brand-600 absolute left-2.5 pointer-events-none" />
                    <select
                      value={activeWorkspaceId}
                      disabled
                      className="font-bold text-[13px] text-brand-800 bg-brand-50 border border-brand-200 rounded-lg pl-8 pr-7 py-1 appearance-none max-w-xs truncate cursor-default"
                      title="Không gian làm việc hiện tại"
                    >
                      <option value={activeWorkspaceId} disabled={actionBusy}>
                        {currentWsDisplayName}
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-brand-400 absolute right-2 pointer-events-none" />
                  </div>
                )}
              </div>
              <p className="text-[13px] text-slate-500 mt-0.5">
                {canAdmin
                  ? 'Thêm/xóa thành viên, bổ nhiệm Trưởng nhóm và bật/tắt hoạt động. Vai trò chọn khi thêm và không đổi được sau đó.'
                  : 'Danh sách thành viên của không gian làm việc này. Vai trò cố định từ lúc tham gia, không ai đổi được; chỉ Quản trị viên (Admin) mới thêm/xóa thành viên hoặc bổ nhiệm Trưởng nhóm.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose} disabled={actionBusy} aria-label="Đóng danh sách thành viên"
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Add Member Form (Admin only per M15) */}
        {canAdmin && (
          <form
            onSubmit={handleAddMember}
            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 shrink-0"
          >
            <div className="flex items-center space-x-2 font-bold text-slate-800">
              <UserPlus className="w-[18px] h-[18px] text-brand-600" />
              <span>Gán thành viên mới vào nhóm</span>
            </div>

            {candidates.length === 0 ? (
              <p className="text-slate-500 text-[13px]">
                Tất cả người dùng hệ thống hiện tại đã là thành viên của nhóm này.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-5">
                  <label className="block text-[13px] font-semibold text-slate-600 mb-1">
                    Chọn người dùng
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    required
                    className="w-full border border-slate-200 bg-white rounded-lg p-2 text-[13px]"
                  >
                    <option value="">-- Chọn thành viên / người dùng --</option>
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.username || c.googleEmail || c.email || c.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[13px] font-semibold text-slate-600 mb-1">
                    Vai trò trong nhóm
                  </label>
                  <select
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value as any)}
                    className="w-full border border-slate-200 bg-white rounded-lg p-2 text-[13px]"
                  >
                    <option value="WRITER">Writer (Biên kịch)</option>
                    <option value="REVIEWER">Reviewer (Thẩm định)</option>
                    <option value="PRODUCER">Producer (Dựng video)</option>
                  </select>
                  <p className="mt-1 text-xs text-slate-500 flex items-center space-x-1">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Không đổi được sau khi thêm</span>
                  </p>
                </div>

                <div className="md:col-span-2 flex items-center h-9">
                  <label
                    className={`flex items-center space-x-1.5 select-none ${
                      hasActiveLeader ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    }`}
                    title={
                      hasActiveLeader && primaryLeader
                        ? `Mỗi nhóm chỉ có 1 Trưởng nhóm (hiện tại: ${primaryLeader.name}). Muốn đổi Trưởng nhóm, hãy bấm "Chuyển làm Trưởng nhóm" ở danh sách bên dưới.`
                        : 'Bổ nhiệm thành viên này làm Trưởng nhóm duy nhất của tổ'
                    }
                  >
                    <input
                      type="checkbox"
                      checked={hasActiveLeader ? false : newMemberIsLeader}
                      disabled={actionBusy || hasActiveLeader}
                      onChange={(e) => setNewMemberIsLeader(e.target.checked)}
                      className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:cursor-not-allowed"
                    />
                    <span className="font-semibold text-slate-700 text-[13px]">Trưởng nhóm</span>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={actionBusy || !selectedUserId}
                    className="w-full py-2 px-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold transition-all disabled:opacity-50 flex items-center justify-center space-x-1"
                  >
                    <span>+ Thêm</span>
                  </button>
                </div>
              </div>
            )}
            {candidates.length > 0 && hasActiveLeader && primaryLeader && (
              <p className="text-[13px] text-slate-500">
                Mỗi không gian làm việc chỉ có <strong className="text-slate-700">1 Trưởng nhóm duy nhất</strong> (hiện tại:{' '}
                <strong className="text-slate-700">{primaryLeader.name}</strong>). Để đổi Trưởng nhóm, hãy thêm thành viên rồi bấm{' '}
                <em>Chuyển làm Trưởng nhóm</em> ở danh sách bên dưới.
              </p>
            )}
          </form>
        )}

        {/* Members List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          <div className="flex items-center justify-between font-bold text-slate-700 pb-1">
            <span>Danh sách thành viên ({members.length})</span>
            {isLoading && (
              <span className="flex items-center space-x-1 text-slate-400 font-normal">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Đang tải...</span>
              </span>
            )}
          </div>

          {currentLeaders.length > 1 && (
            <div role="alert" className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-start space-x-2 text-[13px]">
              <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5 text-amber-600" />
              <span>
                Nhóm hiện đang có <strong>{currentLeaders.length} Trưởng nhóm</strong>. Mỗi không gian làm việc chỉ được có{' '}
                <strong>1 Trưởng nhóm duy nhất</strong> — hãy bấm <strong>Bỏ Trưởng nhóm</strong> để giữ lại 1 người hoặc{' '}
                <strong>Chuyển làm Trưởng nhóm</strong> cho thành viên mong muốn.
              </span>
            </div>
          )}

          {members.length === 0 && !isLoading && (
            <p className="text-slate-400 py-6 text-center">Nhóm chưa có thành viên nào.</p>
          )}

          <div className="divide-y divide-slate-100">
            {members.map((m) => (
              <div
                key={m.id}
                className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[13px] font-bold shrink-0">
                    {initialsOf(m.name)}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-800">{m.name}</span>
                      {m.isLeader && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-xs border border-amber-200 flex items-center space-x-0.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                          <span>Trưởng nhóm</span>
                        </span>
                      )}
                      {m.status === 'INACTIVE' && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium text-xs">
                          Vô hiệu hóa
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400 font-mono text-[13px]">{m.username || m.googleEmail || m.email || m.id}</div>
                  </div>
                </div>

                {/* Member Controls */}
                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                  {/* The role is fixed from the moment the member joined (BR-NEW-A): shown, never edited */}
                  <span
                    aria-label={`Vai trò của ${m.name}`}
                    title="Vai trò cố định từ lúc vào workspace"
                    className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 font-semibold border border-brand-200 flex items-center space-x-1"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {m.role.toUpperCase() === 'WRITER'
                        ? 'Writer'
                        : m.role.toUpperCase() === 'REVIEWER'
                        ? 'Reviewer'
                        : m.role.toUpperCase() === 'PRODUCER'
                        ? 'Producer'
                        : m.role}
                    </span>
                  </span>
                  {canAdmin && (
                    <>
                      {/* Administrator-only controls: Single-leader transfer, Toggle Status, Remove Member */}
                      <>
                          {/* Single-leader control */}
                          {(() => {
                            const isSoleActiveLeader = m.isLeader && soleActiveLeaderId === m.id;
                            const isInactiveNonLeader = !m.isLeader && m.status !== 'ACTIVE';
                            const isDisabled = actionBusy || isSoleActiveLeader || isInactiveNonLeader;
                            const buttonLabel = m.isLeader
                              ? isSoleActiveLeader
                                ? 'Trưởng nhóm duy nhất'
                                : 'Bỏ Trưởng nhóm'
                              : currentLeaders.length > 0
                              ? 'Chuyển làm Trưởng nhóm'
                              : '+ Làm Trưởng nhóm';
                            const buttonTitle = m.isLeader
                              ? isSoleActiveLeader
                                ? 'Mỗi nhóm phải có đúng 1 Trưởng nhóm. Chọn thành viên khác và bấm "Chuyển làm Trưởng nhóm" để thay đổi.'
                                : 'Hạ quyền Trưởng nhóm'
                              : isInactiveNonLeader
                              ? 'Chỉ thành viên đang hoạt động mới có thể làm Trưởng nhóm'
                              : currentLeaders.length > 0
                              ? `Chuyển quyền Trưởng nhóm từ ${currentLeaders.map((l) => l.name).join(', ')} sang ${m.name}`
                              : 'Đặt làm Trưởng nhóm';
                            return (
                              <button
                                type="button"
                                disabled={isDisabled}
                                onClick={() => handleToggleLeader(m)}
                                title={buttonTitle}
                                className={`px-2 py-1 rounded-lg border text-[13px] font-semibold transition-colors ${
                                  m.isLeader
                                    ? isSoleActiveLeader
                                      ? 'bg-amber-50/70 border-amber-200 text-amber-700/80 cursor-not-allowed'
                                      : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100 cursor-pointer'
                                    : isInactiveNonLeader
                                    ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer'
                                }`}
                              >
                                {buttonLabel}
                              </button>
                            );
                          })()}

                          {/* Toggle Status */}
                          <button
                            type="button"
                            disabled={actionBusy || Boolean(blockReason(m, 'deactivate'))}
                            onClick={() => handleToggleStatus(m)}
                            title={blockReason(m, 'deactivate') ?? (m.status === 'ACTIVE' ? 'Tắt (vô hiệu hóa) thành viên này' : 'Bật (kích hoạt lại) thành viên này')}
                            className={`px-2 py-1 rounded-lg border text-[13px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                              m.status === 'ACTIVE'
                                ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                : 'border-green-300 bg-green-50 text-green-700 hover:bg-green-100'
                            }`}
                          >
                            {m.status === 'ACTIVE' ? 'Tắt' : 'Bật'}
                          </button>

                          {/* Remove Member (inline confirmation — no native window.confirm) */}
                          {confirmRemoveId === m.id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-1.5 py-0.5">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleRemoveMember(m)}
                                className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => setConfirmRemoveId(null)}
                                className="px-1.5 py-0.5 rounded text-slate-600 hover:bg-white text-[13px] font-medium cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={actionBusy || Boolean(blockReason(m, 'remove'))}
                              onClick={() => setConfirmRemoveId(m.id)}
                              title={blockReason(m, 'remove') ?? `Xóa ${m.name} khỏi ${currentWsDisplayName}`}
                              aria-label={`Xóa thành viên ${m.name}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose} disabled={actionBusy} aria-label="Đóng danh sách thành viên"
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
