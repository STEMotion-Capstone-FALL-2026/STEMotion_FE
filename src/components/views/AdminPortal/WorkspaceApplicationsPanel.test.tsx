import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceApplicationsPanel } from './WorkspaceApplicationsPanel';
import { workspaceApplicationService, type ApplicationDetail } from '../../../services/workspaceApplicationService';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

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
    { fullName: 'Nguyễn Thị Lan', email: 'lan.nguyen@gmail.com', role: 'WRITER', contact: true, whitelist: 'NONE', userId: null, account: 'NONE' },
    { fullName: 'Trần Văn Bình', email: 'binh.tran@gmail.com', role: 'REVIEWER', contact: false, whitelist: 'NONE', userId: null, account: 'NONE' },
    { fullName: 'Lê Minh Châu', email: 'chau.le@gmail.com', role: 'PRODUCER', contact: false, whitelist: 'NONE', userId: null, account: 'NONE' },
  ],
  ...patch,
});

async function open(d: ApplicationDetail, props: React.ComponentProps<typeof WorkspaceApplicationsPanel> = {}) {
  vi.spyOn(workspaceApplicationService, 'list').mockResolvedValue([summary('a1', d.status, '2026-12-15T10:00:00', d.organizationName)]);
  vi.spyOn(workspaceApplicationService, 'detail').mockResolvedValue(d);
  render(<WorkspaceApplicationsPanel {...props} />);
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

  it('approving opens the workspace, tells the app shell and leaves nothing more to do here', async () => {
    const onWorkspaceCreated = vi.fn();
    await open(detail(), { onWorkspaceCreated });
    expect(screen.getByText(/3 người chưa có tài khoản nhận email mời và vào tổ ngay khi đăng nhập lần đầu/)).toBeTruthy();
    const approve = vi.spyOn(workspaceApplicationService, 'approve')
      .mockResolvedValue(detail({ status: 'WORKSPACE_CREATED', workspaceId: 'w1', version: 3 }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Duyệt và mở tổ' })));
    expect(approve).toHaveBeenCalledWith('a1', 2);
    expect(await screen.findByText(/Nguyễn Thị Lan là trưởng nhóm và quản lý thành viên từ đây/)).toBeTruthy();
    expect(onWorkspaceCreated).toHaveBeenCalledWith({ id: 'w1' });
    expect(screen.queryByRole('button', { name: /Duyệt và mở tổ|Từ chối|Tạo/ })).toBeNull();
  });

  it('an application accepted before approving opened the workspace can still be opened', async () => {
    await open(detail({ status: 'APPROVED' }));
    expect(screen.getByRole('button', { name: 'Duyệt và mở tổ' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).toBeNull();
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

  it('names who cannot join and does not offer to approve until that is settled', async () => {
    const d = detail();
    d.members = d.members.map((m, i) => ({ ...m, whitelist: i === 0 ? 'REVOKED' as const : 'ACTIVE' as const, userId: `u${i}`,
      account: i === 1 ? 'INACTIVE' as const : i === 2 ? 'ADMIN' as const : 'READY' as const }));
    await open(d);
    const table = screen.getByRole('table');
    for (const state of ['Gmail bị thu hồi', 'Tài khoản bị khóa', 'Là quản trị hệ thống']) expect(within(table).getByText(state)).toBeTruthy();
    expect(screen.getByText(/Chưa duyệt được vì Nguyễn Thị Lan, Trần Văn Bình, Lê Minh Châu không vào tổ được/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Duyệt và mở tổ' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Từ chối' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('reloads the application when another administrator handled it first', async () => {
    await open(detail());
    const { ApiError } = await import('../../../services/apiClient');
    vi.spyOn(workspaceApplicationService, 'approve').mockRejectedValue(new ApiError('Đơn này đã được xử lý.', 'CONFLICT', 409));
    const handled = detail({ status: 'REJECTED', rejectReason: 'Trùng đơn', version: 3 });
    const reload = vi.spyOn(workspaceApplicationService, 'detail').mockResolvedValue(handled);
    reload.mockClear();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Duyệt và mở tổ' })));
    await waitFor(() => expect(reload).toHaveBeenCalledWith('a1'));
    expect(await screen.findByText('Trùng đơn')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Duyệt và mở tổ' })).toBeNull();
  });

  it('keeps the address of the refusal email from adding recipients or fields', async () => {
    await open(detail({ status: 'REJECTED', rejectReason: 'x', contactEmail: 'lan&cc=evil?x@gmail.com' }));
    const link = screen.getByRole('link', { name: 'Gửi email báo kết quả' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')!.startsWith('mailto:lan%26cc%3Devil%3Fx@gmail.com?subject=')).toBe(true);
  });
});
