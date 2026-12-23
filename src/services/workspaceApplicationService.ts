/**
 * Workspace applications: an organisation applies from the public form (no sign-in), an
 * administrator approves (which opens its workspace) or refuses.
 */
import { apiClient } from './apiClient';
import { workspaceService } from './workspaceService';

export type TeamRole = 'WRITER' | 'REVIEWER' | 'PRODUCER';
export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WORKSPACE_CREATED';

export interface ApplicantMember {
  fullName: string;
  email: string;
  role: TeamRole;
}

export interface SubmitApplicationBody {
  organizationName: string;
  teamName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contactRole: TeamRole;
  purpose: string;
  /** The people besides the contact. */
  members: ApplicantMember[];
  /** Honeypot: left empty by people. */
  website: string;
}

export interface ApplicationSummary {
  id: string;
  organizationName: string;
  teamName: string;
  contactName: string;
  contactEmail: string;
  status: ApplicationStatus;
  people: number;
  createdAt: string;
}

export interface MemberState extends ApplicantMember {
  contact: boolean;
  whitelist: 'NONE' | 'ACTIVE' | 'REVOKED';
  /** Set when the person has an account. */
  userId: string | null;
  /**
   * Whether that account can join a workspace: NONE (no account yet), READY, INACTIVE (locked)
   * or ADMIN (a system administrator).
   */
  account: 'NONE' | 'READY' | 'INACTIVE' | 'ADMIN';
}

export interface ApplicationDetail {
  id: string;
  organizationName: string;
  teamName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  purpose: string;
  status: ApplicationStatus;
  rejectReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  workspaceId: string | null;
  version: number;
  createdAt: string;
  members: MemberState[];
}

const ADMIN = '/admin/workspace-applications';

export const workspaceApplicationService = {
  async submit(body: SubmitApplicationBody): Promise<void> {
    await apiClient.postPublic('/public/workspace-applications', body);
  },
  list(status?: ApplicationStatus): Promise<ApplicationSummary[]> {
    return apiClient.get<ApplicationSummary[]>(status ? `${ADMIN}?status=${status}` : ADMIN);
  },
  detail(id: string): Promise<ApplicationDetail> {
    return apiClient.get<ApplicationDetail>(`${ADMIN}/${encodeURIComponent(id)}`);
  },
  /** Opens the workspace: people with an account are seated, the others at their first sign-in. */
  async approve(id: string, version: number): Promise<ApplicationDetail> {
    const approved = await apiClient.post<ApplicationDetail>(`${ADMIN}/${encodeURIComponent(id)}/approve`, { version });
    workspaceService.forgetWorkspaceList();
    return approved;
  },
  reject(id: string, version: number, reason: string): Promise<ApplicationDetail> {
    return apiClient.post<ApplicationDetail>(`${ADMIN}/${encodeURIComponent(id)}/reject`, { version, reason });
  },
};
