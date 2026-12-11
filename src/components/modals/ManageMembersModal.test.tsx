import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManageMembersModal } from './ManageMembersModal';
import { workspaceService, WorkspaceMemberDto } from '../../services';
import { AppToaster } from '../layout/ToastContainer';
import { dismissAppToast } from '../../lib/toast';

afterEach(() => {
  dismissAppToast();
  cleanup();
  vi.restoreAllMocks();
});

const mockMembers: WorkspaceMemberDto[] = [
  { id: 'm1', userId: 'u1', name: 'User Writer', email: 'writer@test.com', role: 'writer', status: 'ACTIVE', isLeader: true },
  { id: 'm2', userId: 'u2', name: 'User Reviewer', email: 'reviewer@test.com', role: 'reviewer', status: 'ACTIVE', isLeader: false },
  { id: 'm3', userId: 'u3', name: 'User Producer', email: 'producer@test.com', role: 'producer', status: 'ACTIVE', isLeader: false },
];

describe('ManageMembersModal RBAC and error handling (M15, D10, D11)', () => {
  it('Leader view: read-only member list (cannot edit roles, add/remove, toggle status/leader) and does not fetch candidates', async () => {
    const getMembersSpy = vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    const getCandidatesSpy = vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    const getAllWorkspacesSpy = vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getMyWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, isLeader: true, status: 'ACTIVE' },
    ]);

    render(
      <ManageMembersModal
        isOpen={true}
        onClose={vi.fn()}
        workspaceId="ws-1"
        workspaceName="Tổ Toán"
        isAdmin={false}
        isCurrentUserAdminOrLeader={true}
      />
    );

    await screen.findByText('User Writer');
    expect(getMembersSpy).toHaveBeenCalledWith('ws-1');
    // Candidates & all-workspaces must not be fetched for Leader (would 403 on BE)
    expect(getCandidatesSpy).not.toHaveBeenCalled();
    expect(getAllWorkspacesSpy).not.toHaveBeenCalled();

    // Add member form must NOT be shown
    expect(screen.queryByText('Gán thành viên mới vào nhóm')).toBeNull();

    // BR-NEW-A: the role is shown locked, nobody can pick another one
    const role = screen.getByLabelText('Vai trò của User Writer');
    expect(role.tagName).not.toBe('SELECT');
    expect(role.getAttribute('title')).toBe('Vai trò cố định từ lúc vào workspace');
    expect(screen.queryAllByRole('combobox', { name: /Vai trò của/ })).toHaveLength(0);
    expect(screen.getByText('Writer')).toBeTruthy();
    expect(screen.getByText('Reviewer')).toBeTruthy();
    expect(screen.getByText('Producer')).toBeTruthy();

    // Admin-only actions must be hidden
    expect(screen.queryByText('+ Làm Trưởng nhóm')).toBeNull();
    expect(screen.queryByText('Chuyển làm Trưởng nhóm')).toBeNull();
    expect(screen.queryByText('Trưởng nhóm duy nhất')).toBeNull();
    expect(screen.queryByText('Bỏ Trưởng nhóm')).toBeNull();
    expect(screen.queryByText('Vô hiệu hóa')).toBeNull();
    expect(screen.queryByText('Tắt')).toBeNull();
    expect(screen.queryByLabelText('Xóa thành viên User Writer')).toBeNull();
  });

  it('Admin view: displays candidates, add member form, and single-leader controls', async () => {
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    const getCandidatesSpy = vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([
      { id: 'u4', fullName: 'Candidate User', email: 'cand@test.com' },
    ]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('User Reviewer');
    expect(getCandidatesSpy).toHaveBeenCalledWith('ws-1');

    // Add member form is visible and disables "Trưởng nhóm" checkbox while an active leader exists
    expect(screen.getByText('Gán thành viên mới vào nhóm')).toBeTruthy();
    const leaderCheckbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(leaderCheckbox.disabled).toBe(true);
    expect(leaderCheckbox.checked).toBe(false);

    // Admin controls are visible; the role stays a locked label even for the administrator (BR-NEW-A).
    // The sole active leader cannot be demoted directly, others show the transfer button.
    expect(screen.getByLabelText('Vai trò của User Writer').tagName).not.toBe('SELECT');
    const soleLeaderBtn = screen.getByRole('button', { name: 'Trưởng nhóm duy nhất' }) as HTMLButtonElement;
    expect(soleLeaderBtn.disabled).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Chuyển làm Trưởng nhóm' })).toHaveLength(2);
    expect(screen.getAllByText('Tắt').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Xóa thành viên User Writer')).toBeTruthy();
  });

  it('transfers leadership atomically: promotes new leader first, then demotes previous leader', async () => {
    const getMembersSpy = vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const updateMemberSpy = vi.spyOn(workspaceService, 'updateMember').mockResolvedValue({
      ...mockMembers[1],
      isLeader: true,
    });

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('User Reviewer');
    const transferButtons = screen.getAllByRole('button', { name: 'Chuyển làm Trưởng nhóm' });
    fireEvent.click(transferButtons[0]);

    await screen.findByText(/Đã chuyển quyền Trưởng nhóm sang User Reviewer/);
    expect(updateMemberSpy).toHaveBeenNthCalledWith(1, 'ws-1', 'm2', { isLeader: true });
    expect(updateMemberSpy).toHaveBeenNthCalledWith(2, 'ws-1', 'm1', { isLeader: false });
    expect(updateMemberSpy).toHaveBeenCalledTimes(2);
    expect(getMembersSpy).toHaveBeenCalledTimes(2);
  });

  it('prevents appointing an INACTIVE member as leader', async () => {
    const membersWithInactive: WorkspaceMemberDto[] = [
      mockMembers[0],
      { ...mockMembers[1], status: 'INACTIVE' },
      mockMembers[2],
    ];
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(membersWithInactive);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const updateMemberSpy = vi.spyOn(workspaceService, 'updateMember');

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('User Reviewer');
    const transferButtons = screen.getAllByRole('button', { name: 'Chuyển làm Trưởng nhóm' }) as HTMLButtonElement[];
    expect(transferButtons[0].disabled).toBe(true); // User Reviewer (INACTIVE)
    expect(transferButtons[1].disabled).toBe(false); // User Producer (ACTIVE)
    fireEvent.click(transferButtons[0]);
    expect(updateMemberSpy).not.toHaveBeenCalled();
  });

  it('warns when legacy workspace has >1 leader and demotes all previous leaders on transfer', async () => {
    const legacyTwoLeaders: WorkspaceMemberDto[] = [
      { ...mockMembers[0], isLeader: true },
      { ...mockMembers[1], isLeader: true },
      { ...mockMembers[2], isLeader: false },
    ];
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(legacyTwoLeaders);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const updateMemberSpy = vi.spyOn(workspaceService, 'updateMember').mockResolvedValue({
      ...mockMembers[2],
      isLeader: true,
    });

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText(/Nhóm hiện đang có/);
    // Both existing leaders can be demoted individually while >1 exists
    expect(screen.getAllByRole('button', { name: 'Bỏ Trưởng nhóm' })).toHaveLength(2);

    // Transferring to User Producer promotes m3 first and demotes both m1 and m2
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển làm Trưởng nhóm' }));
    await screen.findByText(/Đã chuyển quyền Trưởng nhóm sang User Producer/);
    expect(updateMemberSpy).toHaveBeenNthCalledWith(1, 'ws-1', 'm3', { isLeader: true });
    expect(updateMemberSpy).toHaveBeenNthCalledWith(2, 'ws-1', 'm1', { isLeader: false });
    expect(updateMemberSpy).toHaveBeenNthCalledWith(3, 'ws-1', 'm2', { isLeader: false });
  });

  it('allows appointing a new member as leader when workspace has no active leader', async () => {
    const noLeaderMembers: WorkspaceMemberDto[] = [
      { ...mockMembers[0], isLeader: false },
      { ...mockMembers[1], isLeader: false },
      { ...mockMembers[2], isLeader: false },
    ];
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(noLeaderMembers);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([
      { id: 'u4', fullName: 'Candidate User', email: 'cand@test.com' },
    ]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const addMemberSpy = vi.spyOn(workspaceService, 'addMember').mockResolvedValue({
      id: 'm4',
      userId: 'u4',
      name: 'Candidate User',
      email: 'cand@test.com',
      role: 'writer',
      status: 'ACTIVE',
      isLeader: true,
    });

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('User Writer');
    const leaderCheckbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(leaderCheckbox.disabled).toBe(false);
    fireEvent.click(leaderCheckbox);
    vi.spyOn(window, 'confirm').mockReturnValue(true); // BR-NEW-A role confirmation
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm' }));

    await screen.findByText(/Đã thêm thành viên và bổ nhiệm làm Trưởng nhóm/);
    expect(addMemberSpy).toHaveBeenCalledWith('ws-1', {
      userId: 'u4',
      role: 'WRITER',
      isLeader: true,
    });
  });

  it('disables Tắt and delete for the only active holder of a role, with the reason (D10)', async () => {
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, isLeader: true, status: 'ACTIVE' },
    ]);
    const updateSpy = vi.spyOn(workspaceService, 'updateMember');

    render(
      <ManageMembersModal
        isOpen={true}
        onClose={vi.fn()}
        workspaceId="ws-1"
        workspaceName="Tổ Toán"
        isAdmin={true}
        isCurrentUserAdminOrLeader={true}
      />
    );

    await screen.findByText('User Reviewer');
    const toggle = screen.getAllByText('Tắt')[1] as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(toggle.title).toContain('Người duyệt duy nhất');
    const remove = screen.getByLabelText('Xóa thành viên User Reviewer') as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    fireEvent.click(toggle);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('displays backend error message when Admin member role update violates role coverage (D10)', async () => {
    // Two active reviewers on screen: the FE lets it through, the back end may still refuse (another change won).
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue([
      ...mockMembers,
      { id: 'm5', userId: 'u5', name: 'Second Reviewer', email: 'r2@test.com', role: 'reviewer', status: 'ACTIVE', isLeader: false },
    ]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, isLeader: true, status: 'ACTIVE' },
    ]);
    const errorMsg = 'This change would leave the workspace without an active [REVIEWER]; give that role to another member first';
    const updateSpy = vi.spyOn(workspaceService, 'updateMember').mockRejectedValue(new Error(errorMsg));

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('User Reviewer');
    fireEvent.click(screen.getAllByText('Tắt')[1]);

    await screen.findByRole('alert');
    expect(screen.getByRole('alert').textContent).toContain('thiếu vai trò bắt buộc (Người duyệt)');
    expect(screen.getByRole('alert').textContent).toContain('Hãy thêm một thành viên có vai trò đó');
    expect(screen.getByRole('alert').textContent).not.toContain('This change would leave');
    expect(updateSpy).toHaveBeenCalledWith('ws-1', 'm2', { status: 'INACTIVE' });
  });

  it('BR-NEW-A: adding a member asks to confirm the role, which cannot change afterwards', async () => {
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([
      { id: 'u4', fullName: 'Candidate User', email: 'cand@test.com' },
    ]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const addSpy = vi.spyOn(workspaceService, 'addMember').mockResolvedValue({} as any);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);

    render(
      <>
        <AppToaster />
        <ManageMembersModal
          isOpen={true}
          onClose={vi.fn()}
          workspaceId="ws-1"
          workspaceName="Tổ Toán"
          isAdmin={true}
          isCurrentUserAdminOrLeader={true}
        />
      </>
    );

    await screen.findByText('Candidate User (cand@test.com)');
    const form = screen.getByText('Gán thành viên mới vào nhóm').closest('form')!;
    fireEvent.change(form.querySelector('select')!, { target: { value: 'u4' } });

    fireEvent.submit(form);
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('không đổi được sau khi thêm'));
    expect(addSpy).not.toHaveBeenCalled();
    // Let the action guard release before the second attempt.
    await new Promise((resolve) => setTimeout(resolve, 0));

    fireEvent.submit(form);
    await vi.waitFor(() =>
      expect(addSpy).toHaveBeenCalledWith('ws-1', { userId: 'u4', role: 'WRITER', isLeader: false })
    );
  });
});
