import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./NotificationBell', () => ({ NotificationBell: () => <span>bell</span> }));
import { AppTopBar } from './AppTopBar';

afterEach(cleanup);

const base = {
  workspaceName: 'Tổ KHTN',
  section: 'Kho kịch bản',
  onOpenNav: vi.fn(),
  onOpenProject: vi.fn(),
  userName: 'Nguyễn An',
  userEmail: 'an@truong.edu.vn',
  roleText: 'Writer · Trưởng nhóm',
};

describe('top bar', () => {
  it('shows the create button only when it is given', () => {
    const create = vi.fn();
    const { rerender } = render(<AppTopBar {...base} onLogout={vi.fn()} onCreateProject={create} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo kịch bản mới' }));
    expect(create).toHaveBeenCalledTimes(1);
    rerender(<AppTopBar {...base} onLogout={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Tạo kịch bản mới' })).toBeNull();
  });

  it('opens profile and sign-out from the account menu, which closes on Escape', () => {
    const profile = vi.fn();
    const logout = vi.fn();
    render(<AppTopBar {...base} onOpenProfile={profile} onLogout={logout} />);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản: Nguyễn An' }));
    expect(screen.getByRole('menu').textContent).toContain('Writer · Trưởng nhóm');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản: Nguyễn An' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cài đặt hồ sơ' }));
    expect(profile).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản: Nguyễn An' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
