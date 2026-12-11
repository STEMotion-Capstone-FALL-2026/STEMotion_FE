import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationService, timeAgo, type NotificationInbox } from '../../services/notificationService';

const POLL_MS = 60_000;

interface NotificationBellProps {
  /** Opens the project a notice is about (the studio of the user's own role decides the view). */
  onOpenProject: (projectId: string) => void;
}

/**
 * The bell in the app bar: unread count, the 30 newest notices, mark one or all read. It asks the
 * server every minute and whenever the window regains focus; a failed read keeps the last inbox.
 */
export function NotificationBell({ onOpenProject }: NotificationBellProps) {
  const [inbox, setInbox] = useState<NotificationInbox>({ items: [], unread: 0 });
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /** Bumped by every local change, so an answer that left before it cannot undo it. */
  const changes = useRef(0);

  const refresh = useCallback(async () => {
    const startedAt = changes.current;
    try {
      const next = await notificationService.inbox();
      if (startedAt !== changes.current) return;
      setInbox(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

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
    if (!open) void refresh();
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
        className="relative grid h-9 w-9 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {inbox.unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white tabular-nums ring-2 ring-white"
          >
            {inbox.unread > 99 ? '99+' : inbox.unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Thông báo"
          className="absolute right-0 top-11 z-50 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_-12px_rgba(15,23,42,0.25)]"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Thông báo</p>
            {inbox.unread > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>

          {failed && inbox.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">Chưa tải được thông báo.</p>
          ) : inbox.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">Chưa có thông báo nào.</p>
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
                      className={`mt-1.5 h-2 w-2 shrslate-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-brand-600'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm leading-snug ${item.read ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                        {item.title}
                      </span>
                      {item.body && <span className="mt-0.5 block text-xs leading-snug text-slate-500">{item.body}</span>}
                      <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(item.createdAt)}</span>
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
