import { initialsOf } from '../../utils/initials';
import React, { useEffect, useRef, useState } from 'react';
import {
  Building,
  ChevronDown,
  Check,
  PlusCircle,
  Users,
  Shield,
  LogOut,
  Library,
  FolderKanban,
  Youtube,
  Settings,
  X,
  Menu,
} from 'lucide-react';
import { AppView } from '../../services';
import { StemotionMark } from '../brand/StemotionLogo';

interface HeaderNavProps {
  currentRole: AppView;
  accountRole: import('../../types/stem').SystemRole;
  isLeader?: boolean;
  /** The signed-in user, so the shell shows who is actually logged in. */
  userName: string;
  userEmail: string;
  onLogout: () => void;
  onOpenProfile?: () => void;
  onRoleChange: (role: AppView) => void;
  groups: { id: string; name: string; department?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' }[];
  activeGroup: { id?: string; name: string; code: string };
  onSelectGroup: (workspaceId: string) => void;
  onOpenManageMembersModal?: () => void;
  onOpenYouTubeChannel?: () => void;
  onOpenCreateProjectModal: () => void;
  onCreateWorkspace?: () => void;
  onNavigateToDashboard?: () => void;
  isInStudio?: boolean;
  /** Library is a view, not a workspace role — keep the working role underneath. */
  isLibraryView?: boolean;
  /** Below the lg breakpoint the sidebar is a drawer; these open and close it. */
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onOpenMobile?: () => void;
  /** Studios need the full width: the sidebar is then a drawer at every size. */
  collapsed?: boolean;
}

export const roleLabel = (accountRole: string, currentRole: AppView, isLeader: boolean) =>
  (accountRole === 'ADMIN'
    ? 'Admin (Quản trị)'
    : currentRole === 'producer'
    ? 'Producer (Dựng Video)'
    : currentRole === 'writer'
    ? 'Writer (Biên kịch)'
    : currentRole === 'reviewer'
    ? 'Reviewer (Thẩm định)'
    : 'User (Chưa có vai trò workspace)') + (accountRole !== 'ADMIN' && isLeader ? ' • Trưởng nhóm' : '');

const navItem = (active: boolean) =>
  `w-full flex items-center gap-2.5 rounded-lg px-2.5 h-10 text-[15px] text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${
    active ? 'bg-brand-50 text-brand-900 font-medium [&>svg]:text-brand-600' : 'text-slate-600 hover:bg-[#EFF0F2] hover:text-slate-900'
  }`;

/**
 * The app's sidebar: product mark, workspace switcher, the screens, and the signed-in user.
 * A light grey column beside the white work area, as in the video platforms' shells.
 * (Named HeaderNav for history: it was a top header before the 2026-12 redesign.)
 */
export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentRole,
  accountRole,
  isLeader = false,
  userName,
  userEmail,
  onLogout,
  onOpenProfile,
  onRoleChange,
  groups,
  activeGroup,
  onSelectGroup,
  onOpenYouTubeChannel,
  onOpenManageMembersModal,
  onOpenCreateProjectModal,
  onCreateWorkspace,
  onNavigateToDashboard,
  isInStudio = false,
  isLibraryView = false,
  mobileOpen = false,
  onCloseMobile,
  onOpenMobile,
  collapsed = false,
}) => {
  const [isGroupDropdownOpen, setIsGroupDropdownOpen] = useState(false);
  /** BR-NEW-D: archived workspaces stay reachable, but are hidden from the list unless asked for. */
  const [showArchived, setShowArchived] = useState(false);
  const switcher = useRef<HTMLDivElement>(null);
  const isActiveGroup = (id: string) => (activeGroup.id ? activeGroup.id === id : activeGroup.code === id.slice(0, 6));
  const activeStatus = groups.find((g) => isActiveGroup(g.id))?.status;
  const visibleGroups = groups.filter((g) => showArchived || g.status !== 'ARCHIVED' || isActiveGroup(g.id));
  const hasArchived = groups.some((g) => g.status === 'ARCHIVED');

  const canManageMembers = accountRole === 'ADMIN';
  const onBoard = !isInStudio && !isLibraryView && currentRole !== 'admin';
  const onAdmin = currentRole === 'admin' && !isLibraryView;

  useEffect(() => {
    if (!isGroupDropdownOpen) return;
    const close = (event: MouseEvent) => {
      if (switcher.current && !switcher.current.contains(event.target as Node)) setIsGroupDropdownOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsGroupDropdownOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [isGroupDropdownOpen]);

  const go = (action?: () => void) => () => {
    onCloseMobile?.();
    action?.();
  };

  const railItem = (active: boolean) =>
    `grid h-11 w-11 place-items-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${
      active ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-[#EFF0F2] hover:text-slate-900'
    }`;

  return (
    <>
      {/* In a studio the sidebar is a drawer; this rail keeps the screens one click away on desktops. */}
      {collapsed && (
        <nav aria-label="Điều hướng nhanh" className="hidden lg:flex w-14 shrink-0 flex-col items-center gap-1 bg-frame border-r border-slate-200/70 pt-2">
          <button type="button" onClick={() => (mobileOpen ? onCloseMobile?.() : onOpenMobile?.())} aria-label="Mở menu" title="Mở menu" className={railItem(false)}>
            <Menu className="h-[22px] w-[22px]" />
          </button>
          {onNavigateToDashboard && (
            <button type="button" onClick={onNavigateToDashboard} aria-label="Kho kịch bản" title="Quay lại danh sách kịch bản của tổ" className={railItem(onBoard)}>
              <FolderKanban className="h-[22px] w-[22px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLibraryView ? onNavigateToDashboard?.() : onRoleChange('library'))}
            aria-label="Thư Viện Media"
            title="Kho học liệu & tư liệu dùng chung"
            className={railItem(isLibraryView)}
          >
            <Library className="h-[22px] w-[22px]" />
          </button>
          {onOpenManageMembersModal && (
            <button type="button" onClick={onOpenManageMembersModal} aria-label="Thành viên" title="Thành viên trong nhóm" className={railItem(false)}>
              <Users className="h-[22px] w-[22px]" />
            </button>
          )}
          {accountRole === 'ADMIN' && (
            <button type="button" onClick={() => onRoleChange('admin')} aria-label="Admin Portal" title="Trang quản trị hệ thống" className={railItem(onAdmin)}>
              <Shield className="h-[22px] w-[22px]" />
            </button>
          )}
        </nav>
      )}
      {mobileOpen && (
        <div className={`fixed inset-0 z-40 bg-slate-900/40 ${collapsed ? '' : 'lg:hidden'}`} onClick={onCloseMobile} aria-hidden="true" />
      )}
      <aside
        aria-label="Điều hướng chính"
        className={`fixed inset-y-0 left-0 z-50 w-[260px] shrink-0 flex flex-col bg-frame border-r border-slate-200/70 transition-transform duration-200 ${
          collapsed ? '' : 'lg:static lg:z-auto lg:translate-x-0'
        } ${mobileOpen ? 'translate-x-0 shadow-xl' : `-translate-x-full ${collapsed ? 'invisible' : 'max-lg:invisible'}`}`}
      >
        <div className="flex items-center justify-between px-4 h-14 shrink-0">
          <div
            onClick={go(onNavigateToDashboard)}
            className="flex items-center gap-2.5 cursor-pointer rounded-md"
            role="button"
            tabIndex={0}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); go(onNavigateToDashboard)(); } }}
            title="Về danh sách kịch bản & dự án"
          >
            <StemotionMark size={28} className="shrink-0" />
            <span className="font-semibold text-slate-900 text-lg tracking-tight">STEMotion</span>
          </div>
          {onCloseMobile && (
            <button type="button" onClick={onCloseMobile} aria-label="Đóng menu" className={`${collapsed ? '' : 'lg:hidden'} grid h-9 w-9 place-items-center rounded-md text-slate-600 hover:bg-[#EFF0F2]`}>
              <X className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>

        {/* WORKSPACE SELECTOR */}
        <div ref={switcher} className="relative px-3 pb-3 shrink-0">
          <button
            onClick={() => setIsGroupDropdownOpen(!isGroupDropdownOpen)}
            aria-expanded={isGroupDropdownOpen}
            className="w-full flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 text-left border border-slate-200 hover:border-slate-300 transition-colors"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700">
              <Building className="w-[18px] h-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-slate-900">{activeGroup.name}</span>
              <span className="flex items-center gap-1.5 text-[13px] text-slate-600">
                <span className="tabular-nums">{activeGroup.code}</span>
                {activeStatus && activeStatus !== 'ACTIVE' && (
                  <span className="rounded px-1 bg-amber-100 text-amber-800 font-medium">
                    {activeStatus === 'ARCHIVED' ? 'Đã lưu trữ' : 'Tạm ngưng'}
                  </span>
                )}
              </span>
            </span>
            <ChevronDown className="w-[18px] h-[18px] text-slate-400 shrink-0" />
          </button>

          {isGroupDropdownOpen && (
            <div className="absolute top-full left-3 right-3 mt-1 max-h-[calc(100vh-8rem)] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-1 z-50 text-[15px] animate-fade-in">
              <div className="px-2 pt-1 pb-0.5 text-[13px] text-slate-600 shrink-0">Không gian làm việc</div>
              <div className="space-y-0.5 overflow-y-auto max-h-64 min-h-0">
                {visibleGroups.map((group) => (
                  <button
                    key={group.id}
                    onClick={() => {
                      onSelectGroup(group.id);
                      setIsGroupDropdownOpen(false);
                      onCloseMobile?.();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-slate-50 text-left flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{group.name}</div>
                      <div className="text-[13px] text-slate-600 truncate">
                        {group.department}
                        {group.status && group.status !== 'ACTIVE' && (
                          <span className="ml-1 text-amber-700 font-medium">
                            · {group.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Tạm ngưng'}
                          </span>
                        )}
                      </div>
                    </div>
                    {isActiveGroup(group.id) && <Check className="w-[18px] h-[18px] text-brand-600 shrink-0" />}
                  </button>
                ))}
              </div>
              {hasArchived && (
                <label className="px-2 py-1 flex items-center gap-1.5 text-[13px] text-slate-600 cursor-pointer select-none shrink-0">
                  <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
                  <span>Hiện tổ đã lưu trữ</span>
                </label>
              )}
              <div className="pt-1 border-t border-slate-100 space-y-0.5 shrink-0">
                {accountRole === 'ADMIN' && onCreateWorkspace && (
                  <button
                    onClick={() => {
                      setIsGroupDropdownOpen(false);
                      onCloseMobile?.();
                      onCreateWorkspace();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2 text-slate-800"
                  >
                    <PlusCircle className="w-[18px] h-[18px] text-slate-600" />
                    <span>+ Tạo Không Gian Làm Việc Mới</span>
                  </button>
                )}
                {currentRole === 'writer' && (
                  <button
                    onClick={() => {
                      setIsGroupDropdownOpen(false);
                      onCloseMobile?.();
                      onOpenCreateProjectModal();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2 text-slate-800 cursor-pointer"
                  >
                    <PlusCircle className="w-[18px] h-[18px] text-slate-600" />
                    <span>+ Tạo Dự Án Kịch Bản Mới</span>
                  </button>
                )}
                {onOpenManageMembersModal && (
                  <button
                    onClick={() => {
                      setIsGroupDropdownOpen(false);
                      onCloseMobile?.();
                      onOpenManageMembersModal();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2 text-slate-800 cursor-pointer"
                  >
                    <Users className="w-[18px] h-[18px] text-slate-600" />
                    <span>{canManageMembers ? 'Quản lý thành viên nhóm...' : 'Xem thành viên nhóm...'}</span>
                  </button>
                )}
                {onOpenYouTubeChannel && (
                  <button
                    onClick={() => {
                      setIsGroupDropdownOpen(false);
                      onCloseMobile?.();
                      onOpenYouTubeChannel();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2 text-slate-800 cursor-pointer"
                  >
                    <Youtube className="w-[18px] h-[18px] text-slate-600" />
                    <span>Kênh YouTube...</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 space-y-5">
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[13px] text-slate-600">Sản xuất</p>
            {onNavigateToDashboard && (
              <button
                onClick={go(onNavigateToDashboard)}
                title="Quay lại danh sách kịch bản của tổ"
                aria-current={onBoard ? 'page' : undefined}
                className={navItem(onBoard)}
              >
                <FolderKanban className="w-[18px] h-[18px] text-slate-600" />
                <span>Kho kịch bản</span>
              </button>
            )}
            <button
              onClick={go(() => (isLibraryView ? onNavigateToDashboard?.() : onRoleChange('library')))}
              title={isLibraryView ? 'Quay lại kho kịch bản' : 'Kho học liệu & tư liệu dùng chung'}
              aria-current={isLibraryView ? 'page' : undefined}
              className={navItem(isLibraryView)}
            >
              <Library className="w-[18px] h-[18px] text-slate-600" />
              <span>Thư Viện Media</span>
            </button>
            {onOpenManageMembersModal && (
              <button
                onClick={go(onOpenManageMembersModal)}
                title={canManageMembers ? 'Quản lý thành viên trong nhóm này' : 'Xem danh sách thành viên trong nhóm này'}
                className={navItem(false)}
              >
                <Users className="w-[18px] h-[18px] text-slate-600" />
                <span>Thành viên</span>
              </button>
            )}
          </div>

          {accountRole === 'ADMIN' && (
            <div className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[13px] text-slate-600">Quản trị</p>
              <button
                onClick={go(() => onRoleChange('admin'))}
                title="Trang quản trị hệ thống"
                aria-current={onAdmin ? 'page' : undefined}
                className={navItem(onAdmin)}
              >
                <Shield className="w-[18px] h-[18px] text-slate-600" />
                <span>Admin Portal</span>
              </button>
            </div>
          )}
        </nav>

        {/* User Profile */}
        <div className="shrink-0 p-3 space-y-2">
          <p className="px-2.5 text-[13px] text-slate-600">
            Vai trò: <span className="text-slate-800 font-medium">{roleLabel(accountRole, currentRole, isLeader)}</span>
          </p>
          <div className="flex items-center gap-2.5 rounded-lg bg-white border border-slate-200 p-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800 text-[13px] font-semibold">
              {initialsOf(userName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-slate-900 leading-tight">{userName}</div>
              <div className="truncate text-[13px] text-slate-600">{userEmail}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={go(onOpenProfile)}
              className="flex items-center justify-center gap-1.5 whitespace-nowrap h-9 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-[#EFF0F2]"
            >
              <Settings className="w-4 h-4" />
              Cài đặt hồ sơ
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Đăng xuất khỏi STEMotion"
              className="flex items-center justify-center gap-1.5 whitespace-nowrap h-9 rounded-lg text-[13px] font-medium text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
