import { useEffect, useRef, useState } from 'react';
import { ChevronRight, LogOut, Menu, Plus, Settings } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { initialsOf } from '../../utils/initials';

interface AppTopBarProps {
  workspaceName: string;
  /** Where the user is: "Kho kịch bản", "Writer Studio", "Thư Viện Media"… */
  section: string;
  /** The open project's title, when a studio is open. */
  projectTitle?: string;
  onOpenNav: () => void;
  onOpenProject: (projectId: string) => void;
  /** The sidebar is a drawer (studios): show the menu button at every size. */
  navCollapsed?: boolean;
  /** Writers create projects; the button sits here, top right, as on the video platforms. */
  onCreateProject?: () => void;
  userName: string;
  userEmail: string;
  /** "Writer (Biên kịch) • Trưởng nhóm" and the like. */
  roleText: string;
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
  navCollapsed = false,
  onCreateProject,
  userName,
  userEmail,
  roleText,
  onOpenProfile,
  onLogout,
  notificationsPaused = false,
}: AppTopBarProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const account = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const close = (event: MouseEvent) => {
      if (account.current && !account.current.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);

  return (
    <div className={`h-14 shrink-0 flex items-center justify-between gap-3 pl-3 pr-3 ${navCollapsed ? 'lg:pl-4' : 'lg:pl-6'} lg:pr-5 bg-white border-b border-slate-100`}>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Mở menu"
          className={`lg:hidden grid h-10 w-10 place-items-center rounded-md text-slate-600 hover:bg-slate-100`}
        >
          <Menu className="h-[22px] w-[22px]" />
        </button>
        <nav aria-label="Vị trí hiện tại" className="flex min-w-0 items-center gap-1.5 text-[15px]">
          <span className="hidden sm:block truncate max-w-[14rem] text-slate-600">{workspaceName}</span>
          <ChevronRight className="hidden sm:block h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className={`truncate ${projectTitle ? 'text-slate-600' : 'font-medium text-slate-900'}`}>{section}</span>
          {projectTitle && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate font-medium text-slate-900" aria-current="page">{projectTitle}</span>
            </>
          )}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onCreateProject && (
          <button
            type="button"
            onClick={onCreateProject}
            aria-label="Tạo Kịch Bản Mới"
            className="mr-1.5 h-9 px-2.5 sm:px-3.5 rounded-lg bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-[15px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Tạo Kịch Bản Mới</span>
          </button>
        )}
        <NotificationBell onOpenProject={onOpenProject} paused={notificationsPaused} />
        <div ref={account} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            aria-label={`Tài khoản: ${userName}`}
            className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-brand-800 text-[13px] font-semibold hover:ring-2 hover:ring-brand-200 transition-shadow cursor-pointer"
          >
            {initialsOf(userName)}
          </button>
          {accountOpen && (
            <div role="menu" aria-label="Tài khoản" className="absolute right-0 top-11 z-50 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.25)]">
              <div className="px-3 py-2.5">
                <div className="truncate text-[15px] font-semibold text-slate-900">{userName}</div>
                <div className="truncate text-[13px] text-slate-600">{userEmail}</div>
                <div className="mt-1.5 text-[13px] text-slate-600">
                  Vai trò: <span className="font-medium text-slate-800">{roleText}</span>
                </div>
              </div>
              <div className="my-1 border-t border-slate-100" />
              {onOpenProfile && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setAccountOpen(false); onOpenProfile(); }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-3 h-10 text-[15px] text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Settings className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" />
                  Cài đặt hồ sơ
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => { setAccountOpen(false); onLogout(); }}
                title="Đăng xuất khỏi STEMotion"
                className="w-full flex items-center gap-2.5 rounded-lg px-3 h-10 text-[15px] text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
