import { useActionGuard } from '../../../hooks/useActionGuard';
import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { adminService, ProvisionUserRequest } from '../../../services/adminService';
import { notifyError, notifySuccess } from '../../../lib/toast';
import { roleName } from '../../../lib/roles';
import { Dialog } from '../../ui/Dialog';
import { Select } from '../../ui/Select';

const EMPTY: ProvisionUserRequest = { fullName: '', username: '', password: '', systemRole: 'USER' };

export const AccountProvisionForm: React.FC<{ onUserCreated?: () => void; onCancel: () => void }> = ({ onUserCreated, onCancel }) => {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const actions = useActionGuard();
  const submit = actions.wrap(async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const user = await adminService.provisionUser(form);
      notifySuccess(`Đã cấp tài khoản "${user.username}".`);
      setForm(EMPTY);
      onUserCreated?.();
    } catch (err: any) {
      notifyError(err, 'Không cấp được tài khoản. Hãy kiểm tra lại các ô rồi thử lại.');
    } finally { setBusy(false); }
  });
  return (
    <Dialog title="Cấp tài khoản" label="Cấp tài khoản hệ thống" icon={UserPlus} onClose={onCancel} busy={busy} onSubmit={submit}
      description="Người dùng đổi mật khẩu ở lần đăng nhập đầu tiên. Người có Gmail không cần cấp: Trưởng nhóm thêm thẳng Gmail vào không gian làm việc."
      footer={<>
        <button type="button" onClick={onCancel} className="btn btn-secondary">Hủy</button>
        <button type="submit" className="btn btn-primary">{busy ? 'Đang cấp tài khoản…' : 'Cấp tài khoản'}</button>
      </>}>
      <label className="block">
        <span className="field-label field-required">Họ tên</span>
        <input required value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="Ví dụ: Nguyễn Văn A" className="field" />
      </label>
      <label className="block">
        <span className="field-label field-required">Tài khoản</span>
        <input required type="text" autoComplete="off" pattern={String.raw`[A-Za-z0-9][A-Za-z0-9._\-]{2,31}`} value={form.username}
          onChange={e => setForm({ ...form, username: e.target.value })} placeholder="Ví dụ: nguyenvana" className="field" />
        <span className="field-hint block">3–32 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang. Không dùng email.</span>
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label field-required">Mật khẩu ban đầu</span>
          <input required type="password" minLength={8} autoComplete="new-password" value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Tối thiểu 8 ký tự" className="field" />
        </label>
        <div>
          <span className="field-label">Loại tài khoản</span>
          <Select aria-label="Loại tài khoản" value={form.systemRole} onChange={e => setForm({ ...form, systemRole: e.target.value as ProvisionUserRequest['systemRole'] })}>
            <option value="USER" data-hint="Làm việc trong không gian được thêm vào">{roleName('USER')}</option>
            <option value="ADMIN" data-hint="Quản lý mọi tài khoản và cấu hình">{roleName('ADMIN')}</option>
          </Select>
        </div>
      </div>
    </Dialog>
  );
};
