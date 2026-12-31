import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProposeProjectModal } from './ProposeProjectModal';
import { LeaderDashboardModal } from './LeaderDashboardModal';
import { ProjectTeamModal } from './ProjectTeamModal';
import { collabService } from '../../services/collabService';
import { workspaceService } from '../../services/workspaceService';
import { ApiError } from '../../services/apiClient';
import { AppToaster } from '../layout/ToastContainer';
import { answerConfirm } from '../../test/select';
import { dismissAppToast } from '../../lib/toast';

afterEach(() => { dismissAppToast(); cleanup(); vi.restoreAllMocks(); });

import { pickHeatOutcome } from '../curriculum/curriculumTestKit';

describe('proposing a project (UC-29)', () => {
  it('sends the proposal to the workspace and closes', async () => {
    const propose = vi.spyOn(collabService, 'propose').mockResolvedValue({ id: 'p1', status: 'PENDING' } as any);
    const close = vi.fn();
    render(<ProposeProjectModal isOpen workspaceId="ws1" onClose={close} />);
    fireEvent.change(screen.getByLabelText('Tên dự án'), { target: { value: 'Bình giữ nhiệt mini' } });
    expect(screen.getByRole('button', { name: 'Gửi đề xuất' }).hasAttribute('disabled')).toBe(true);
    await pickHeatOutcome();
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đề xuất' }));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(propose).toHaveBeenCalledWith('ws1', { title: 'Bình giữ nhiệt mini', curriculumCode: 'KHTN8.49.8' });
  });

  it('a name of spaces only does not count; the name is sent without its outer spaces', async () => {
    const propose = vi.spyOn(collabService, 'propose').mockResolvedValue({ id: 'p1', status: 'PENDING' } as any);
    render(<ProposeProjectModal isOpen workspaceId="ws1" onClose={() => undefined} />);
    await pickHeatOutcome();
    fireEvent.change(screen.getByLabelText('Tên dự án'), { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: 'Gửi đề xuất' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Tên dự án'), { target: { value: '  B  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đề xuất' }));
    await waitFor(() => expect(propose).toHaveBeenCalledWith('ws1', { title: 'B', curriculumCode: 'KHTN8.49.8' }));
  });

  it('keeps the form and shows the error when sending fails', async () => {
    vi.spyOn(collabService, 'propose').mockRejectedValue(new Error('Offline'));
    const close = vi.fn();
    render(<><AppToaster /><ProposeProjectModal isOpen workspaceId="ws1" onClose={close} /></>);
    fireEvent.change(screen.getByLabelText('Tên dự án'), { target: { value: 'Bình giữ nhiệt mini' } });
    expect(screen.getByRole('button', { name: 'Gửi đề xuất' }).hasAttribute('disabled')).toBe(true);
    await pickHeatOutcome();
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đề xuất' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Offline');
    expect(close).not.toHaveBeenCalled();
  });
});

describe('Leader dashboard (UC-33)', () => {
  it('lists pending proposals, approves one and shows blockers on the board', async () => {
    vi.spyOn(collabService, 'leaderDashboard').mockResolvedValue({
      pendingProposals: [{ id: 'p1', title: 'Đòn bẩy', proposerName: 'Lan', subject: 'Physics', status: 'PENDING' } as any],
      pendingJoinRequests: [],
      board: { DRAFT: [{ projectId: 'c1', title: 'Mạch điện', workspaceId: 'ws1', stage: 'DRAFT', ownerId: 'u1', ownerName: 'Minh', blockers: ['MISSING_ROLE:REVIEWER', 'OPEN_NOTES:2'] }] },
    });
    const approve = vi.spyOn(collabService, 'approveProposal').mockResolvedValue({} as any);
    const changed = vi.fn();
    render(<LeaderDashboardModal isOpen onClose={() => undefined} onChanged={changed} />);
    expect(await screen.findByText('Đòn bẩy')).toBeTruthy();
    expect(screen.getByText('Chưa đối chiếu chương trình')).toBeTruthy();
    expect(screen.getByText('Thiếu Reviewer')).toBeTruthy();
    expect(screen.getByText('2 nhận xét chưa sửa')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt' }));
    expect(approve).not.toHaveBeenCalled();
    await answerConfirm('Duyệt đề xuất');
    await waitFor(() => expect(approve).toHaveBeenCalledWith('p1'));
    await waitFor(() => expect(changed).toHaveBeenCalled());
  });

  it('does not approve a proposal when the Leader cancels the confirmation', async () => {
    vi.spyOn(collabService, 'leaderDashboard').mockResolvedValue({
      pendingProposals: [{ id: 'p1', title: 'Đòn bẩy', subject: 'Physics', status: 'PENDING' } as any], pendingJoinRequests: [], board: {},
    });
    const approve = vi.spyOn(collabService, 'approveProposal').mockResolvedValue({} as any);
    render(<LeaderDashboardModal isOpen onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
    await answerConfirm('Hủy');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Duyệt đề xuất' })).toBeNull());
    expect(approve).not.toHaveBeenCalled();
  });

  it('D12: a Leader cannot approve their own join request, and can reject one with a reason', async () => {
    vi.spyOn(collabService, 'leaderDashboard').mockResolvedValue({
      pendingProposals: [],
      pendingJoinRequests: [
        { id: 'j1', projectId: 'c1', projectTitle: 'Mạch điện', userId: 'me', userName: 'Tôi', role: 'WRITER', status: 'PENDING' } as any,
        { id: 'j2', projectId: 'c1', projectTitle: 'Mạch điện', userId: 'u2', userName: 'Minh', role: 'REVIEWER', status: 'PENDING' } as any,
      ],
      board: {},
    });
    const reject = vi.spyOn(collabService, 'rejectJoin').mockResolvedValue({} as any);
    render(<LeaderDashboardModal isOpen currentUserId="me" onClose={() => undefined} />);
    const approves = await screen.findAllByRole('button', { name: 'Duyệt' });
    expect(approves[0].hasAttribute('disabled')).toBe(true);
    expect(approves[1].hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getAllByRole('button', { name: 'Từ chối' })[1]);
    fireEvent.change(screen.getByLabelText('Lý do từ chối yêu cầu tham gia'), { target: { value: 'Đủ người' } });
    await answerConfirm('Từ chối');
    await waitFor(() => expect(reject).toHaveBeenCalledWith('j2', 'Đủ người'));
  });

  it('a reason of spaces only cannot reject a proposal; one character can', async () => {
    vi.spyOn(collabService, 'leaderDashboard').mockResolvedValue({
      pendingProposals: [{ id: 'p1', title: 'Đòn bẩy', subject: 'Physics', status: 'PENDING' } as any], pendingJoinRequests: [], board: {},
    });
    const reject = vi.spyOn(collabService, 'rejectProposal').mockResolvedValue({} as any);
    render(<LeaderDashboardModal isOpen onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));
    const send = screen.getByRole('button', { name: 'Từ chối' });
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: '   ' } });
    expect(send.hasAttribute('disabled')).toBe(true);
    fireEvent.click(send);
    expect(reject).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'x' } });
    expect(send.hasAttribute('disabled')).toBe(false);
    fireEvent.click(send);
    await waitFor(() => expect(reject).toHaveBeenCalledWith('p1', 'x'));
  });

  it('asks for a reason before rejecting a proposal', async () => {
    vi.spyOn(collabService, 'leaderDashboard').mockResolvedValue({
      pendingProposals: [{ id: 'p1', title: 'Đòn bẩy', subject: 'Physics', status: 'PENDING' } as any], pendingJoinRequests: [], board: {},
    });
    const reject = vi.spyOn(collabService, 'rejectProposal').mockResolvedValue({} as any);
    render(<LeaderDashboardModal isOpen onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));
    const send = screen.getByRole('button', { name: 'Từ chối' });
    expect(send.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Trùng chủ đề' } });
    fireEvent.click(send);
    await waitFor(() => expect(reject).toHaveBeenCalledWith('p1', 'Trùng chủ đề'));
  });
});

