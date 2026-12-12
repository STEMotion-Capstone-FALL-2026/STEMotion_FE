import { useActionGuard } from '../../../hooks/useActionGuard';
import React, { useState } from 'react';
import { adminService, ProvisionUserRequest } from '../../../services/adminService';
import { notifyError, notifySuccess } from '../../../lib/toast';

interface AccountProvisionFormProps {
  onUserCreated?: () => void;
  onCancel?: () => void;
  inModal?: boolean;
}

export const AccountProvisionForm: React.FC<AccountProvisionFormProps> = ({
  onUserCreated,
  onCancel,
  inModal = false,
}) => {
  const [form, setForm] = useState<ProvisionUserRequest>({ fullName: '', username: '', password: '', systemRole: 'USER' });
  const [busy, setBusy] = useState(false);
  const actions = useActionGuard();
  const submit = actions.wrap(async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const user = await adminService.provisionUser(form);
      notifySuccess(`Đã cấp tài khoản cho ${user.username}. Phiên đăng nhập của quản trị viên được giữ nguyên.`);
      setForm({ fullName: '', username: '', password: '', systemRole: 'USER' });
      onUserCreated?.();
    } catch (err: any) {
      notifyError(err, 'Không thể cấp tài khoản.');
    } finally { setBusy(false); }
  });
  return (
    <form
      onSubmit={submit}
      className={inModal ? 'space-y-4 text-[13px]' : 'bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-[13px]'}
    >
      <div>
        <h2 className="text-[15px] font-bold text-slate-900">Cấp tài khoản hệ thống</h2>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Sau khi cấp tài khoản, gán người dùng vào không gian làm việc tương ứng. Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu tiên.
        </p>
      </div>
      <label className="block space-y-1">
        <span className="font-semibold text-slate-700 block">Họ tên</span>
        <input
          required
          disabled={busy}
          value={form.fullName}
          onChange={e => setForm({ ...form, fullName: e.target.value })}
          placeholder="VD: Nguyễn Văn A"
          className="block w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] focus:outline-none focus:border-brand-500"
        />
      </label>
      <label className="block space-y-1">
        <span className="font-semibold text-slate-700 block">Tài khoản</span>
        <input
          required
          type="text"
          autoComplete="off"
          pattern={String.raw`[A-Za-z0-9][A-Za-z0-9._\-]{2,31}`}
          disabled={busy}
          value={form.username}
          onChange={e => setForm({ ...form, username: e.target.value })}
          placeholder="VD: nguyenvana"
          className="block w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] focus:outline-none focus:border-brand-500"
        />
        <span className="text-[13px] text-slate-500 block">3–32 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang. Không dùng email.</span>
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="font-semibold text-slate-700 block">Mật khẩu ban đầu</span>
          <input
            required
            type="password"
            minLength={8}
            autoComplete="new-password"
            disabled={busy}
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            placeholder="Tối thiểu 8 ký tự"
            className="block w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] focus:outline-none focus:border-brand-500"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold text-slate-700 block">Vai trò toàn hệ thống</span>
          <select
            disabled={busy}
            value={form.systemRole}
            onChange={e => setForm({ ...form, systemRole: e.target.value as ProvisionUserRequest['systemRole'] })}
            className="block w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] font-semibold bg-slate-50 focus:outline-none focus:border-brand-500"
          >
            <option value="USER">Người dùng (USER)</option>
            <option value="ADMIN">Quản trị viên hệ thống (ADMIN)</option>
          </select>
        </label>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition cursor-pointer"
          >
            Hủy
          </button>
        )}
        <button
          disabled={busy}
          className="bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl px-4 py-2 disabled:opacity-50 transition cursor-pointer"
        >
          {busy ? 'Đang cấp tài khoản…' : 'Cấp tài khoản'}
        </button>
      </div>
    </form>
  );
};
