import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ManageMembersModal } from './ManageMembersModal';
import { workspaceService, type PendingMemberDto, type WorkspaceMemberDto } from '../../services/workspaceService';
import { AppToaster } from '../layout/ToastContainer';
import { dismissAppToast } from '../../lib/toast';

const seat = (n: number, role: WorkspaceMemberDto['role'], patch: Partial<WorkspaceMemberDto> = {}): WorkspaceMemberDto => ({
  id: `m${n}`, userId: `u${n}`, name: `Người ${n}`, email: '', username: `nguoi${n}`, role, status: 'ACTIVE', isLeader: false, ...patch,
});
const TEAM = [seat(1, 'writer', { isLeader: true }), seat(2, 'reviewer'), seat(3, 'producer'), seat(4, 'reviewer')];
const WAITING: PendingMemberDto = {
  id: 'p1', fullName: null, email: 'binh@gmail.com', role: 'REVIEWER', isLeader: false, revoked: false, createdAt: '2026-12-20T08:00:00',
};

let members: WorkspaceMemberDto[];
let pending: PendingMemberDto[];

beforeEach(() => {
  members = TEAM;
  pending = [];
  vi.spyOn(workspaceService, 'getMembers').mockImplementation(async () => members);
  vi.spyOn(workspaceService, 'getPendingMembers').mockImplementation(async () => pending);
  const list = [{ id: 'ws-1', name: 'Tổ Toán', membersCount: 4, activeProjects: 1, status: 'ACTIVE' as const }];
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue(list);
  vi.spyOn(workspaceService, 'getMyWorkspaces').mockResolvedValue(list);
});
afterEach(() => {
  dismissAppToast();
  cleanup();
  vi.restoreAllMocks();
});

const open = async (currentUserId: string, isAdmin = false) => {
  render(
    <>
      <AppToaster />
      <ManageMembersModal isOpen onClose={vi.fn()} workspaceId="ws-1" workspaceName="Tổ Toán" currentUserId={currentUserId} isAdmin={isAdmin} />
    </>
  );
  await screen.findByText(members[0].name);
  await waitFor(() => expect(screen.queryByLabelText('Đang tải')).toBeNull());
};

