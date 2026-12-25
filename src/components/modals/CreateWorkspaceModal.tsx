import { useActionGuard } from '../../hooks/useActionGuard';
import React, { useEffect, useState } from 'react';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { adminService, AdminUserDto } from '../../services/adminService';
import { workspaceService, WorkspaceSummary } from '../../services/workspaceService';
import { notifyError, notifySuccess } from '../../lib/toast';
import { ROLE_HINTS, roleName, WORKSPACE_ROLES, type SeatRole } from '../../lib/roles';
import { Dialog } from '../ui/Dialog';
import { Select } from '../ui/Select';

interface InitialWorkspaceMember {
  userId: string;
  role: SeatRole;
}

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

const roleOptions = WORKSPACE_ROLES.map((r) => <option key={r} value={r} data-hint={ROLE_HINTS[r]}>{roleName(r)}</option>);

/** An administrator sets up a workspace with its first team: at least three people covering the three roles. */
export const CreateWorkspaceModal: React.FC<CreateWorkspaceModalProps> = ({ isOpen, ...rest }) => (isOpen ? <CreateWorkspaceDialog {...rest} /> : null);

const CreateWorkspaceDialog: React.FC<Omit<CreateWorkspaceModalProps, 'isOpen'>> = ({ onClose, onWorkspaceCreated }) => {
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [leaderUserId, setLeaderUserId] = useState('');
  const [leaderRole, setLeaderRole] = useState<SeatRole>('WRITER');
  const [members, setMembers] = useState<InitialWorkspaceMember[]>([]);

  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [busy, setBusy] = useState(false);
  const actions = useActionGuard();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingUsers(true);
      try {
        const list = await adminService.getUsers();
        if (!cancelled) {
          const eligibleLeaders = list.filter((u) => u.systemRole !== 'ADMIN' && u.status === 'ACTIVE');
          setUsers(eligibleLeaders);
          if (eligibleLeaders.length > 0) {
            setLeaderUserId(eligibleLeaders[0].id);
            setLeaderRole('WRITER');
          }
          if (eligibleLeaders.length >= 3) {
            setMembers([
              { userId: eligibleLeaders[1].id, role: 'REVIEWER' },
              { userId: eligibleLeaders[2].id, role: 'PRODUCER' },
            ]);
          } else {
            setMembers([]);
          }
        }
      } catch (err: any) {
        if (!cancelled) notifyError(err, 'Không tải được danh sách tài khoản. Hãy thử lại.');
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Validation according to Master update plan M11:
  // At least 3 different active users covering WRITER, REVIEWER, and PRODUCER.
  const allAssignedUsers = [leaderUserId, ...members.map((m) => m.userId)].filter(Boolean);
  const uniqueUserIds = new Set(allAssignedUsers);
  const hasDuplicateUsers = uniqueUserIds.size !== allAssignedUsers.length;
  const allAssignedRoles = new Set([leaderRole, ...members.map((m) => m.role)]);
  const missingRoles = WORKSPACE_ROLES.filter((r) => !allAssignedRoles.has(r));
  const isTeamValid = uniqueUserIds.size >= 3 && !hasDuplicateUsers && missingRoles.length === 0;

  const handleAddMember = () => {
    const unusedUser = users.find((u) => !uniqueUserIds.has(u.id));
    const nextRole = missingRoles[0] || 'WRITER';
    setMembers((prev) => [
      ...prev,
      { userId: unusedUser ? unusedUser.id : (users[0]?.id || ''), role: nextRole },
    ]);
  };

  const handleRemoveMember = (index: number) => {
    setMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMemberUserChange = (index: number, newUserId: string) => {
    setMembers((prev) => prev.map((m, i) => (i === index ? { ...m, userId: newUserId } : m)));
  };

  const handleMemberRoleChange = (index: number, newRole: SeatRole) => {
    setMembers((prev) => prev.map((m, i) => (i === index ? { ...m, role: newRole } : m)));
  };

  const handleSubmit = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !leaderUserId || !isTeamValid) return;
    setBusy(true);
    try {
      const created = await workspaceService.createWorkspace({
        name: name.trim(),
        department: department.trim() || undefined,
        leaderUserId,
        leaderRole,
        members,
      });
      workspaceService.setActiveWorkspaceId(created.id);
      notifySuccess(`Đã tạo không gian làm việc "${created.name}".`);
      onWorkspaceCreated?.(created);
      onClose();
    } catch (err: any) {
      notifyError(err, 'Không tạo được không gian làm việc. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  });

  const problems = [
    !name.trim() && 'Cần nhập tên không gian làm việc.',
    uniqueUserIds.size < 3 && `Cần ít nhất 3 người khác nhau (đang có ${uniqueUserIds.size}).`,
    hasDuplicateUsers && 'Có người bị chọn hai lần.',
    missingRoles.length > 0 && `Còn thiếu vai trò ${missingRoles.map(roleName).join(', ')}.`,
  ].filter(Boolean);
  const userOptions = users.map((u) => <option key={u.id} value={u.id} data-hint={u.username || u.googleEmail || u.email || undefined}>{u.fullName}</option>);

  return (
    <Dialog title="Tạo không gian làm việc" icon={Building2} size="lg" onClose={onClose} busy={busy} onSubmit={handleSubmit}
      description="Cần ít nhất 3 thành viên, đủ 3 vai trò Writer, Reviewer và Producer."
      footer={<>
        {problems.length > 0 && <p role="status" className="mr-auto min-w-0 flex-1 basis-48 text-[13px] text-slate-600">{problems.join(' ')}</p>}
        <button type="button" onClick={onClose} className="btn btn-secondary">Hủy</button>
        <button type="submit" disabled={!name.trim() || !leaderUserId || !isTeamValid} className="btn btn-primary">{busy ? 'Đang tạo…' : 'Tạo không gian làm việc'}</button>
      </>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label field-required">Tên không gian làm việc</span>
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Tổ Vật lí khối 11" className="field" />
        </label>
        <label className="block">
          <span className="field-label">Bộ môn, lĩnh vực</span>
          <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Ví dụ: Khoa học tự nhiên" className="field" />
        </label>
      </div>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="heading-section">Thành viên ({uniqueUserIds.size})</h3>
          <button type="button" onClick={handleAddMember} disabled={loadingUsers || users.length === 0} className="btn btn-secondary btn-sm"><Plus aria-hidden="true" className="h-4 w-4" /> Thêm thành viên</button>
        </div>
        <div className="grid grid-cols-[1fr_9rem_2rem] items-center gap-2">
          <Select required aria-label="Trưởng nhóm" value={leaderUserId} onChange={(e) => setLeaderUserId(e.target.value)} disabled={loadingUsers || users.length === 0}
            placeholder={loadingUsers ? 'Đang tải tài khoản…' : 'Chưa có tài khoản thành viên nào'}>{userOptions}</Select>
          <Select aria-label="Vai trò của Trưởng nhóm" value={leaderRole} onChange={(e) => setLeaderRole(e.target.value as SeatRole)}>{roleOptions}</Select>
          <span />
          <p className="col-span-3 -mt-1 text-[13px] text-slate-600">Người ở dòng trên là Trưởng nhóm, quản lý thành viên và duyệt đề xuất.</p>
          {members.map((member, idx) => (
            <React.Fragment key={idx}>
              <Select aria-label={`Thành viên ${idx + 2}`} value={member.userId} onChange={(e) => handleMemberUserChange(idx, e.target.value)}>{userOptions}</Select>
              <Select aria-label={`Vai trò của thành viên ${idx + 2}`} value={member.role} onChange={(e) => handleMemberRoleChange(idx, e.target.value as SeatRole)}>{roleOptions}</Select>
              <button type="button" onClick={() => handleRemoveMember(idx)} title="Bỏ dòng này" aria-label={`Bỏ thành viên ${idx + 2}`} className="btn btn-ghost btn-sm btn-icon"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>
            </React.Fragment>
          ))}
        </div>
      </section>
    </Dialog>
  );
};
