import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Empty } from '../ui/States';
import { notificationService, timeAgo, type AppNotification, type NotificationInbox } from '../../services/notificationService';

const POLL_MS = 60_000;

interface NotificationBellProps {
  /** Opens the project a notice is about (the studio of the user's own role decides the view). */
  onOpenProject: (projectId: string) => void;
  /** Notices that came in since the last look, so the page can show what they are about. */
  onNews?: (notices: AppNotification[]) => void;
  /**
   * The account must still change its first password: the server refuses every other call, so the
   * bell asks nothing (no load, poll or focus refresh) until this turns false.
   */
  paused?: boolean;
}

/**
 * The bell in the app bar: unread count, the 30 newest notices, mark one or all read. It asks the
 * server every minute and whenever the window regains focus; a failed read keeps the last inbox.
 */
export function NotificationBell({ onOpenProject, onNews, paused = false }: NotificationBellProps) {
  const [inbox, setInbox] = useState<NotificationInbox>({ items: [], unread: 0 });
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /** Bumped by every local change, so an answer that left before it cannot undo it. */
  const changes = useRef(0);
  /** The notices already seen; null until the first answer, which is not news. */
  const known = useRef<Set<string> | null>(null);
  const tellNews = useRef(onNews);
  tellNews.current = onNews;

  const refresh = useCallback(async () => {
    const startedAt = changes.current;
    try {
      const next = await notificationService.inbox();
      const seen = known.current;
      const news = seen ? next.items.filter((item) => !seen.has(item.id)) : [];
      known.current = new Set([...(seen ?? []), ...next.items.map((item) => item.id)]);
      if (news.length > 0) tellNews.current?.(news);
      if (startedAt !== changes.current) return;
      setInbox(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh, paused]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    const onPointer = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  const toggle = () => {
    if (!open && !paused) void refresh();
    setOpen(value => !value);
  };

  const openNotice = async (id: string, projectId: string | null, read: boolean) => {
    setOpen(false);
    if (!read) {
      changes.current++;
      setInbox(current => ({
        items: current.items.map(item => (item.id === id ? { ...item, read: true } : item)),
        unread: Math.max(0, current.unread - 1),
      }));
      try { await notificationService.markRead(id); } catch { /* the next refresh shows it unread again */ }
    }
    if (projectId) onOpenProject(projectId);
  };

  const markAll = async () => {
    changes.current++;
    setInbox(current => ({ items: current.items.map(item => ({ ...item, read: true })), unread: 0 }));
    try { await notificationService.markAllRead(); } catch { void refresh(); }
  };

  const label = inbox.unread > 0 ? `Thông báo, ${inbox.unread} chưa đọc` : 'Thông báo';

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Thông báo"
        className="btn btn-ghost btn-icon relative"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {inbox.unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[13px] font-bold leading-5 text-white tabular-nums ring-2 ring-white"
          >
            {inbox.unread > 99 ? '99+' : inbox.unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Thông báo"
          className="menu absolute right-0 top-11 z-50 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden !p-0"
        >
          <div className="flex min-h-12 items-center justify-between border-b border-slate-200 pl-4 pr-2">
            <p className="heading-section">Thông báo</p>
            {inbox.unread > 0 && (
              <button type="button" onClick={markAll} className="btn btn-ghost btn-sm">
                <CheckCheck className="h-4 w-4" aria-hidden="true" /> Đánh dấu đã đọc hết
              </button>
            )}
          </div>

          {failed && inbox.items.length === 0 ? (
            <Empty title="Chưa tải được thông báo." />
          ) : inbox.items.length === 0 ? (
            <Empty title="Chưa có thông báo nào." />
          ) : (
            <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {inbox.items.map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openNotice(item.id, item.projectId, item.read)}
                    className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${item.read ? '' : 'bg-brand-50/50'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-brand-600'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm leading-snug ${item.read ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                        {item.title}
                      </span>
                      {item.body && <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{item.body}</span>}
                      <span className="mt-1 block text-[13px] text-slate-600">{timeAgo(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
