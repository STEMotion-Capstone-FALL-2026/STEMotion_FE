import React, { useState } from 'react';
import { Archive, Building2, Lock, PauseCircle, PlayCircle, Plus, Trash2, Unlock, UserPlus, Users } from 'lucide-react';
import { initialsOf } from '../../../utils/initials';
import { workspaceService, WorkspaceSummary } from '../../../services/workspaceService';
import type { WorkspaceStatus } from '../../../types/stem';
import { SystemUserRole } from '../../../services/adminService';
import { roleName } from '../../../lib/roles';
import { ACCOUNT_STATUS, WORKSPACE_STATUS } from '../../../lib/status';
import { CreateWorkspaceModal } from '../../modals/CreateWorkspaceModal';
import { Menu } from '../../ui/Menu';
import { Notice } from '../../ui/Notice';
import { Select } from '../../ui/Select';
import { SortHeader } from '../../ui/SortHeader';
import { Empty, Loading } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';
import { AccountProvisionForm } from './AccountProvisionForm';
import { TablePagination } from './TablePagination';
import type { AdminPortalState } from './useAdminPortal';

interface AdminUsersTabProps {
  portal: AdminPortalState;
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

const STATUS_ACTIONS: Record<WorkspaceStatus, { label: string; icon: typeof Archive }> = {
  ACTIVE: { label: 'Kích hoạt lại', icon: PlayCircle },
  INACTIVE: { label: 'Tạm ngưng', icon: PauseCircle },
  ARCHIVED: { label: 'Lưu trữ', icon: Archive },
};

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({ portal, onOpenManageMembersModal, onWorkspaceCreated }) => {
  const {
    members, workspaceList, currentWorkspaceId, loadingUsers, userSearch, setUserSearch, roleFilter, setRoleFilter,
    userSortField, userSortOrder, userPage, setUserPage, userPageSize, setUserPageSize, filteredUsers, sortedUsers,
    totalUserPages, paginatedUsers, handleUserSort, loadUsersAndMembers, handleSwitchWorkspace, handleRoleChange,
    handleChangeWorkspaceStatus, statusChange, setStatusChange, showArchivedWorkspaces, setShowArchivedWorkspaces,
    handleStatusToggle, isSelf, handleDeleteUser,
  } = portal;
  const [dialog, setDialog] = useState<'account' | 'workspace' | null>(null);

  const sortable = (field: Parameters<typeof handleUserSort>[0], label: string) => (
    <SortHeader active={userSortField === field} order={userSortOrder} onSort={() => handleUserSort(field)}>{label}</SortHeader>
  );

  const workspace = workspaceList.find((w) => w.id === currentWorkspaceId);
  const status: WorkspaceStatus = workspace?.status ?? 'ACTIVE';
  // BR-NEW-D: lifecycle instead of deletion.
  const targets: WorkspaceStatus[] = status === 'ACTIVE' ? ['INACTIVE', 'ARCHIVED'] : status === 'INACTIVE' ? ['ACTIVE', 'ARCHIVED'] : ['ACTIVE'];
  const reasonNeeded = statusChange != null && !(status === 'INACTIVE' && statusChange.to === 'ACTIVE');

  return (
    <div className="space-y-6">
      <section aria-label="Tài khoản" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="heading-section mr-auto">Tài khoản</h2>
          <input type="search" aria-label="Tìm tài khoản" placeholder="Tìm theo tên, tài khoản hoặc Gmail" value={userSearch}
            onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }} className="field w-72 max-w-full" />
          <Select aria-label="Lọc theo loại tài khoản" className="w-48" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setUserPage(1); }}>
            <option value="ALL">Mọi loại tài khoản</option>
            <option value="USER">{roleName('USER')}</option>
            <option value="ADMIN">{roleName('ADMIN')}</option>
          </Select>
          <button type="button" onClick={() => setDialog('account')} className="btn btn-primary"><UserPlus aria-hidden="true" className="h-4 w-4" /> Cấp tài khoản</button>
        </div>

        {loadingUsers ? <Loading what="danh sách tài khoản" />
          : filteredUsers.length === 0 ? <Empty title="Không tìm thấy tài khoản phù hợp." />
          : (
            <>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      {sortable('name', 'Người dùng')}
                      {sortable('role', 'Loại tài khoản')}
                      {sortable('status', 'Trạng thái')}
                      <th className="text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedUsers.map((u) => {
                      const identifier = u.username || u.googleEmail || u.email || u.id;
                      const active = u.status === 'ACTIVE';
                      const self = isSelf(u);
                      return (
                        <tr key={u.id}>
                          <td>
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[13px] font-bold text-slate-700">{initialsOf(u.fullName)}</span>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900">{u.fullName}</div>
                                <div className="break-all text-[13px] text-slate-600">{identifier}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Select size="sm" className="w-40" aria-label={`Loại tài khoản của ${u.fullName}`} value={u.systemRole} onChange={(e) => void handleRoleChange(u, e.target.value as SystemUserRole)}>
                              <option value="USER">{roleName('USER')}</option>
                              <option value="ADMIN">{roleName('ADMIN')}</option>
                            </Select>
                          </td>
                          <td><StatusBadge status={ACCOUNT_STATUS[active ? 'ACTIVE' : 'INACTIVE']} /></td>
                          <td className="text-right">
                            <Menu label={`Thao tác với ${u.fullName}`} items={[
                              { label: active ? 'Khóa tài khoản' : 'Mở khóa tài khoản', icon: active ? Lock : Unlock, disabled: self && active, hint: self && active ? 'Đây là tài khoản bạn đang đăng nhập' : undefined, onSelect: () => void handleStatusToggle(u) },
                              { label: 'Xóa tài khoản', icon: Trash2, danger: true, disabled: self, hint: self ? 'Không xóa được tài khoản bạn đang đăng nhập' : undefined, onSelect: () => void handleDeleteUser(u) },
                            ]} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <TablePagination currentPage={userPage} totalPages={totalUserPages} totalItems={sortedUsers.length} pageSize={userPageSize}
                onPageChange={setUserPage} onPageSizeChange={setUserPageSize} pageSizeOptions={[5, 8, 15, 30]} />
            </>
          )}
      </section>

      <section aria-label="Không gian làm việc" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="heading-section mr-auto">Không gian làm việc</h2>
          <label className="check-row mr-2">
            <input type="checkbox" className="check" checked={showArchivedWorkspaces} onChange={(e) => setShowArchivedWorkspaces(e.target.checked)} />
            Hiện cả nơi đã lưu trữ
          </label>
          <button type="button" onClick={() => setDialog('workspace')} className="btn btn-secondary"><Plus aria-hidden="true" className="h-4 w-4" /> Tạo không gian làm việc</button>
        </div>

        {workspaceList.length === 0 ? <Empty title="Chưa có không gian làm việc nào." /> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Không gian làm việc đang xem" className="min-w-0 flex-1 basis-72" value={currentWorkspaceId} onChange={(e) => void handleSwitchWorkspace(e.target.value)}
                icon={<Building2 aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />}>
                {workspaceList
                  .filter((ws) => showArchivedWorkspaces || ws.status !== 'ARCHIVED' || ws.id === currentWorkspaceId)
                  .map((ws) => (
                    <option key={ws.id} value={ws.id} data-hint={[ws.department, ws.status && ws.status !== 'ACTIVE' && WORKSPACE_STATUS[ws.status].label].filter(Boolean).join(' · ')}>{ws.name}</option>
                  ))}
              </Select>
              {workspace && <StatusBadge status={WORKSPACE_STATUS[status]} title={workspace.statusReason ? `Lý do: ${workspace.statusReason}` : undefined} />}
              <button type="button" onClick={onOpenManageMembersModal} className="btn btn-secondary"><Users aria-hidden="true" className="h-4 w-4" /> Xem thành viên</button>
              {workspace && <Menu label="Đổi trạng thái không gian làm việc" items={targets.map((to) => ({ ...STATUS_ACTIONS[to], danger: to === 'ARCHIVED', onSelect: () => setStatusChange({ to, reason: '' }) }))} />}
            </div>
            {workspace && status !== 'ACTIVE' && (
              <Notice tone="warn">Chỉ xem được: không tạo, sửa, duyệt, kết xuất hay xuất bản được ở đây.{workspace.statusReason ? ` Lý do: ${workspace.statusReason}` : ''}</Notice>
            )}
            {statusChange && (
              <div className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="min-w-0 flex-1 basis-60">
                  <span className={`field-label ${reasonNeeded ? 'field-required' : ''}`}>Lý do {STATUS_ACTIONS[statusChange.to].label.toLowerCase()}</span>
                  <input aria-label="Lý do đổi trạng thái" value={statusChange.reason} onChange={(e) => setStatusChange({ ...statusChange, reason: e.target.value })} className="field" />
                </label>
                <button type="button" onClick={() => setStatusChange(null)} className="btn btn-secondary">Hủy</button>
                <button type="button" disabled={reasonNeeded && !statusChange.reason.trim()} onClick={() => void handleChangeWorkspaceStatus()}
                  className={`btn ${statusChange.to === 'ACTIVE' ? 'btn-primary' : 'btn-danger-solid'}`}>{STATUS_ACTIONS[statusChange.to].label}</button>
              </div>
            )}
            <ul aria-label="Thành viên" className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 py-2">
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[13px] font-bold text-slate-700">{initialsOf(m.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900">{m.name}</div>
                    <div className="break-all text-[13px] text-slate-600">{m.username || m.googleEmail || m.email || m.id}</div>
                  </div>
                  {m.isLeader && <span className="badge badge-warn">Trưởng nhóm</span>}
                  <span className="badge badge-brand">{roleName(m.role)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {dialog === 'account' && (
        <AccountProvisionForm onCancel={() => setDialog(null)} onUserCreated={() => { setDialog(null); void loadUsersAndMembers(); }} />
      )}
      <CreateWorkspaceModal isOpen={dialog === 'workspace'} onClose={() => setDialog(null)} onWorkspaceCreated={(created) => {
        workspaceService.setActiveWorkspaceId(created.id);
        void loadUsersAndMembers();
        onWorkspaceCreated?.(created);
      }} />
    </div>
  );
};
