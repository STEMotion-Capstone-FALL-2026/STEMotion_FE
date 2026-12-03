import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManageMembersModal } from './ManageMembersModal';
import { workspaceService, WorkspaceMemberDto } from '../../services';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mockMembers: WorkspaceMemberDto[] = [
  { id: 'm1', userId: 'u1', name: 'User Writer', email: 'writer@test.com', role: 'writer', status: 'ACTIVE', isLeader: true },
  { id: 'm2', userId: 'u2', name: 'User Reviewer', email: 'reviewer@test.com', role: 'reviewer', status: 'ACTIVE', isLeader: false },
  { id: 'm3', userId: 'u3', name: 'User Producer', email: 'producer@test.com', role: 'producer', status: 'ACTIVE', isLeader: false },
];

describe('ManageMembersModal RBAC and error handling (M15, D10, D11)', () => {
  it('Leader view: hides add/remove/status/leader controls and does not fetch candidates', async () => {
    const getMembersSpy = vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    const getCandidatesSpy = vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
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
    // Candidates must not be fetched for Leader (would 403 on BE)
    expect(getCandidatesSpy).not.toHaveBeenCalled();

    // Add member form must NOT be shown
    expect(screen.queryByText('Gán thành viên mới vào nhóm')).toBeNull();

    // BR-NEW-A: the role is shown locked, nobody can pick another one
    const role = screen.getByLabelText('Vai trò của User Writer');
    expect(role.tagName).not.toBe('SELECT');
    expect(role.getAttribute('title')).toBe('Vai trò cố định từ lúc vào workspace');
    expect(screen.queryAllByRole('combobox', { name: /Vai trò của/ })).toHaveLength(0);

    // Admin-only actions must be hidden
    expect(screen.queryByText('+ Làm Trưởng nhóm')).toBeNull();
    expect(screen.queryByText('Bỏ Trưởng nhóm')).toBeNull();
    expect(screen.queryByText('Vô hiệu hóa')).toBeNull();
    expect(screen.queryByText('Tắt')).toBeNull();
    expect(screen.queryByLabelText('Xóa thành viên User Writer')).toBeNull();
  });

  it('Admin view: displays candidates, add member form, and full member controls', async () => {
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    const getCandidatesSpy = vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([
      { id: 'u4', fullName: 'Candidate User', email: 'cand@test.com' },
    ]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);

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

    await screen.findByText('User Writer');
    expect(getCandidatesSpy).toHaveBeenCalledWith('ws-1');

    // Add member form is visible
    expect(screen.getByText('Gán thành viên mới vào nhóm')).toBeTruthy();

    // Admin controls are visible; the role stays a locked label even for the administrator
    expect(screen.getByLabelText('Vai trò của User Writer').tagName).not.toBe('SELECT');
    expect(screen.getByText('Bỏ Trưởng nhóm')).toBeTruthy();
    expect(screen.getAllByText('Tắt').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Xóa thành viên User Writer')).toBeTruthy();
  });

  it('displays backend error message when member update violates role coverage (D10)', async () => {
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue(mockMembers);
    vi.spyOn(workspaceService, 'getCandidates').mockResolvedValue([]);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-1', name: 'Tổ Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    ]);
    const errorMsg = 'This change would leave the workspace without an active [REVIEWER]; give that role to another member first';
    const updateSpy = vi.spyOn(workspaceService, 'updateMember').mockRejectedValue(new Error(errorMsg));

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
    fireEvent.click(screen.getAllByText('Tắt')[1]);

    await screen.findByRole('alert');
    expect(screen.getByRole('alert').textContent).toContain(errorMsg);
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
      <ManageMembersModal
        isOpen={true}
        onClose={vi.fn()}
        workspaceId="ws-1"
        workspaceName="Tổ Toán"
        isAdmin={true}
        isCurrentUserAdminOrLeader={true}
      />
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
