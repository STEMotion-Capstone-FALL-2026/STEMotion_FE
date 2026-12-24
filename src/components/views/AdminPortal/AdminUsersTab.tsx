import React, { useState } from 'react';
import {
  Trash2,
  UserPlus,
  ShieldCheck,
  Building2,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  X,
} from 'lucide-react';
import { initialsOf } from '../../../utils/initials';
import { workspaceService, WorkspaceSummary, WORKSPACE_STATUS_LABELS } from '../../../services/workspaceService';
import type { WorkspaceStatus } from '../../../types/stem';
import { SystemUserRole } from '../../../services/adminService';
import { AccountProvisionForm } from './AccountProvisionForm';
import { CreateWorkspaceForm } from './CreateWorkspaceForm';
import { TablePagination } from './TablePagination';
import { ROLE_LABELS } from './adminConstants';
import type { AdminPortalState } from './useAdminPortal';

interface AdminUsersTabProps {
  portal: AdminPortalState;
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  portal,
  onOpenManageMembersModal,
  onWorkspaceCreated,
}) => {
  const {
    members,
    workspaceList,
    currentWorkspaceId,
    loadingUsers,
    userSearch,
    setUserSearch,
    roleFilter,
    setRoleFilter,
    assignmentRoles,
    setAssignmentRoles,
    userSortField,
    userSortOrder,
    userPage,
    setUserPage,
    userPageSize,
    setUserPageSize,
    filteredUsers,
    sortedUsers,
    totalUserPages,
    paginatedUsers,
    handleUserSort,
    loadUsersAndMembers,
    handleSwitchWorkspace,
    handleRoleChange,
    handleQuickAddToWorkspace,
    handleChangeWorkspaceStatus,
    statusChange,
    setStatusChange,
    showArchivedWorkspaces,
    setShowArchivedWorkspaces,
    handleRemoveWorkspaceMember,
    handleStatusToggle,
    isSelf,
    handleDeleteUser,
  } = portal;

  const [showProvisionModal, setShowProvisionModal] = useState(false);

  return (
    <div className="space-y-6">
      {/* Full-width System Users RBAC Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-[18px] h-[18px] text-rose-600" />
              <span>Quản lý Tài khoản &amp; Phân quyền Hệ thống</span>
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Quản lý loại tài khoản (Thành viên / Quản trị viên), gán vào Không gian làm việc, khóa hoặc xóa tài khoản. Vai trò Writer / Reviewer / Producer được gán riêng trong từng nhóm.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <input
              type="text"
              placeholder="Tìm theo tên, tài khoản hoặc Gmail..."
              value={userSearch}
              onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
              className="w-64 border border-slate-200 rounded-xl px-3 py-1.5 text-[13px] focus:outline-none focus:border-brand-500"
            />
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setUserPage(1); }}
              className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold bg-slate-50"
            >
              <option value="ALL">Tất cả loại tài khoản</option>
              <option value="USER">Thành viên</option>
              <option value="ADMIN">Quản trị viên</option>
            </select>
            <button
              type="button"
              onClick={() => setShowProvisionModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Cấp tài khoản</span>
            </button>
          </div>
        </div>

        {loadingUsers ? (
          <p className="text-[13px] text-slate-400 py-6">Đang tải danh sách tài khoản hệ thống...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="text-[13px] text-slate-400 py-6">Không tìm thấy người dùng phù hợp.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => handleUserSort('name')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Người dùng</span>
                        {userSortField === 'name' ? (
                          userSortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleUserSort('role')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Vai trò hệ thống</span>
                        {userSortField === 'role' ? (
                          userSortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Không gian làm việc hiện tại</th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleUserSort('status')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Trạng thái</span>
                        {userSortField === 'status' ? (
                          userSortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 pl-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((u) => {
                    const roleInfo = ROLE_LABELS[u.systemRole] || ROLE_LABELS.USER;
                    const isInWorkspace = members.some((m) => m.userId === u.id);
                    const accountIdentifier = u.username || u.googleEmail || u.email || u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center text-[13px] font-bold shrink-0">
                              {initialsOf(u.fullName)}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate max-w-[240px]">{u.fullName}</div>
                              <div
                                className="text-[13px] font-mono text-slate-400 truncate max-w-[260px]"
                                title={accountIdentifier}
                              >
                                {accountIdentifier}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={u.systemRole}
                            onChange={(e) => void handleRoleChange(u, e.target.value as SystemUserRole)}
                            className={`px-2.5 py-1 rounded-lg text-[13px] font-bold border cursor-pointer ${roleInfo.badge}`}
                          >
                            <option value="USER">Thành viên</option>
                            <option value="ADMIN">Quản trị viên</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          {u.systemRole === 'ADMIN' ? (
                            <span className="text-[13px] text-slate-400 font-medium">Toàn hệ thống</span>
                          ) : isInWorkspace ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-brand-50 text-brand-700 border border-brand-200 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Đã trong Nhóm</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <select
                                aria-label={`Vai trò trong tổ của ${u.fullName}`}
                                value={assignmentRoles[u.id] || ''}
                                onChange={(e) =>
                                  setAssignmentRoles((prev) => ({
                                    ...prev,
                                    [u.id]: e.target.value as 'writer' | 'reviewer' | 'producer',
                                  }))
                                }
                                className="border border-slate-200 rounded-lg px-2 py-1 text-[13px] bg-white"
                              >
                                <option value="" disabled>Chọn vai trò trong tổ</option>
                                <option value="writer">Writer</option>
                                <option value="reviewer">Reviewer</option>
                                <option value="producer">Producer</option>
                              </select>
                              <button
                                disabled={!assignmentRoles[u.id] || u.status !== 'ACTIVE'}
                                onClick={() => void handleQuickAddToWorkspace(u)}
                                className="px-2.5 py-1 rounded-lg text-[13px] font-bold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 disabled:opacity-50 transition whitespace-nowrap cursor-pointer"
                              >
                                + Thêm vào Nhóm
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => void handleStatusToggle(u)}
                            disabled={isSelf(u) && u.status === 'ACTIVE'}
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                            title={isSelf(u) ? 'Đây là tài khoản bạn đang đăng nhập' : 'Bấm để khóa hoặc mở khóa tài khoản'}
                          >
                            {u.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}
                          </button>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            onClick={() => void handleDeleteUser(u)}
                            disabled={isSelf(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-400 disabled:hover:bg-transparent"
                            title={isSelf(u) ? 'Không thể xóa tài khoản bạn đang đăng nhập' : 'Xóa tài khoản'}
                          >
                            <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              currentPage={userPage}
              totalPages={totalUserPages}
              totalItems={sortedUsers.length}
              pageSize={userPageSize}
              onPageChange={setUserPage}
              onPageSizeChange={setUserPageSize}
              pageSizeOptions={[5, 8, 15, 30]}
            />
          </>
        )}
      </div>

      {/* Workspace Management Row (2 balanced columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <CreateWorkspaceForm
            onWorkspaceCreated={(workspace) => {
              workspaceService.setActiveWorkspaceId(workspace.id);
              void loadUsersAndMembers();
              onWorkspaceCreated?.(workspace);
            }}
          />
        </div>

        {/* Workspace Members & Lifecycle Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">
                Không gian làm việc &amp; Thành viên ({members.length})
              </h2>
              <p className="text-[13px] text-slate-500">
                Danh sách thành viên và trạng thái của Không gian làm việc hiện tại
              </p>
            </div>
            <button
              onClick={onOpenManageMembersModal}
              className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[13px] font-bold text-rose-600 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap"
            >
              + Thêm vào Nhóm
            </button>
          </div>

          {/* Workspace Switcher Selector */}
          {workspaceList.length > 0 && (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <Building2 className="w-[18px] h-[18px] text-brand-600 shrink-0" />
                <span className="text-[13px] font-semibold text-slate-700 shrink-0">Nhóm:</span>
                <div className="relative inline-flex items-center">
                  <select
                    value={currentWorkspaceId}
                    onChange={(e) => void handleSwitchWorkspace(e.target.value)}
                    className="text-[13px] font-bold text-brand-700 bg-white border border-slate-300 rounded-lg pl-2.5 pr-7 py-1 focus:ring-2 focus:ring-brand-500 focus:outline-hidden cursor-pointer truncate max-w-[280px] appearance-none"
                  >
                    {workspaceList
                      .filter((ws) => showArchivedWorkspaces || ws.status !== 'ARCHIVED' || ws.id === currentWorkspaceId)
                      .map((ws) => (
                        <option key={ws.id} value={ws.id}>
                          {ws.name} {ws.department ? `(${ws.department})` : ''}
                          {ws.status && ws.status !== 'ACTIVE' ? ` · ${WORKSPACE_STATUS_LABELS[ws.status]}` : ''}
                        </option>
                      ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2 pointer-events-none" />
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-brand-100 text-brand-700 font-semibold shrink-0">
                  {currentWorkspaceId.slice(0, 6)}
                </span>
              </div>
            </div>
          )}

          {workspaceList.length > 0 && (() => {
            // BR-NEW-D: lifecycle instead of deletion.
            const curWs = workspaceList.find((w) => w.id === currentWorkspaceId);
            if (!curWs) return null;
            const status: WorkspaceStatus = curWs.status ?? 'ACTIVE';
            const targets: WorkspaceStatus[] =
              status === 'ACTIVE' ? ['INACTIVE', 'ARCHIVED'] : status === 'INACTIVE' ? ['ACTIVE', 'ARCHIVED'] : ['ACTIVE'];
            const actionLabel: Record<WorkspaceStatus, string> = { ACTIVE: 'Kích hoạt lại', INACTIVE: 'Tạm ngưng', ARCHIVED: 'Lưu trữ' };
            const reasonNeeded = statusChange != null && !(status === 'INACTIVE' && statusChange.to === 'ACTIVE');
            return (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold text-xs border ${
                      status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : status === 'INACTIVE'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-slate-200 text-slate-600 border-slate-300'
                    }`}
                    title={curWs.statusReason ? `Lý do: ${curWs.statusReason}` : undefined}
                  >
                    {WORKSPACE_STATUS_LABELS[status]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {targets.map((to) => (
                      <button
                        key={to}
                        type="button"
                        onClick={() => setStatusChange({ to, reason: '' })}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {actionLabel[to]}
                      </button>
                    ))}
                  </div>
                </div>
                {status !== 'ACTIVE' && (
                  <p className="text-slate-500 text-[13px]">Chỉ xem: không tạo, sửa, duyệt, kết xuất hay xuất bản được trong nhóm này.</p>
                )}
                {statusChange && (
                  <div className="flex items-center gap-1.5">
                    <input
                      aria-label="Lý do đổi trạng thái"
                      value={statusChange.reason}
                      onChange={(e) => setStatusChange({ ...statusChange, reason: e.target.value })}
                      placeholder={reasonNeeded ? 'Lý do (bắt buộc)' : 'Lý do (không bắt buộc)'}
                      className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1 bg-white"
                    />
                    <button
                      type="button"
                      disabled={reasonNeeded && !statusChange.reason.trim()}
                      onClick={() => void handleChangeWorkspaceStatus()}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Xác nhận: {actionLabel[statusChange.to]}
                    </button>
                    <button type="button" onClick={() => setStatusChange(null)} className="px-2 py-1 text-slate-500 underline cursor-pointer">
                      Huỷ
                    </button>
                  </div>
                )}
                <label className="flex items-center gap-1.5 text-[13px] text-slate-500 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showArchivedWorkspaces}
                    onChange={(e) => setShowArchivedWorkspaces(e.target.checked)}
                  />
                  <span>Hiện nhóm đã lưu trữ trong danh sách</span>
                </label>
              </div>
            );
          })()}

          <div className="divide-y divide-slate-100 text-[13px] max-h-80 overflow-y-auto">
            {members.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                    {initialsOf(m.name)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">{m.name}</div>
                    <div className="text-slate-400 font-mono text-xs truncate">{m.username || m.googleEmail || m.email || m.id}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {m.isLeader && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-xs border border-amber-200">
                      Trưởng nhóm
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 font-bold text-xs border border-brand-200">
                    {m.role}
                  </span>
                  <button
                    onClick={() => void handleRemoveWorkspaceMember(m)}
                    title="Xóa khỏi Nhóm này"
                    className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: Cấp tài khoản hệ thống */}
      {showProvisionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cấp tài khoản hệ thống"
          onClick={() => setShowProvisionModal(false)}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowProvisionModal(false)}
              aria-label="Đóng"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
            <AccountProvisionForm
              inModal
              onCancel={() => setShowProvisionModal(false)}
              onUserCreated={() => {
                setShowProvisionModal(false);
                void loadUsersAndMembers();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