describe('members of a workspace: the Leader manages, the administrator does not', () => {
  it('an ordinary member and an administrator only read the list', async () => {
    for (const [user, admin] of [['u2', false], ['admin', true]] as const) {
      await open(user, admin);
      expect(screen.queryByRole('form', { name: 'Thêm thành viên' })).toBeNull();
      expect(screen.queryByRole('button', { name: /^(Tạm ngưng|Bật lại|Xóa thành viên|Đặt )/ })).toBeNull();
      expect(screen.getByText('Trưởng nhóm của tổ quản lý danh sách này.')).toBeTruthy();
      // BR-NEW-A: the role is shown locked, nobody can pick another one.
      expect(screen.getByLabelText('Vai trò của Người 2').getAttribute('title')).toBe('Vai trò cố định từ lúc vào tổ');
      cleanup();
    }
    // Only the administrator needs to know who is still waiting; a member is refused by the back end.
    expect(workspaceService.getPendingMembers).toHaveBeenCalledTimes(1);
  });

  it('the Leader adds someone who has an account: seated at once', async () => {
    const add = vi.spyOn(workspaceService, 'addMember').mockResolvedValue({ member: seat(5, 'producer'), pending: null });
    await open('u1');
    fireEvent.change(screen.getByLabelText('Gmail hoặc tên tài khoản'), { target: { value: ' nguoi5 ' } });
    fireEvent.change(within(screen.getByRole('form', { name: 'Thêm thành viên' })).getByRole('combobox'), { target: { value: 'PRODUCER' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào tổ' }));
    expect(await screen.findByText('Đã thêm Người 5 vào tổ.')).toBeTruthy();
    expect(add).toHaveBeenCalledWith('ws-1', { login: 'nguoi5', role: 'PRODUCER' });
    expect(workspaceService.getMembers).toHaveBeenCalledTimes(2);
  });

  it('a Gmail without an account waits for its first sign-in, and the Leader can cancel it', async () => {
    vi.spyOn(workspaceService, 'addMember').mockImplementation(async () => { pending = [WAITING]; return { member: null, pending: WAITING }; });
    const cancel = vi.spyOn(workspaceService, 'cancelPendingMember').mockImplementation(async () => { pending = []; });
    await open('u1');
    expect(screen.queryByRole('region', { name: 'Chờ đăng nhập lần đầu' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Gmail hoặc tên tài khoản'), { target: { value: 'binh@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào tổ' }));
    expect(await screen.findByText(/Đã gửi email mời binh@gmail.com/)).toBeTruthy();
    const waiting = await screen.findByRole('region', { name: 'Chờ đăng nhập lần đầu' });
    expect(waiting.textContent).toContain('Reviewer (Thẩm định) · mời ngày 20/12/2026');
    await waitFor(() => expect((screen.getByRole('button', { name: 'Hủy lời mời binh@gmail.com' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Hủy lời mời binh@gmail.com' }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('ws-1', 'p1'));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Chờ đăng nhập lần đầu' })).toBeNull());
  });

  it('keeps what was typed and says why when the person cannot be added', async () => {
    vi.spyOn(workspaceService, 'addMember').mockRejectedValue(new Error('Quản trị viên đã thu hồi quyền đăng nhập của a@gmail.com. Hãy liên hệ quản trị viên để khôi phục.'));
    await open('u1');
    const input = screen.getByLabelText('Gmail hoặc tên tài khoản') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'a@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào tổ' }));
    expect((await screen.findByRole('alert')).textContent).toContain('thu hồi quyền đăng nhập');
    expect(input.value).toBe('a@gmail.com');
  });

  it('hands the designation over after a warning, and the former Leader no longer manages', async () => {
    const update = vi.spyOn(workspaceService, 'updateMember').mockImplementation(async () => {
      members = TEAM.map((m) => ({ ...m, isLeader: m.id === 'm2' }));
      return members[1];
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    await open('u1');
    const transfer = () => fireEvent.click(screen.getByRole('button', { name: 'Đặt Người 2 làm trưởng nhóm' }));
    transfer();
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Bạn sẽ không quản lý thành viên của tổ này nữa'));
    expect(update).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0)); // the action guard releases
    transfer();
    expect(await screen.findByText('Người 2 là trưởng nhóm của tổ.')).toBeTruthy();
    // One call: the back end moves the designation in one transaction.
    expect(update.mock.calls).toEqual([['ws-1', 'm2', { isLeader: true }]]);
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Thêm thành viên' })).toBeNull());
  });

  it('switches off and removes members, but never the last person of a role nor the Leader', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const update = vi.spyOn(workspaceService, 'updateMember').mockResolvedValue(TEAM[1]);
    const remove = vi.spyOn(workspaceService, 'removeMember').mockResolvedValue(true);
    await open('u1');
    const onlyProducer = screen.getByRole('button', { name: 'Tạm ngưng Người 3' }) as HTMLButtonElement;
    expect(onlyProducer.disabled).toBe(true);
    expect(onlyProducer.title).toContain('Producer (Dựng video) duy nhất');
    expect((screen.getByRole('button', { name: 'Xóa thành viên Người 3' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Xóa thành viên Người 1' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tạm ngưng Người 2' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('ws-1', 'm2', { status: 'INACTIVE' }));
    await screen.findByText('Đã tạm ngưng Người 2.');
    await waitFor(() => expect((screen.getByRole('button', { name: 'Xóa thành viên Người 4' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa thành viên Người 4' }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Đưa ra khỏi tổ' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('ws-1', 'm4'));
  });

  it('shows the back end refusal in Vietnamese when another change won the race (D10)', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(workspaceService, 'updateMember').mockRejectedValue(
      new Error('This change would leave the workspace without an active [REVIEWER]; give that role to another member first'));
    await open('u1');
    fireEvent.click(screen.getByRole('button', { name: 'Tạm ngưng Người 2' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('thiếu vai trò bắt buộc (Người duyệt)');
    expect(alert.textContent).not.toContain('This change would leave');
  });

  it('an administrator appoints a Leader only when none can act, and nothing else', async () => {
    members = [seat(1, 'writer', { isLeader: true, accountLocked: true }), seat(2, 'reviewer'), seat(3, 'producer', { status: 'INACTIVE' })];
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const update = vi.spyOn(workspaceService, 'updateMember').mockImplementation(async () => {
      members = [seat(1, 'writer', { accountLocked: true }), seat(2, 'reviewer', { isLeader: true })];
      return members[1];
    });
    await open('admin', true);
    expect(screen.getByRole('alert').textContent).toContain('không còn trưởng nhóm hoạt động');
    expect(screen.getByText('Tài khoản bị khóa')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /làm trưởng nhóm$/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^(Tạm ngưng|Bật lại|Xóa thành viên)/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Đặt Người 2 làm trưởng nhóm' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('ws-1', 'm2', { isLeader: true }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /làm trưởng nhóm$/ })).toBeNull());
  });
});
