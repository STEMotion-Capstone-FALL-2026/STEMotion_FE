import { ChevronRight, Menu } from 'lucide-react';
import { NotificationBell } from './NotificationBell';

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
}

/**
 * The work area's top bar: where you are (workspace › screen › project) and the notification bell.
 * On phones it also opens the sidebar drawer.
 */
export function AppTopBar({ workspaceName, section, projectTitle, onOpenNav, onOpenProject, navCollapsed = false }: AppTopBarProps) {
  return (
    <div className={`h-14 shrink-0 flex items-center justify-between gap-3 pl-3 pr-3 ${navCollapsed ? 'lg:pl-4' : 'lg:pl-6'} lg:pr-6 bg-white border-b border-slate-100`}>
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
      <NotificationBell onOpenProject={onOpenProject} />
    </div>
  );
}
