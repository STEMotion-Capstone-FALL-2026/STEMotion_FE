import { useActionGuard } from '../../hooks/useActionGuard';
import { notifyError, notifyWarn } from '../../lib/toast';
import React, { useState } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { authService } from '../../services';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onSuccess: () => void;
  onLogout?: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onSuccess,
  onLogout,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const actions = useActionGuard();

  if (!isOpen) return null;

  const handleSubmit = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      notifyWarn('Mật khẩu mới cần ít nhất 8 ký tự.');
      return;
    }

    if (newPassword !== confirmPassword) {
      notifyWarn('Hai lần nhập mật khẩu mới chưa khớp nhau.');
      return;
    }

    if (newPassword === currentPassword) {
      notifyWarn('Mật khẩu mới cần khác mật khẩu hiện tại.');
      return;
    }

    setBusy(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      onSuccess();
    } catch (err: any) {
      notifyError(err, 'Không đổi được mật khẩu. Hãy kiểm tra lại mật khẩu hiện tại.');
    } finally {
      setBusy(false);
    }
  });

  const field = (label: string, value: string, onChange: (value: string) => void, placeholder: string, minLength?: number, autoComplete = 'new-password') => (
    <label className="block">
      <span className="field-label field-required">{label}</span>
      <input type="password" required minLength={minLength} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="field" placeholder={placeholder} />
    </label>
  );

  return (
    <Dialog title="Đổi mật khẩu lần đầu" label="Đổi mật khẩu" icon={KeyRound} size="sm" busy={busy} onSubmit={handleSubmit}
      description="Tài khoản của bạn vừa được cấp. Hãy đổi mật khẩu để dùng tiếp."
      footer={<>
        {onLogout && (
          <button type="button" onClick={onLogout} className="btn btn-ghost mr-auto"><LogOut aria-hidden="true" className="h-4 w-4" /> Đăng xuất</button>
        )}
        <button type="submit" className="btn btn-primary">{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
      </>}>
      {field('Mật khẩu hiện tại (được cấp)', currentPassword, setCurrentPassword, 'Nhập mật khẩu hiện tại', undefined, 'current-password')}
      {field('Mật khẩu mới (tối thiểu 8 ký tự)', newPassword, setNewPassword, 'Nhập mật khẩu mới', 8)}
      {field('Xác nhận mật khẩu mới', confirmPassword, setConfirmPassword, 'Nhập lại mật khẩu mới', 8)}
    </Dialog>
  );
};
