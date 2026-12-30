/**
 * STEMotion Front-End - Workspace Service
 *
 * Scripts live inside a workspace on the backend, so every create/list call
 * needs a workspace id. This service resolves the active one and caches it
 * for the page load. Failures propagate: the studio would rather show an
 * error than operate against a workspace that does not exist.
 */

import { apiClient, ApiError } from './apiClient';
import { WorkspaceRole, WorkspaceStatus } from '../types/stem';

export interface WorkspaceSummary {
  id: string;
  name: string;
  department?: string;
  membersCount: number;
  activeProjects: number;
  myRole?: WorkspaceRole;
  isLeader?: boolean;
  /** BR-NEW-D: INACTIVE and ARCHIVED are read-only. */
  status: WorkspaceStatus;
  statusReason?: string | null;
  statusChangedAt?: string | null;
}

/** Read-only workspaces (INACTIVE, ARCHIVED) can be opened but nothing in them can change. */
export const isWorkspaceReadOnly = (w?: Pick<WorkspaceSummary, 'status'> | null): boolean =>
  Boolean(w && w.status !== 'ACTIVE');

export const WORKSPACE_STATUS_LABELS: Record<WorkspaceStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Tạm ngưng',
  ARCHIVED: 'Đã lưu trữ',
};

export interface WorkspaceMemberDto {
  id: string;
  userId?: string;
  name: string;
  email: string;
  username?: string | null;
  googleEmail?: string | null;
  role: WorkspaceRole;
  status: 'ACTIVE' | 'INACTIVE';
  isLeader: boolean;
  /** An administrator locked the account: the person cannot sign in. */
  accountLocked?: boolean;
}

/** Someone added by Gmail who has not signed in yet: their first sign-in seats them. */
export interface PendingMemberDto {
  id: string;
  /** Known for people named in the organisation's application. */
  fullName: string | null;
  email: string;
  role: string;
  isLeader: boolean;
  /** An administrator withdrew this Gmail's sign-in. */
  revoked: boolean;
  createdAt: string;
}

const ACTIVE_WORKSPACE_KEY = 'stemotion_active_workspace';

/** Per-page-load cache; cleared on sign-out so the next user starts clean. */
let cachedWorkspaces: WorkspaceSummary[] | null = null;
let cacheGeneration = 0;

