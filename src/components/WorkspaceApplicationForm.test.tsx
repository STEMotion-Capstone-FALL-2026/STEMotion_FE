import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceApplicationForm } from './WorkspaceApplicationForm';
import { workspaceApplicationService } from '../services/workspaceApplicationService';
import { choose } from '../test/select';
import { ApiError } from '../services/apiClient';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const show = () => render(<MemoryRouter><WorkspaceApplicationForm /></MemoryRouter>);
const type = (label: string | RegExp, value: string, index = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } });
const pick = (name: string | RegExp, value: string, index = 0) => choose(screen.getAllByRole('combobox', { name })[index], value);

function fillContact() {
  type('Tên trường hoặc tổ chức', 'THPT Nguyễn Du');
  type('Tên không gian làm việc', 'Tổ KHTN');
  type('Họ tên người đại diện', 'Nguyễn Thị Lan');
  type('Gmail người đại diện', ' Lan.Nguyen@Gmail.com ');
  type('Số điện thoại', '0901 234 567');
  pick(/^Vai trò của bạn/, 'WRITER');
  type('Mục đích sử dụng', 'Làm video bài giảng Vật lí 9');
}

function fillMembers(second = 'PRODUCER') {
  type(/^Họ tên thành viên/, 'Trần Văn Bình', 0);
  type(/^Gmail thành viên/, 'binh.tran@gmail.com', 0);
  pick(/^Vai trò thành viên/, 'REVIEWER', 0);
  type(/^Họ tên thành viên/, 'Lê Minh Châu', 1);
  type(/^Gmail thành viên/, 'chau.le@gmail.com', 1);
  pick(/^Vai trò thành viên/, second, 1);
}

const send = () => screen.getByRole('button', { name: 'Gửi đơn đăng ký' });

describe('workspace application form', () => {
  it("sends the team with the contact's role", async () => {
    const submit = vi.spyOn(workspaceApplicationService, 'submit').mockResolvedValue();
    show();
    fillContact();
    fillMembers();
    fireEvent.click(send());
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit).toHaveBeenCalledWith({
      organizationName: 'THPT Nguyễn Du', teamName: 'Tổ KHTN', contactName: 'Nguyễn Thị Lan',
      contactEmail: 'lan.nguyen@gmail.com', contactPhone: '0901 234 567', contactRole: 'WRITER',
      purpose: 'Làm video bài giảng Vật lí 9',
      members: [
        { fullName: 'Trần Văn Bình', email: 'binh.tran@gmail.com', role: 'REVIEWER' },
        { fullName: 'Lê Minh Châu', email: 'chau.le@gmail.com', role: 'PRODUCER' },
      ],
      website: '',
    });
  });

  it('shows which roles are missing', () => {
    const submit = vi.spyOn(workspaceApplicationService, 'submit').mockResolvedValue();
    show();
    fillContact();
    fillMembers('REVIEWER');
    expect(screen.getByText('Còn thiếu vai trò: Producer.')).toBeTruthy();
    expect((send() as HTMLButtonElement).disabled).toBe(true);
    expect(submit).not.toHaveBeenCalled();
  });

  it('refuses a non-Gmail address beside the field', () => {
    show();
    fillContact();
    fillMembers();
    type(/^Gmail thành viên/, 'binh@thpt.edu.vn', 0);
    expect(screen.getByText('binh@thpt.edu.vn không phải địa chỉ @gmail.com.')).toBeTruthy();
    expect((send() as HTMLButtonElement).disabled).toBe(true);
  });

  it('refuses a duplicate email ignoring case', () => {
    show();
    fillContact();
    fillMembers();
    type(/^Gmail thành viên/, 'LAN.NGUYEN@gmail.com', 0);
    expect(screen.getAllByText('lan.nguyen@gmail.com xuất hiện nhiều lần.')).toHaveLength(2);
    expect((send() as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the received message after sending', async () => {
    vi.spyOn(workspaceApplicationService, 'submit').mockResolvedValue();
    show();
    fillContact();
    fillMembers();
    fireEvent.click(send());
    expect(await screen.findByRole('heading', { name: 'Đã nhận đơn đăng ký' })).toBeTruthy();
    expect(screen.getByText(/lan\.nguyen@gmail\.com/)).toBeTruthy();
  });

  it("shows the server's message when refused", async () => {
    vi.spyOn(workspaceApplicationService, 'submit').mockRejectedValue(
      new ApiError('Đã có một đơn đang chờ duyệt cho email này.', 'CONFLICT', 409));
    show();
    fillContact();
    fillMembers();
    fireEvent.click(send());
    expect(await screen.findByText('Đã có một đơn đang chờ duyệt cho email này.')).toBeTruthy();
  });
});

it('keeps the hidden trap field unlike anything a browser would autofill', () => {
  const { container } = render(<MemoryRouter><WorkspaceApplicationForm /></MemoryRouter>);
  const trap = container.querySelector('input[tabindex="-1"]') as HTMLInputElement;
  expect(trap).toBeTruthy();
  expect(trap.closest('label')?.textContent ?? '').not.toMatch(/web|url|site|trang/i);
  expect(trap.name).not.toMatch(/web|url|site/i);
  expect(trap.autocomplete).toBe('off');
});
