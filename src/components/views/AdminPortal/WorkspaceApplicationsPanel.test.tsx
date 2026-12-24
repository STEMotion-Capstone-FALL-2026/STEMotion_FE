import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceApplicationsPanel } from './WorkspaceApplicationsPanel';
import { workspaceApplicationService, type ApplicationDetail } from '../../../services/workspaceApplicationService';

const formProps: { current: any } = { current: null };
vi.mock('./CreateWorkspaceForm', () => ({
  CreateWorkspaceForm: (p: any) => {
    formProps.current = p;
    return <div>Form tạo không gian làm việc</div>;
  },
}));

afterEach(() => { cleanup(); vi.restoreAllMocks(); formProps.current = null; });

const summary = (id: string, status: any, createdAt: string, org = 'THPT ' + id) => ({
  id, organizationName: org, teamName: 'Tổ KHTN', contactName: 'Nguyễn Thị Lan', contactEmail: `${id}@gmail.com`,
  status, people: 3, createdAt,
});

const detail = (patch: Partial<ApplicationDetail> = {}): ApplicationDetail => ({
  id: 'a1', organizationName: 'THPT Nguyễn Du', teamName: 'Tổ KHTN', contactName: 'Nguyễn Thị Lan',
  contactEmail: 'lan.nguyen@gmail.com', contactPhone: '0901 234 567', purpose: 'Video Vật lí 9',
  status: 'PENDING', rejectReason: null, reviewedBy: null, reviewedAt: null, workspaceId: null, version: 2,
  createdAt: '2026-12-15T10:00:00',
  members: [
    { fullName: 'Nguyễn Thị Lan', email: 'lan.nguyen@gmail.com', role: 'WRITER', contact: true, whitelist: 'NONE', userId: null },
    { fullName: 'Trần Văn Bình', email: 'binh.tran@gmail.com', role: 'REVIEWER', contact: false, whitelist: 'NONE', userId: null },
    { fullName: 'Lê Minh Châu', email: 'chau.le@gmail.com', role: 'PRODUCER', contact: false, whitelist: 'NONE', userId: null },
  ],
  ...patch,
});

async function open(d: ApplicationDetail) {
  vi.spyOn(workspaceApplicationService, 'list').mockResolvedValue([summary('a1', d.status, '2026-12-15T10:00:00', d.organizationName)]);
  vi.spyOn(workspaceApplicationService, 'detail').mockResolvedValue(d);
  render(<WorkspaceApplicationsPanel />);
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(d.organizationName) }));
  await screen.findByRole('heading', { name: `${d.organizationName} · ${d.teamName}` });
}