export const workspaceService = {
  getCachedWorkspaceId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_WORKSPACE_KEY);
    } catch {
      return null;
    }
  },

  /** Drops the cache, e.g. after signing out or creating a workspace. */
  clearCache(): void {
    cacheGeneration++;
    cachedWorkspaces = null;
    try {
      localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    } catch {
      /* Storage may be unavailable. */
    }
  },

  /**
   * Fetches the list again next time, after a workspace was created. Unlike clearCache, a lookup
   * already running is not cancelled: the session has not changed.
   */
  forgetWorkspaceList(): void {
    cachedWorkspaces = null;
  },

  setActiveWorkspaceId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, id);
    } catch (e) {
      console.error('Failed to store active workspace', e);
    }
  },

  /**
   * Cached for the rest of the page load so a screen that asks twice does not
   * cost two round trips.
   */
  async getMyWorkspaces(forceRefresh = false): Promise<WorkspaceSummary[]> {
    if (forceRefresh) cachedWorkspaces = null;
    if (cachedWorkspaces) return cachedWorkspaces;
    const generation = cacheGeneration;
    const mine = await apiClient.get<any[]>('/workspaces/mine');
    const list = Array.isArray(mine) ? mine : [];
    const workspaces = list.map((w) => this._toWorkspaceSummary(w));
    if (generation === cacheGeneration) cachedWorkspaces = workspaces;
    return workspaces;
  },

  async getAllWorkspaces(): Promise<WorkspaceSummary[]> {
    try {
      const all = await apiClient.get<any[]>('/workspaces');
      return all.map(w => this._toWorkspaceSummary(w));
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 403) throw error;
      return this.getMyWorkspaces(true);
    }
  },

  /**
   * Returns the workspace to operate in.
   * Never auto-creates a workspace. Returns null if user is not in any workspace.
   */
  async resolveActiveWorkspaceId(scope: 'mine' | 'all' = 'mine'): Promise<string | null> {
    const generation = cacheGeneration;
    const accessible = scope === 'all' ? await this.getAllWorkspaces() : await this.getMyWorkspaces();
    if (generation !== cacheGeneration) throw new Error('Phiên làm việc đã thay đổi.');
    const cached = this.getCachedWorkspaceId();
    if (cached && accessible.some((workspace) => workspace.id === cached)) return cached;
    if (accessible.length > 0) {
      this.setActiveWorkspaceId(accessible[0].id);
      return accessible[0].id;
    }
    return null;
  },

  async createWorkspace(data: {
    name: string;
    department?: string;
    leaderUserId: string;
    leaderRole?: string;
    members?: Array<{ userId: string; role: string; isLeader?: boolean }>;
  }): Promise<WorkspaceSummary> {
    const payload: any = {
      name: data.name,
      department: data.department,
      leaderUserId: data.leaderUserId,
      leaderRole: data.leaderRole ? data.leaderRole.toUpperCase() : 'WRITER',
    };
    if (data.members && data.members.length > 0) {
      payload.members = data.members.map((m) => ({
        userId: m.userId,
        role: m.role.toUpperCase(),
        isLeader: Boolean(m.isLeader),
      }));
    }
    const created = await apiClient.post<any>('/workspaces', payload);
    this.forgetWorkspaceList();
    return this._toWorkspaceSummary(created);
  },

  async getWorkspaceById(id: string): Promise<WorkspaceSummary> {
    const raw = await apiClient.get<any>(`/workspaces/${id}`);
    return this._toWorkspaceSummary(raw);
  },

  async updateWorkspace(
    id: string,
    data: { name: string; department?: string; leaderUserId: string; leaderRole?: string }
  ): Promise<WorkspaceSummary> {
    const updated = await apiClient.put<any>(`/workspaces/${id}`, {
      name: data.name,
      department: data.department,
      leaderUserId: data.leaderUserId,
      leaderRole: data.leaderRole ? data.leaderRole.toUpperCase() : 'WRITER',
    });
    cachedWorkspaces = null;
    return this._toWorkspaceSummary(updated);
  },

  /**
   * A workspace is never deleted (BR-NEW-D): an administrator pauses (INACTIVE), archives or
   * reactivates it. A reason is required except for INACTIVE back to ACTIVE.
   */
  async updateWorkspaceStatus(id: string, status: WorkspaceStatus, reason?: string): Promise<WorkspaceSummary> {
    const updated = await apiClient.patch<any>(`/workspaces/${id}/status`, { status, reason: reason?.trim() || null });
    cachedWorkspaces = null;
    return this._toWorkspaceSummary(updated);
  },

  async getMembers(workspaceId: string): Promise<WorkspaceMemberDto[]> {
    const rawList = await apiClient.get<any[]>(`/workspaces/${workspaceId}/members`);
    return (rawList || []).map((m) => this._toMemberDto(m));
  },

  /** Leader (or an administrator, to read): who was added but has not signed in yet. */
  getPendingMembers(workspaceId: string): Promise<PendingMemberDto[]> {
    return apiClient.get<PendingMemberDto[]>(`/workspaces/${workspaceId}/members/pending`);
  },

  /** Leader: seats an existing account at once, or keeps a seat for a Gmail without one. */
  async addMember(
    workspaceId: string,
    data: { login: string; role: string }
  ): Promise<{ member: WorkspaceMemberDto | null; pending: PendingMemberDto | null }> {
    const added = await apiClient.post<any>(`/workspaces/${workspaceId}/members`, {
      login: data.login,
      role: data.role.toUpperCase(),
    });
    cachedWorkspaces = null;
    return { member: added.member ? this._toMemberDto(added.member) : null, pending: added.pending ?? null };
  },

  async cancelPendingMember(workspaceId: string, pendingId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/pending/${pendingId}`);
  },

  async updateMember(
    workspaceId: string,
    memberId: string,
    // No role here: a member's role is fixed once they join (BR-NEW-A, 409 ROLE_LOCKED).
    data: { status?: string; isLeader?: boolean }
  ): Promise<WorkspaceMemberDto> {
    const payload: any = {};
    if (data.status) payload.status = data.status.toUpperCase();
    if (data.isLeader !== undefined) payload.isLeader = data.isLeader;

    const member = await apiClient.patch<any>(`/workspaces/${workspaceId}/members/${memberId}`, payload);
    cachedWorkspaces = null;
    return this._toMemberDto(member);
  },

  async removeMember(workspaceId: string, memberId: string): Promise<boolean> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${memberId}`);
    cachedWorkspaces = null;
    return true;
  },

  _toMemberDto(raw: any): WorkspaceMemberDto {
    const roleMap: Record<string, WorkspaceRole> = {
      WRITER: 'writer',
      REVIEWER: 'reviewer',
      PRODUCER: 'producer',
    };
    if (!roleMap[raw.role]) throw new Error('Vai trò không gian làm việc không hợp lệ.');
    return {
      id: raw.id,
      userId: raw.userId,
      name: raw.name || '',
      email: raw.email || '',
      username: raw.username,
      googleEmail: raw.googleEmail,
      role: roleMap[raw.role],
      status: raw.status || 'ACTIVE',
      isLeader: Boolean(raw.isLeader),
      accountLocked: Boolean(raw.accountLocked),
    };
  },

  _toWorkspaceSummary(raw: any): WorkspaceSummary {
    const roleMap: Record<string, WorkspaceRole> = {
      WRITER: 'writer',
      REVIEWER: 'reviewer',
      PRODUCER: 'producer',
    };
    if (raw.myRole != null && !roleMap[raw.myRole]) throw new Error('Vai trò không gian làm việc không hợp lệ.');
    return {
      id: raw.id,
      name: raw.name,
      department: raw.department || '',
      membersCount: raw.membersCount ?? 0,
      activeProjects: raw.activeProjects ?? 0,
      myRole: raw.myRole ? roleMap[raw.myRole] : undefined,
      isLeader: Boolean(raw.isLeader),
      status: raw.status === 'INACTIVE' || raw.status === 'ARCHIVED' ? raw.status : 'ACTIVE',
      statusReason: raw.statusReason ?? null,
      statusChangedAt: raw.statusChangedAt ?? null,
    };
  },
};
