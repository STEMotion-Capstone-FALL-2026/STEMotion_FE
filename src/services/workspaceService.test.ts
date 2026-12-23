import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { workspaceService } from './workspaceService';

describe('workspaceService', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    workspaceService.clearCache();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  const mockJson = (status: number, payload: unknown) =>
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: String(status),
      text: () => Promise.resolve(JSON.stringify(payload)),
    } as unknown as Response);

  it('getMyWorkspaces fetches and maps workspace summary with role and leader', async () => {
    const rawWorkspaces = [
      {
        id: 'ws-1',
        name: 'Tổ Vật Lý',
        department: 'Vật Lý',
        membersCount: 3,
        activeProjects: 2,
        myRole: 'WRITER',
        isLeader: true,
      },
    ];
    global.fetch = mockJson(200, rawWorkspaces) as typeof fetch;

    const list = await workspaceService.getMyWorkspaces();

    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('ws-1');
    expect(list[0].myRole).toBe('writer');
    expect(list[0].isLeader).toBe(true);
  });

  it('resolveActiveWorkspaceId returns cached workspace if present in mine', async () => {
    const rawWorkspaces = [
      { id: 'ws-1', name: 'Tổ A', membersCount: 1, activeProjects: 0, myRole: 'WRITER', isLeader: false },
      { id: 'ws-2', name: 'Tổ B', membersCount: 2, activeProjects: 1, myRole: 'REVIEWER', isLeader: true },
    ];
    global.fetch = mockJson(200, rawWorkspaces) as typeof fetch;
    workspaceService.setActiveWorkspaceId('ws-2');

    const activeId = await workspaceService.resolveActiveWorkspaceId();

    expect(activeId).toBe('ws-2');
  });

  it('resolves an Admin selection outside their own memberships', async () => {
    const all = vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'B', name: 'B', membersCount: 0, activeProjects: 0, status: 'ACTIVE' },
    ]);
    const mine = vi.spyOn(workspaceService, 'getMyWorkspaces');
    workspaceService.setActiveWorkspaceId('B');
    await expect(workspaceService.resolveActiveWorkspaceId('all')).resolves.toBe('B');
    expect(all).toHaveBeenCalledOnce();
    expect(mine).not.toHaveBeenCalled();
    expect(workspaceService.getCachedWorkspaceId()).toBe('B');
  });

  it('resolveActiveWorkspaceId returns first workspace if cached is absent', async () => {
    const rawWorkspaces = [
      { id: 'ws-1', name: 'Tổ A', membersCount: 1, activeProjects: 0, myRole: 'WRITER', isLeader: false },
    ];
    global.fetch = mockJson(200, rawWorkspaces) as typeof fetch;

    const activeId = await workspaceService.resolveActiveWorkspaceId();

    expect(activeId).toBe('ws-1');
  });

  it('keeps the Admin selection when the workspace list is unavailable', async () => {
    global.fetch = mockJson(503, { message: 'Unavailable' }) as typeof fetch;
    workspaceService.setActiveWorkspaceId('B');
    await expect(workspaceService.resolveActiveWorkspaceId('all')).rejects.toMatchObject({ status: 503 });
    expect(workspaceService.getCachedWorkspaceId()).toBe('B');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('resolveActiveWorkspaceId returns null without calling POST /workspaces when mine is empty', async () => {
    global.fetch = mockJson(200, []) as typeof fetch;

    const activeId = await workspaceService.resolveActiveWorkspaceId();

    expect(activeId).toBeNull();
    // Verify fetch was NOT called with POST /workspaces
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces/mine'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('createWorkspace calls POST /workspaces with leader details', async () => {
    const createdRaw = {
      id: 'ws-new',
      name: 'Tổ Hóa Học',
      department: 'Hóa',
      membersCount: 1,
      activeProjects: 0,
      myRole: 'WRITER',
      isLeader: true,
    };
    global.fetch = mockJson(201, createdRaw) as typeof fetch;

    const res = await workspaceService.createWorkspace({
      name: 'Tổ Hóa Học',
      department: 'Hóa',
      leaderUserId: 'user-leader-1',
      leaderRole: 'WRITER',
    });

    expect(res.id).toBe('ws-new');
    expect(res.name).toBe('Tổ Hóa Học');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Tổ Hóa Học',
          department: 'Hóa',
          leaderUserId: 'user-leader-1',
          leaderRole: 'WRITER',
        }),
      })
    );
  });

  it('createWorkspace sends members when provided', async () => {
    const createdRaw = {
      id: 'ws-team',
      name: 'Tổ Lý',
      department: 'Vật Lý',
      membersCount: 3,
      activeProjects: 0,
      myRole: null,
      isLeader: false,
    };
    global.fetch = mockJson(201, createdRaw) as typeof fetch;

    const res = await workspaceService.createWorkspace({
      name: 'Tổ Lý',
      department: 'Vật Lý',
      leaderUserId: 'leader-1',
      leaderRole: 'WRITER',
      members: [
        { userId: 'u-reviewer', role: 'REVIEWER' },
        { userId: 'u-producer', role: 'PRODUCER' },
      ],
    });

    expect(res.id).toBe('ws-team');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Tổ Lý',
          department: 'Vật Lý',
          leaderUserId: 'leader-1',
          leaderRole: 'WRITER',
          members: [
            { userId: 'u-reviewer', role: 'REVIEWER', isLeader: false },
            { userId: 'u-producer', role: 'PRODUCER', isLeader: false },
          ],
        }),
      })
    );
  });

  it('getMembers fetches and maps member details including isLeader and status', async () => {
    const rawMembers = [
      {
        id: 'm-1',
        userId: 'u-1',
        name: 'Nguyen Van A',
        email: 'a@example.com',
        role: 'WRITER',
        status: 'ACTIVE',
        isLeader: true,
      },
      {
        id: 'm-2',
        userId: 'u-2',
        name: 'Tran Van B',
        email: 'b@example.com',
        role: 'REVIEWER',
        status: 'INACTIVE',
        isLeader: false,
      },
    ];
    global.fetch = mockJson(200, rawMembers) as typeof fetch;

    const members = await workspaceService.getMembers('ws-1');

    expect(members).toHaveLength(2);
    expect(members[0].role).toBe('writer');
    expect(members[0].isLeader).toBe(true);
    expect(members[0].status).toBe('ACTIVE');
    expect(members[1].role).toBe('reviewer');
    expect(members[1].isLeader).toBe(false);
    expect(members[1].status).toBe('INACTIVE');
  });

  it('addMember sends a Gmail or account name and tells a seated member from a waiting one', async () => {
    const rawMember = {
      id: 'm-3', userId: 'u-3', name: 'Le Van C', email: 'c@example.com', role: 'PRODUCER', status: 'ACTIVE', isLeader: false, accountLocked: false,
    };
    global.fetch = mockJson(201, { member: rawMember, pending: null }) as typeof fetch;
    const seated = await workspaceService.addMember('ws-1', { login: 'le.van.c', role: 'producer' });
    expect(seated.member).toMatchObject({ id: 'm-3', role: 'producer', accountLocked: false });
    expect(seated.pending).toBeNull();
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces/ws-1/members'),
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ login: 'le.van.c', role: 'PRODUCER' }) })
    );

    const waiting = { id: 'p-1', fullName: null, email: 'd@gmail.com', role: 'WRITER', isLeader: false, revoked: false, createdAt: '2026-12-23T08:00:00' };
    global.fetch = mockJson(201, { member: null, pending: waiting }) as typeof fetch;
    expect(await workspaceService.addMember('ws-1', { login: 'd@gmail.com', role: 'writer' })).toEqual({ member: null, pending: waiting });
  });

  it('reads and cancels the seats waiting for a first sign-in', async () => {
    global.fetch = mockJson(200, []) as typeof fetch;
    expect(await workspaceService.getPendingMembers('ws-1')).toEqual([]);
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/workspaces/ws-1/members/pending'), expect.anything());
    global.fetch = mockJson(204, {}) as typeof fetch;
    await workspaceService.cancelPendingMember('ws-1', 'p-1');
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/workspaces/ws-1/members/pending/p-1'), expect.objectContaining({ method: 'DELETE' }));
  });

  it('updateMember patches status and leader, never the role (BR-NEW-A)', async () => {
    const rawUpdated = {
      id: 'm-1',
      userId: 'u-1',
      name: 'Nguyen Van A',
      email: 'a@example.com',
      role: 'REVIEWER',
      status: 'ACTIVE',
      isLeader: true,
    };
    global.fetch = mockJson(200, rawUpdated) as typeof fetch;

    const updated = await workspaceService.updateMember('ws-1', 'm-1', {
      status: 'active',
      isLeader: true,
    });

    expect(updated.role).toBe('reviewer');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces/ws-1/members/m-1'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACTIVE', isLeader: true }),
      })
    );
  });

  it('BR-NEW-D: a workspace is never deleted; its status is changed with a reason and read back', async () => {
    expect((workspaceService as any).deleteWorkspace).toBeUndefined();
    global.fetch = mockJson(200, {
      id: 'ws-1', name: 'Tổ A', membersCount: 3, activeProjects: 1, status: 'ARCHIVED', statusReason: 'Giải thể',
    }) as typeof fetch;

    const updated = await workspaceService.updateWorkspaceStatus('ws-1', 'ARCHIVED', '  Giải thể  ');

    expect(updated.status).toBe('ARCHIVED');
    expect(updated.statusReason).toBe('Giải thể');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces/ws-1/status'),
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'ARCHIVED', reason: 'Giải thể' }) })
    );
    expect(workspaceService._toWorkspaceSummary({ id: 'x', name: 'x' }).status).toBe('ACTIVE');
  });

  it('removeMember deletes member seat', async () => {
    global.fetch = mockJson(204, {}) as typeof fetch;

    const ok = await workspaceService.removeMember('ws-1', 'm-1');

    expect(ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/workspaces/ws-1/members/m-1'),
      expect.objectContaining({ method: 'DELETE' })
    );
  });
});
