import React, { useState } from 'react';
import { Archive, Building, FolderKanban, Library, Menu as MenuIcon, PlusCircle, Shield, Users, X, Youtube } from 'lucide-react';
import { AppView } from '../../services';
import { roleLabel } from './roleLabel';
import { StemotionMark } from '../brand/StemotionLogo';
import { WORKSPACE_STATUS_LABELS } from '../../services/workspaceService';
import { Chevron } from '../ui/Chevron';
import { Menu } from '../ui/Menu';

interface HeaderNavProps {
  currentRole: AppView;
  accountRole: import('../../types/stem').SystemRole;
  isLeader?: boolean;
  onRoleChange: (role: AppView) => void;
  groups: { id: string; name: string; department?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' }[];
  /** Its name is empty until the first load has answered. */
  activeGroup: { id?: string; name: string; code: string };
  /** A person outside every workspace has nothing to open here. */
  hasNoWorkspace?: boolean;
  onSelectGroup: (workspaceId: string) => void;
  onOpenManageMembersModal?: () => void;
  onOpenYouTubeChannel?: () => void;
  onOpenCreateProjectModal?: () => void;
  onCreateWorkspace?: () => void;
  onNavigateToDashboard?: () => void;
  isInStudio?: boolean;
  /** Library is a view, not a workspace role — keep the working role underneath. */
  isLibraryView?: boolean;
  /** Members is a full-page workspace view, not a workspace role. */
  isMembersView?: boolean;
  /** True while workspace & role details are still loading from the server. */
  isBootstrapping?: boolean;
  /** Below the lg breakpoint the sidebar is a drawer; these open and close it. */
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onOpenMobile?: () => void;
  /** Studios need the full width: the sidebar is then a drawer at every size. */
  collapsed?: boolean;
}

const navItem = (active: boolean) =>
  `w-full flex items-center gap-2.5 rounded-lg px-2.5 h-10 text-[15px] text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${
    active ? 'bg-brand-50 text-brand-900 font-medium [&>svg]:text-brand-600' : 'text-slate-600 hover:bg-[#EFF0F2] hover:text-slate-900'
  }`;

/**
 * The app's sidebar: product mark, workspace switcher, the screens, and the signed-in user.
 * (Named HeaderNav for history: it was a top header before the 2026-12 redesign.)
 */
export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentRole,
  accountRole,
  isLeader = false,
  onRoleChange,
  groups,
  activeGroup,
  hasNoWorkspace = false,
  onSelectGroup,
  onOpenYouTubeChannel,
  onOpenManageMembersModal,
  onOpenCreateProjectModal,
  onCreateWorkspace,
  onNavigateToDashboard,
  isInStudio = false,
  isLibraryView = false,
  isMembersView = false,
  isBootstrapping = false,
  mobileOpen = false,
  onCloseMobile,
  onOpenMobile,
  collapsed = false,
}) => {
  /** BR-NEW-D: archived workspaces stay reachable, but are hidden from the list unless asked for. */
  const [showArchived, setShowArchived] = useState(false);
  const isActiveGroup = (id: string) => (activeGroup.id ? activeGroup.id === id : activeGroup.code === id.slice(0, 6));
  const activeStatus = groups.find((g) => isActiveGroup(g.id))?.status;
  const visibleGroups = groups.filter((g) => showArchived || g.status !== 'ARCHIVED' || isActiveGroup(g.id));
  const hasArchived = groups.some((g) => g.status === 'ARCHIVED');

  /** The workspace's Leader manages its members (the member view checks it again). */
  const canManageMembers = isLeader;
  const onBoard = !isInStudio && !isLibraryView && !isMembersView && currentRole !== 'admin';
  const onAdmin = currentRole === 'admin' && !isLibraryView && !isMembersView;

  const loading = !activeGroup.name;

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
            <MenuIcon className="h-[22px] w-[22px]" />
          </button>
          {onNavigateToDashboard && (
            <button type="button" onClick={onNavigateToDashboard} aria-label="Kho kịch bản" title="Danh sách kịch bản của không gian làm việc" className={railItem(onBoard)}>
              <FolderKanban className="h-[22px] w-[22px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLibraryView ? onNavigateToDashboard?.() : onRoleChange('library'))}
            aria-label="Thư viện video"
            title="Video đã xuất bản"
            className={railItem(isLibraryView)}
          >
            <Library className="h-[22px] w-[22px]" />
          </button>
          {onOpenManageMembersModal && (
            <button type="button" onClick={onOpenManageMembersModal} aria-label="Thành viên" aria-current={isMembersView ? 'page' : undefined} title="Thành viên của không gian làm việc" className={railItem(isMembersView)}>
              <Users className="h-[22px] w-[22px]" />
            </button>
          )}
          {accountRole === 'ADMIN' && (
            <button type="button" onClick={() => onRoleChange('admin')} aria-label="Quản trị hệ thống" title="Trang quản trị hệ thống" className={railItem(onAdmin)}>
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
        className={`fixed inset-y-0 left-0 z-50 w-[248px] shrink-0 flex flex-col bg-frame border-r border-slate-200/70 transition-transform duration-200 ${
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
            title="Về kho kịch bản"
          >
            <StemotionMark size={28} className="shrink-0" />
            <span className="font-semibold text-slate-900 text-lg">STEMotion</span>
          </div>
          {onCloseMobile && (
            <button type="button" onClick={onCloseMobile} aria-label="Đóng menu" className={`btn btn-ghost btn-sm btn-icon ${collapsed ? '' : 'lg:hidden'}`}>
              <X className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>

        {/* The workspace everything below belongs to, and the list to change it. */}
        <div className="shrink-0 px-3 pb-3">
          {loading ? <div aria-hidden="true" className="h-[62px] animate-pulse rounded-lg border border-slate-200 bg-white" /> : (
            <Menu
              label={`Không gian làm việc: ${activeGroup.name}`}
              align="start"
              triggerClassName="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-left transition-colors hover:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              trigger={(open) => <>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-600 text-white"><Building aria-hidden="true" className="h-[18px] w-[18px]" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-brand-700">Không gian làm việc</span>
                  <span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-slate-900">{activeGroup.name}</span>
                  {activeStatus && activeStatus !== 'ACTIVE' && <span className="badge badge-warn mt-1">{WORKSPACE_STATUS_LABELS[activeStatus]}</span>}
                </span>
                <Chevron open={open} />
              </>}
              items={[
                groups.length > 0 && { heading: 'Không gian làm việc' },
                ...visibleGroups.map((group) => ({
                  id: group.id,
                  label: group.name,
                  hint: [group.department, group.status && group.status !== 'ACTIVE' ? WORKSPACE_STATUS_LABELS[group.status] : ''].filter(Boolean).join(' · ') || undefined,
                  current: isActiveGroup(group.id),
                  onSelect: go(() => { if (!isActiveGroup(group.id)) onSelectGroup(group.id); }),
                })),
                hasArchived && { label: showArchived ? 'Ẩn không gian đã lưu trữ' : 'Hiện cả không gian đã lưu trữ', icon: Archive, keepOpen: true, onSelect: () => setShowArchived((v) => !v) },
                { heading: 'Thao tác' },
                accountRole === 'ADMIN' && onCreateWorkspace && { label: 'Tạo không gian làm việc', icon: PlusCircle, onSelect: go(onCreateWorkspace) },
                currentRole === 'writer' && onOpenCreateProjectModal && { label: 'Tạo kịch bản mới', icon: PlusCircle, onSelect: go(onOpenCreateProjectModal) },
                onOpenManageMembersModal && { label: canManageMembers ? 'Quản lý thành viên' : 'Xem thành viên', icon: Users, onSelect: go(onOpenManageMembersModal) },
                onOpenYouTubeChannel && { label: 'Kênh YouTube', icon: Youtube, onSelect: go(onOpenYouTubeChannel) },
              ]}
            />
          )}
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 space-y-5">
          {!hasNoWorkspace && <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[13px] text-slate-600">Sản xuất</p>
            {onNavigateToDashboard && (
              <button
                onClick={go(onNavigateToDashboard)}
                title="Danh sách kịch bản của không gian làm việc"
                aria-current={onBoard ? 'page' : undefined}
                className={navItem(onBoard)}
              >
                <FolderKanban className="w-[18px] h-[18px] text-slate-600" />
                <span>Kho kịch bản</span>
              </button>
            )}
            <button
              onClick={go(() => (isLibraryView ? onNavigateToDashboard?.() : onRoleChange('library')))}
              title="Video đã xuất bản"
              aria-current={isLibraryView ? 'page' : undefined}
              className={navItem(isLibraryView)}
            >
              <Library className="w-[18px] h-[18px] text-slate-600" />
              <span>Thư viện video</span>
            </button>
            {onOpenManageMembersModal && (
              <button
                onClick={go(onOpenManageMembersModal)}
                title="Thành viên của không gian làm việc"
                aria-current={isMembersView ? 'page' : undefined}
                className={navItem(isMembersView)}
              >
                <Users className="w-[18px] h-[18px] text-slate-600" />
                <span>Thành viên</span>
              </button>
            )}
          </div>}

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
                <span>Quản trị hệ thống</span>
              </button>
            </div>
          )}
        </nav>

        {/* The working role; the account itself (profile, sign-out) is in the top bar's menu. */}
        {!loading && (
          <div className="shrink-0 p-3">
            {isBootstrapping && accountRole !== 'ADMIN' && currentRole === 'dashboard' ? (
              <div aria-hidden="true" className="h-[38px] animate-pulse rounded-lg border border-slate-200 bg-white" />
            ) : (
              <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-600">
                Vai trò: <span className="font-semibold text-slate-900">{roleLabel(accountRole, currentRole, isLeader)}</span>
              </p>
            )}
          </div>
        )}
      </aside>
    </>
  );
};
