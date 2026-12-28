import { ChevronRight, LogOut, Menu as MenuIcon, Plus, Settings } from 'lucide-react';
import { Menu } from '../ui/Menu';
import { NotificationBell } from './NotificationBell';
import type { AppNotification } from '../../services/notificationService';
import { initialsOf } from '../../utils/initials';

interface AppTopBarProps {
  workspaceName: string;
  /** Where the user is: "Kho kịch bản", "Writer Studio", "Thư Viện Media"… */
  section: string;
  /** The open project's title, when a studio is open. */
  projectTitle?: string;
  onOpenNav: () => void;
  onOpenProject: (projectId: string) => void;
  onNews?: (notices: AppNotification[]) => void;
  /** The sidebar is a drawer (studios): show the menu button at every size. */
  navCollapsed?: boolean;
  /** Writers create projects; the button sits here, top right, as on the video platforms. */
  onCreateProject?: () => void;
  userName: string;
  userEmail: string;
  /** "Writer · Trưởng nhóm" and what that role does. */
  roleText: string;
  roleHint?: string;
  onOpenProfile?: () => void;
  onLogout: () => void;
  /** The first password change is still pending: the bell waits (the server refuses other calls). */
  notificationsPaused?: boolean;
}

/**
 * The work area's top bar: where you are (workspace › screen › project) on the left; the create
 * button, the notification bell and the account menu on the right. On phones it opens the sidebar.
 */
export function AppTopBar({
  workspaceName,
  section,
  projectTitle,
  onOpenNav,
  onOpenProject,
  onNews,
  navCollapsed = false,
  onCreateProject,
  userName,
  userEmail,
  roleText,
  roleHint,
  onOpenProfile,
  onLogout,
  notificationsPaused = false,
}: AppTopBarProps) {
  return (
    <div className={`h-14 shrink-0 flex items-center justify-between gap-3 pl-3 pr-3 ${navCollapsed ? 'lg:pl-4' : 'lg:pl-6'} lg:pr-5 bg-white border-b border-slate-100`}>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Mở menu"
          className="btn btn-ghost btn-icon lg:hidden"
        >
          <MenuIcon aria-hidden="true" className="h-[22px] w-[22px]" />
        </button>
        <nav aria-label="Vị trí hiện tại" className="flex min-w-0 items-center gap-1.5 text-[15px]">
          <span className="hidden sm:block truncate max-w-[14rem] text-slate-600">{workspaceName}</span>
          <ChevronRight className="hidden sm:block h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className={`truncate ${projectTitle ? 'text-slate-600' : 'font-medium text-slate-900'}`}>{section}</span>
          {projectTitle && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <h1 className="truncate font-semibold text-slate-900" aria-current="page" title={projectTitle}>{projectTitle}</h1>
            </>
          )}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onCreateProject && (
          <button type="button" onClick={onCreateProject} aria-label="Tạo kịch bản mới" className="btn btn-primary mr-1.5 max-sm:px-2.5">
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Tạo kịch bản mới</span>
          </button>
        )}
        <NotificationBell onOpenProject={onOpenProject} onNews={onNews} paused={notificationsPaused} />
        <Menu
          label={`Tài khoản: ${userName}`}
          trigger={initialsOf(userName)}
          triggerClassName="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-800 transition-shadow hover:ring-2 hover:ring-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          header={
            <div className="max-w-64 text-sm text-slate-700">
              <p className="truncate text-[15px] font-semibold text-slate-900">{userName}</p>
              <p className="truncate">{userEmail}</p>
              <p className="mt-1.5">Vai trò: <span className="font-semibold text-slate-900">{roleText}</span></p>
              {roleHint && <p className="text-[13px] text-slate-600">{roleHint}</p>}
            </div>
          }
          items={[
            onOpenProfile && { label: 'Cài đặt hồ sơ', icon: Settings, onSelect: onOpenProfile },
            { label: 'Đăng xuất', icon: LogOut, danger: true, onSelect: onLogout },
          ]}
        />
      </div>
    </div>
  );
}
