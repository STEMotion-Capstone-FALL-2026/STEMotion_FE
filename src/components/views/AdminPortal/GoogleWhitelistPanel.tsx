import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mail, Search, RefreshCw, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiClient } from '../../../services/apiClient';
import { notifyError, notifySuccess } from '../../../lib/toast';

type Notification = { status: string; canResend: boolean; nextAttemptAt?: string | null };
type Row = { id: string; email: string; status: 'ACTIVE' | 'REVOKED'; version: number; boundUserId?: string | null; notification?: Notification };

const MAIL_LABELS: Record<string, string> = {
  DISABLED: 'Chưa bật email thông báo',
  NONE: 'Chưa gửi thông báo',
  PENDING: 'Email đang chờ gửi',
  SENDING: 'Đang gửi email',
  ACCEPTED: 'Dịch vụ email đã tiếp nhận',
  PREVIEW: 'Đã tạo bản xem trước email local',
  RETRY: 'Email đang chờ thử lại',
  FAILED: 'Gửi email thất bại',
  CANCELLED: 'Đã hủy email chờ',
  UNKNOWN: 'Chưa xác định kết quả gửi email',
};

export const GoogleWhitelistPanel: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [email, setEmail] = useState('');
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const polls = useRef(0);
  const setError = useCallback((msg: string) => {
    if (msg) notifyError(msg);
  }, []);
  const setNotice = useCallback((msg: string) => {
    if (msg) notifySuccess(msg, { id: 'admin-whitelist-notice' });
  }, []);

  const load = useCallback(async () => {
    const r = await apiClient.get<Row[]>(
      `/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`
    );
    setRows(r);
  }, [page, search]);

  useEffect(() => {
    let active = true;
    polls.current = 0;
    setBusy(true);
    setError('');
    apiClient
      .get<Row[]>(`/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`)
      .then((r) => active && setRows(r))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [page, search]);

  useEffect(() => {
    if (polls.current >= 30 || !rows.some((r) => ['PENDING', 'SENDING', 'RETRY'].includes(r.notification?.status || ''))) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      polls.current++;
      apiClient
        .get<Row[]>(`/admin/google-whitelist?page=${page}&size=20&query=${encodeURIComponent(search)}`)
        .then((r) => {
          if (active) setRows(r);
        })
        .catch(() => {});
    }, 5000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [rows, page, search]);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 text-xs shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-extrabold text-sm text-slate-900">Whitelist Google</h2>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl leading-relaxed">
              Chỉ Gmail trong danh sách mới được đăng nhập bằng Google. Tài khoản mới có quyền USER; quản trị viên gán workspace sau khi tài khoản đăng nhập lần đầu.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          onClick={() => {
            polls.current = 0;
            void load().catch((e) => setError(e.message));
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>Làm mới danh sách</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setNotice('');
            try {
              const row = await apiClient.post<Row>('/admin/google-whitelist', { email: email.trim().toLowerCase() });
              setEmail('');
              polls.current = 0;
              await load();
              setNotice(
                row.notification?.status === 'DISABLED'
                  ? 'Đã thêm Gmail. Chưa bật email thông báo.'
                  : 'Đã thêm Gmail. Email thông báo đang chờ xử lý.'
              );
            } catch (e: any) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            aria-label="Gmail được phép"
            required
            type="email"
            pattern="[^@]+@gmail\.com"
            disabled={busy}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ten@gmail.com"
            className="border border-slate-300 rounded-xl px-3 py-2 flex-1 min-w-0 bg-white focus:outline-none focus:border-indigo-500"
          />
          <button
            disabled={busy}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Gmail</span>
          </button>
        </form>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setSearch(query);
          }}
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              aria-label="Tìm Gmail"
              placeholder="Tìm theo địa chỉ Gmail..."
              className="w-full border border-slate-300 rounded-xl pl-8 pr-3 py-2 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            disabled={busy}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold cursor-pointer disabled:opacity-50 shrink-0"
          >
            Tìm
          </button>
        </form>
      </div>

      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
        {rows.map((r) => (
          <li key={r.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-slate-50/70 transition-colors">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 break-all">{r.email}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    r.status === 'REVOKED'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : r.boundUserId
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                  }`}
                >
                  {r.status === 'REVOKED' ? 'Đã thu hồi' : r.boundUserId ? 'Đã liên kết' : 'Chưa sử dụng'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {MAIL_LABELS[r.notification?.status || 'DISABLED'] || 'Chưa có trạng thái email'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {r.status === 'ACTIVE' && r.notification?.canResend && (
                <button
                  type="button"
                  disabled={busy}
                  className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                  onClick={async () => {
                    if (
                      r.notification?.status === 'UNKNOWN' &&
                      !window.confirm('Email trước có thể đã được gửi. Bạn muốn gửi lại thông báo?')
                    ) {
                      return;
                    }
                    setBusy(true);
                    setError('');
                    try {
                      await apiClient.post(`/admin/google-whitelist/${r.id}/notifications/resend`, {
                        version: r.version,
                      });
                      polls.current = 0;
                      await load();
                      setNotice('Email thông báo đang chờ gửi lại.');
                    } catch (e: any) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Gửi thông báo
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                className={`px-3 py-1.5 rounded-lg border font-semibold text-[11px] cursor-pointer disabled:opacity-50 ${
                  r.status === 'ACTIVE'
                    ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                }`}
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  setNotice('');
                  try {
                    await apiClient.patch(`/admin/google-whitelist/${r.id}`, {
                      status: r.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE',
                      version: r.version,
                    });
                    polls.current = 0;
                    await load();
                    notifySuccess(
                      r.status === 'ACTIVE'
                        ? 'Đã thu hồi quyền đăng nhập Google.'
                        : 'Đã khôi phục quyền đăng nhập Google.',
                      { id: 'admin-whitelist-notice' }
                    );
                  } catch (e: any) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {r.status === 'ACTIVE' ? 'Thu hồi' : 'Khôi phục'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {!rows.length && !busy && (
        <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          Không có Gmail trong trang này.
        </p>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
        <button
          type="button"
          disabled={busy || page === 0}
          onClick={() => setPage((p) => p - 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Trang trước</span>
        </button>
        <span className="font-semibold text-slate-600">Trang {page + 1}</span>
        <button
          type="button"
          disabled={busy || rows.length < 20}
          onClick={() => setPage((p) => p + 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>Trang sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
