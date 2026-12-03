/**
 * STEMotion Front-End - Admin & Asset Library Service
 * Implements FE-15 (Manage Users & Roles), FE-16 (Manage Templates),
 * and FE-17 (Monitor Render Queue & Storage and Monitor AI Cost & Usage).
 */

import { apiClient } from './apiClient';

export interface SystemMetrics {
  cpuUsage: number;
  gpuUsage: number;
  memoryUsage: number;
  activeRenderJobs: number;
  completedToday: number;
  storageUsedGb: number;
  failedToday?: number;
  successRate?: number;
}

export interface AdminRenderJobSummary {
  id: string;
  externalJobId?: string;
  projectId: string;
  projectTitle: string;
  subject: string;
  requestedByName: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number;
  stage?: string;
  resolution: string;
  fps: number;
  videoUrl?: string;
  errorMessage?: string;
  attemptCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface AiUsageStats {
  totalProjects: number;
  totalScriptVersions: number;
  totalScenesGenerated: number;
  estimatedAiCalls: number;
  avgLatencyMs: number;
  estimatedTokensUsed: number;
  estimatedCostUsd: number;
  monthlyBudgetUsd: number;
  modelName: string;
  ttsProvider: string;
  /** First day of the budget month that the call/token/cost numbers above cover. */
  budgetPeriodStart?: string | null;
  failedAiCalls?: number | null;
  allTimeAiCalls?: number | null;
  allTimeTokensUsed?: number | null;
  allTimeCostUsd?: number | null;
  /** Models that really answered in the last 30 days, most expensive first. */
  modelMix?: AiModelUsage[];
}

export interface AiModelUsage {
  model: string;
  shortName: string;
  provider: string;
  calls: number;
  tokens?: number | null;
  costUsd?: number | null;
  costSharePercent?: number | null;
}

/** NO: failed before the paid provider (no charge); YES: reached it; MAYBE: unknown. */
export type AiProviderReached = 'NO' | 'YES' | 'MAYBE';

export interface AiUsageFailure {
  code: string;
  providerCode?: string | null;
  label: string;
  providerReached: AiProviderReached;
  calls: number;
  lastAt?: string | null;
}

/** GET /admin/ai-usage/summary: success rate, failures by reason and per-model cost. */
export interface AiUsageSummary {
  from: string;
  to: string;
  timezone: string;
  totalRequests: number;
  succeeded: number;
  failed: number;
  pending: number;
  successRatePercent?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  knownCostUsd?: number | null;
  succeededWithoutPrice: number;
  models: AiModelUsage[];
  failures: AiUsageFailure[];
}

export interface AiUsageGroup {
  day: string; // YYYY-MM-DD
  model: string;
  userId?: string | null;
  requestCount: number;
  tokensIn?: number | null;
  tokensOut?: number | null;
  unknownTokenRequests: number;
  failedRequests: number;
  estimatedCostUsd?: number | null;
  knownEstimatedCostUsd?: number | null;
  unknownCostRequests: number;
}

export interface AiUsagePage {
  content: AiUsageGroup[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  from: string;
  to: string;
  timezone: string;
}

export interface AdminDashboardOverview {
  metrics: SystemMetrics;
  aiUsage: AiUsageStats;
  recentRenderJobs: AdminRenderJobSummary[];
  projectsBySubject: Record<string, number>;
}

export interface STEMAssetTemplate {
  id: string;
  name: string;
  category: 'Math' | 'Physics' | 'Chemistry' | 'Biology' | 'ComputerScience';
  previewType: string;
  tags: string[];
}

export interface AdminTemplateDto {
  id: string;
  name: string;
  category: string;
  propsSchema?: string;
  previewUrl?: string;
  isActive: boolean;
  subject?: string | null;
  assetPack?: string | null;
  slots?: string | null;
  recommendedSubjects?: string[];
  defaultVisualTheme?: string | null;
}

export interface AdminTemplateRequest {
  name: string;
  category: string;
  propsSchema?: string;
  previewUrl?: string;
  isActive?: boolean;
  subject?: string | null;
  assetPack?: string | null;
  slots?: string | null;
  recommendedSubjects?: string[];
  defaultVisualTheme?: string | null;
}

export type SystemUserRole = 'ADMIN' | 'USER';
export type SystemUserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED';

export interface ProvisionUserRequest {
  fullName: string;
  username: string;
  password: string;
  systemRole: SystemUserRole;
}

export interface AdminUserDto {
  id: string;
  fullName: string;
  email: string | null;
  username?: string | null;
  googleEmail?: string | null;
  hasLocalPassword?: boolean;
  systemRole: SystemUserRole;
  status: SystemUserStatus;
  createdAt: string;
  version: number;
  /** Set for accounts that have not replaced their temporary password yet. */
  mustChangePassword?: boolean;
}

export interface UpdateUserRequest {
  fullName?: string;
  systemRole?: SystemUserRole;
  status?: SystemUserStatus;
}


export const adminService = {
  // FE-15: Manage Users & Roles
  async provisionUser(request: ProvisionUserRequest): Promise<{ id: string; username: string }> {
    return apiClient.post('/users', request);
  },

  async getUsers(): Promise<AdminUserDto[]> {
    return apiClient.get<AdminUserDto[]>('/users');
  },

  /** Same list as getUsers; kept for the admin dashboard screens. */
  async getAllUsers(): Promise<AdminUserDto[]> {
    return apiClient.get<AdminUserDto[]>('/users');
  },

  async updateUser(id: string, request: UpdateUserRequest, version: number): Promise<AdminUserDto> {
    return apiClient.patch<AdminUserDto>(`/users/${id}`, request, {'If-Match': String(version)});
  },

  async deleteUser(id: string, version: number): Promise<void> {
    return apiClient.delete<void>(`/users/${id}`, {'If-Match': String(version)});
  },

  // FE-16: Manage Templates
  async getAssetTemplates(): Promise<STEMAssetTemplate[]> {
    return apiClient.get<STEMAssetTemplate[]>('/templates');
  },

  async getAdminTemplates(activeOnly = false): Promise<AdminTemplateDto[]> {
    return apiClient.get<AdminTemplateDto[]>(`/templates?activeOnly=${activeOnly}`);
  },

  async createTemplate(request: AdminTemplateRequest): Promise<AdminTemplateDto> {
    return apiClient.post<AdminTemplateDto>('/templates', request);
  },

  async updateTemplate(id: string, request: AdminTemplateRequest): Promise<AdminTemplateDto> {
    return apiClient.put<AdminTemplateDto>(`/templates/${id}`, request);
  },

  async deleteTemplate(id: string): Promise<void> {
    return apiClient.delete<void>(`/templates/${id}`);
  },

  // FE-17: Monitor Render Queue & Storage and Monitor AI Cost & Usage
  async getSystemMetrics(): Promise<SystemMetrics> {
    return apiClient.get<SystemMetrics>('/admin/metrics');
  },

  async getDashboardOverview(): Promise<AdminDashboardOverview> {
    return apiClient.get<AdminDashboardOverview>('/admin/overview');
  },

  async getRenderJobs(): Promise<AdminRenderJobSummary[]> {
    return apiClient.get<AdminRenderJobSummary[]>('/admin/render-jobs');
  },

  async getAiUsageHistory(params?: {
    from?: string;
    to?: string;
    model?: string;
    userId?: string;
    page?: number;
    size?: number;
  }): Promise<AiUsagePage> {
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    if (params?.model) query.set('model', params.model);
    if (params?.userId) query.set('userId', params.userId);
    if (params?.page !== undefined) query.set('page', String(params.page));
    if (params?.size !== undefined) query.set('size', String(params.size));
    const qs = query.toString();
    return apiClient.get<AiUsagePage>(`/admin/ai-usage${qs ? `?${qs}` : ''}`);
  },

  async getAiUsageSummary(params?: { from?: string; to?: string }): Promise<AiUsageSummary> {
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    const qs = query.toString();
    return apiClient.get<AiUsageSummary>(`/admin/ai-usage/summary${qs ? `?${qs}` : ''}`);
  },
};