describe('project team (UC-30, UC-32)', () => {
  it('lets a non-member ask to join with their workspace role, without picking another one (BR-NEW-A)', async () => {
    vi.spyOn(collabService, 'team').mockRejectedValue(new ApiError('Only members', 'FORBIDDEN', 403));
    vi.spyOn(collabService, 'joinRequests').mockResolvedValue([]);
    const join = vi.spyOn(collabService, 'requestJoin').mockResolvedValue({} as any);
    render(<ProjectTeamModal isOpen projectId="c1" currentUserId="u9" canManage={false} onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xin tham gia' }));
    expect(screen.queryByLabelText('Vai trò xin tham gia')).toBeNull();
    await waitFor(() => expect(join).toHaveBeenCalledWith('c1'));
  });

  it('shows missing roles and lets the Leader revoke a member', async () => {
    vi.spyOn(collabService, 'team').mockResolvedValue({
      projectId: 'c1', usesProjectRoles: true, missingRoles: ['PRODUCER'],
      members: [{ userId: 'u1', name: 'Lan', role: 'WRITER', status: 'ACTIVE' }, { userId: 'u2', name: 'Minh', role: 'REVIEWER', status: 'ACTIVE' }],
    });
    vi.spyOn(collabService, 'joinRequests').mockResolvedValue([]);
    vi.spyOn(collabService, 'contributions').mockResolvedValue({ projectId: 'c1', byMember: [], events: [] });
    const revoke = vi.spyOn(collabService, 'revoke').mockResolvedValue({} as any);
    vi.spyOn(collabService, 'lease').mockResolvedValue({ resourceType: 'SCRIPT_DRAFT', projectId: 'c1', held: false, mine: false, required: true });
    render(<ProjectTeamModal isOpen projectId="c1" currentUserId="leader" canManage onClose={() => undefined} />);
    expect(await screen.findByText('Cần thêm Producer trước khi nộp kịch bản.')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Thu hồi' })[1]);
    await answerConfirm('Thu hồi');
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('c1', 'u2'));
  });

  it('lets a Leader who is not a project member join, and release an edit lease held by someone else', async () => {
    vi.spyOn(collabService, 'team').mockResolvedValue({
      projectId: 'c1', usesProjectRoles: true, missingRoles: [],
      members: [{ userId: 'u1', name: 'Lan', role: 'WRITER', status: 'ACTIVE' }],
    });
    vi.spyOn(collabService, 'joinRequests').mockResolvedValue([]);
    vi.spyOn(collabService, 'contributions').mockResolvedValue({ projectId: 'c1', byMember: [], events: [] });
    vi.spyOn(collabService, 'lease').mockImplementation(async (_id, type) =>
      type === 'script-draft'
        ? { resourceType: 'SCRIPT_DRAFT', projectId: 'c1', holderId: 'u1', holderName: 'Lan', held: true, mine: false, required: true }
        : { resourceType: 'COMPOSITION', projectId: 'c1', held: false, mine: false, required: true });
    const release = vi.spyOn(collabService, 'releaseLease').mockResolvedValue({} as any);
    const join = vi.spyOn(collabService, 'requestJoin').mockResolvedValue({} as any);
    render(<ProjectTeamModal isOpen projectId="c1" currentUserId="leader" canManage onClose={() => undefined} />);
    expect(await screen.findByText(/Lan đang giữ quyền chỉnh sửa bản nháp kịch bản/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Gỡ khóa' }));
    await answerConfirm('Gỡ khóa');
    await waitFor(() => expect(release).toHaveBeenCalledWith('c1', 'script-draft', true));
    fireEvent.click(screen.getByRole('button', { name: 'Tham gia dự án' }));
    await waitFor(() => expect(join).toHaveBeenCalledWith('c1'));
  });

  it('displays only members who actually contributed to a shared-workspace project (with optional Workspace toggle)', async () => {
    vi.spyOn(collabService, 'team').mockResolvedValue({
      projectId: 'c-legacy', usesProjectRoles: false, missingRoles: [], members: [],
    });
    vi.spyOn(collabService, 'joinRequests').mockResolvedValue([]);
    vi.spyOn(collabService, 'contributions').mockResolvedValue({
      projectId: 'c-legacy',
      byMember: [{ actorId: 'u1', actorName: 'Cô Lan', total: 4, byType: { SCRIPT_EDIT: 4 } }],
      events: [],
    });
    vi.spyOn(workspaceService, 'getMembers').mockResolvedValue([
      { id: 'm1', userId: 'u1', name: 'Cô Lan', email: 'lan@stem.vn', role: 'writer', status: 'ACTIVE', isLeader: false },
      { id: 'm2', userId: 'u2', name: 'Thầy Minh', email: 'minh@stem.vn', role: 'reviewer', status: 'ACTIVE', isLeader: true },
    ]);

    render(<ProjectTeamModal isOpen projectId="c-legacy" workspaceId="ws-1" currentUserId="u1" canManage={false} onClose={() => undefined} />);
    expect(await screen.findByText('Cô Lan')).toBeTruthy();
    expect(screen.getByText('4 thao tác')).toBeTruthy();
    // Workspace member who never touched this project is hidden by default
    expect(screen.queryByText('Thầy Minh')).toBeNull();

    // Optional toggle reveals full Workspace members if desired
    fireEvent.click(screen.getByRole('button', { name: /Xem cả không gian làm việc/ }));
    expect(screen.getByText('Thầy Minh')).toBeTruthy();
  });
});