describe('workspace applications panel', () => {
  beforeEach(() => vi.spyOn(window, 'open').mockImplementation(() => null));

  it('lists pending applications first', async () => {
    vi.spyOn(workspaceApplicationService, 'list').mockResolvedValue([
      summary('old-done', 'WORKSPACE_CREATED', '2026-12-15T11:00:00'),
      summary('pending', 'PENDING', '2026-12-14T09:00:00'),
      summary('refused', 'REJECTED', '2026-12-15T12:00:00'),
    ]);
    render(<WorkspaceApplicationsPanel />);
    const rows = await screen.findAllByRole('button', { name: /THPT/ });
    expect(rows[0].textContent).toContain('THPT pending');
    expect(rows[0].textContent).toContain('Chờ duyệt');
  });

  it('approves with the current version', async () => {
    await open(detail());
    const approve = vi.spyOn(workspaceApplicationService, 'approve').mockResolvedValue(detail({ status: 'APPROVED', version: 3 }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Duyệt đơn' })));
    expect(approve).toHaveBeenCalledWith('a1', 2);
    expect(await screen.findByText(/Còn 3 người chưa đăng nhập/)).toBeTruthy();
  });

  it('refuses only with a reason', async () => {
    await open(detail());
    const reject = vi.spyOn(workspaceApplicationService, 'reject').mockResolvedValue(
      detail({ status: 'REJECTED', rejectReason: 'Chưa xác minh được trường', version: 3 }));
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    const confirm = screen.getByRole('button', { name: 'Xác nhận từ chối' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Chưa xác minh được trường' } });
    await act(async () => fireEvent.click(confirm));
    expect(reject).toHaveBeenCalledWith('a1', 2, 'Chưa xác minh được trường');
  });

  it('offers an email link with the reason after refusing', async () => {
    await open(detail({ status: 'REJECTED', rejectReason: 'Chưa xác minh được trường' }));
    const link = screen.getByRole('link', { name: 'Gửi email báo kết quả' }) as HTMLAnchorElement;
    expect(link.href.startsWith('mailto:lan.nguyen@gmail.com?')).toBe(true);
    const query = new URLSearchParams(link.href.split('?')[1]);
    expect(query.get('subject')).toContain('THPT Nguyễn Du');
    expect(query.get('body')).toContain('Chưa xác minh được trường');
  });

  it('shows who has not signed in and keeps Tạo không gian làm việc disabled until all have', async () => {
    const d = detail({ status: 'APPROVED' });
    d.members = d.members.map((m, i) => ({ ...m, whitelist: 'ACTIVE', userId: i === 2 ? null : `u${i}` }));
    await open(d);
    expect(screen.getByText(/Còn 1 người chưa đăng nhập: Lê Minh Châu/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Tạo không gian làm việc' }) as HTMLButtonElement).disabled).toBe(true);
    const table = screen.getByRole('table');
    expect(within(table).getAllByText('Đã đăng nhập')).toHaveLength(2);
  });

  it('creates the workspace with the contact as leader', async () => {
    const d = detail({ status: 'APPROVED' });
    d.members = d.members.map((m, i) => ({ ...m, whitelist: 'ACTIVE', userId: `u${i}` }));
    await open(d);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo không gian làm việc' }));
    await waitFor(() => expect(formProps.current).not.toBeNull());
    expect(formProps.current.initial).toEqual({
      name: 'THPT Nguyễn Du · Tổ KHTN', department: 'Tổ KHTN', leaderUserId: 'u0', leaderRole: 'WRITER',
      members: [{ userId: 'u1', role: 'REVIEWER' }, { userId: 'u2', role: 'PRODUCER' }],
    });
    const create = vi.spyOn(workspaceApplicationService, 'createWorkspace').mockResolvedValue({ id: 'w1', name: 'x' } as any);
    const body = { ...formProps.current.initial };
    await act(async () => { await formProps.current.submit(body); });
    expect(create).toHaveBeenCalledWith('a1', body);
  });

  it('tells the app shell about the workspace created from an application', async () => {
    const d = detail({ status: 'APPROVED' });
    d.members = d.members.map((m, i) => ({ ...m, whitelist: 'ACTIVE', userId: `u${i}` }));
    vi.spyOn(workspaceApplicationService, 'list').mockResolvedValue([summary('a1', 'APPROVED', '2026-12-15T10:00:00', d.organizationName)]);
    vi.spyOn(workspaceApplicationService, 'detail').mockResolvedValue(d);
    const onWorkspaceCreated = vi.fn();
    render(<WorkspaceApplicationsPanel onWorkspaceCreated={onWorkspaceCreated} />);
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(d.organizationName) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo không gian làm việc' }));
    await waitFor(() => expect(formProps.current).not.toBeNull());
    const created = { id: 'w1', name: 'THPT Nguyễn Du · Tổ KHTN' };
    await act(async () => { formProps.current.onWorkspaceCreated(created); });
    expect(onWorkspaceCreated).toHaveBeenCalledWith(created);
  });

  it('names a locked account and an administrator, and keeps Tạo không gian làm việc disabled', async () => {
    const d = detail({ status: 'APPROVED' });
    d.members = d.members.map((m, i) => ({ ...m, whitelist: 'ACTIVE', userId: `u${i}`,
      account: i === 1 ? 'INACTIVE' : i === 2 ? 'ADMIN' : 'READY' }));
    await open(d);
    const table = screen.getByRole('table');
    expect(within(table).getByText('Tài khoản bị khóa')).toBeTruthy();
    expect(within(table).getByText('Là quản trị hệ thống')).toBeTruthy();
    expect(within(table).getAllByText('Đã đăng nhập')).toHaveLength(1);
    expect(screen.getByText(/2 người không thể vào không gian làm việc: Trần Văn Bình, Lê Minh Châu/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Tạo không gian làm việc' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('reloads the application when another administrator handled it first', async () => {
    await open(detail());
    const { ApiError } = await import('../../../services/apiClient');
    vi.spyOn(workspaceApplicationService, 'approve').mockRejectedValue(new ApiError('Đơn này đã được xử lý.', 'CONFLICT', 409));
    const handled = detail({ status: 'REJECTED', rejectReason: 'Trùng đơn', version: 3 });
    const reload = vi.spyOn(workspaceApplicationService, 'detail').mockResolvedValue(handled);
    reload.mockClear();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Duyệt đơn' })));
    await waitFor(() => expect(reload).toHaveBeenCalledWith('a1'));
    expect(await screen.findByText('Trùng đơn')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Duyệt đơn' })).toBeNull();
  });

  it('keeps the address of the refusal email from adding recipients or fields', async () => {
    await open(detail({ status: 'REJECTED', rejectReason: 'x', contactEmail: 'lan&cc=evil?x@gmail.com' }));
    const link = screen.getByRole('link', { name: 'Gửi email báo kết quả' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')!.startsWith('mailto:lan%26cc%3Devil%3Fx@gmail.com?subject=')).toBe(true);
  });
});
