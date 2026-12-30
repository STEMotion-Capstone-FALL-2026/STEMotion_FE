import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminPortal } from './AdminPortal';
import { adminService } from '../../../services/adminService';
import { workspaceService } from '../../../services/workspaceService';
import { apiClient } from '../../../services/apiClient';
import { projectService } from '../../../services/projectService';
import { answerConfirm, chooseMenu } from '../../../test/select';
import * as stemClient from '../../../services/stemClient';
import { workspaceApplicationService } from '../../../services/workspaceApplicationService';
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const EMPTY_SUMMARY = { from: '2026-11-01', to: '2026-11-30', timezone: 'Asia/Ho_Chi_Minh', totalRequests: 0, succeeded: 0, failed: 0,
  pending: 0, successRatePercent: null, tokensIn: null, tokensOut: null, knownCostUsd: null, succeededWithoutPrice: 0, models: [], failures: [] };

it('shows an overview failure without invented CPU or latency and can reload the real metrics', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockRejectedValueOnce(new Error('Overview offline')).mockResolvedValue({
    metrics: { cpuUsage: 23, memoryUsage: 30, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 800, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  await screen.findByText('Overview offline');
  expect(screen.queryByText('14.2%')).toBeNull();
  expect(screen.queryByText('4.3s')).toBeNull();
  expect(screen.getByText('Chưa có số liệu')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
  await screen.findByText('23%');
  expect(screen.queryByText('Overview offline')).toBeNull();
});

it('plays an approved video whose MP4 link only comes from the script detail', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([{ id: 'ws1', name: 'abc', department: 'abc', membersCount: 3 }] as any);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue('ws1');
  vi.spyOn(workspaceService, 'getMembers').mockResolvedValue([]);
  // The workspace list is a summary: no videoUrl.
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
    url === '/workspaces/ws1/scripts'
      ? [{ id: 'p1', title: '[TEST] Định luật Ôm', subject: 'Physics', gradeLevel: 'GRADE_11', videoStatus: 'APPROVED', scriptStatus: 'APPROVED', ownerName: 'a', sceneCount: 1, totalDurationSeconds: 12 }]
      : []) as any;
  const detail = vi.spyOn(projectService, 'getProjectById').mockResolvedValue({ id: 'p1', videoUrl: 'https://worker.test/videos/p1.mp4' } as any);

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  fireEvent.click(await screen.findByTitle('Xem 1 video của abc'));
  fireEvent.click(await screen.findByRole('button', { name: 'Xem chi tiết' }));

  await waitFor(() => expect(document.querySelector('video')?.getAttribute('src')).toBe('https://worker.test/videos/p1.mp4'));
  expect(detail).toHaveBeenCalledWith('p1');
  expect(screen.queryByText(/chưa có URL video MP4/)).toBeNull();
  // The list now knows the link, so the row offers play and download.
  expect(screen.getByRole('button', { name: /Phát video/ })).toBeTruthy();
});

it('reports the real success rate, models and failure reasons from the AI usage summary', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 5, estimatedCostUsd: 0.0961, modelName: 'gpt-4.1 \u00b7 gpt-4o-mini (OpenAI)',
      budgetPeriodStart: '2026-11-01', allTimeCostUsd: 0.503 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  const summary = vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue({
    ...EMPTY_SUMMARY, totalRequests: 51, succeeded: 6, failed: 45, successRatePercent: 11.8, knownCostUsd: 0.0961,
    models: [{ model: 'gpt-4.1-2025-04-14', shortName: 'gpt-4.1', provider: 'OpenAI', calls: 3, costUsd: 0.0945, costSharePercent: 98.3 }],
    failures: [
      { code: 'AI_PROVIDER_FAILED', providerCode: 'OPENAI_BAD_REQUEST', label: 'Provider (OpenAI) báo lỗi', providerReached: 'MAYBE', calls: 29, lastAt: '2026-11-29 07:35:57' },
      { code: 'AI_SERVICE_UNAVAILABLE', providerCode: null, label: 'Không kết nối được AI service', providerReached: 'NO', calls: 15, lastAt: null },
    ],
  });

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);

  expect(await screen.findByText('11,8%')).toBeTruthy();
  expect(screen.getByText('6/51 lượt đã kết thúc')).toBeTruthy();
  expect(screen.getByText('98,3% chi phí')).toBeTruthy();
  expect(screen.getByTitle('Mã lỗi: AI_PROVIDER_FAILED · OPENAI_BAD_REQUEST')).toBeTruthy();
  expect(screen.getByText('Không tốn phí')).toBeTruthy();
  expect(screen.getByText('gpt-4.1 · gpt-4o-mini (OpenAI)')).toBeTruthy();
  expect(screen.queryByText('gemini-2.5-flash')).toBeNull();
  expect(screen.getByText(/Từ trước tới nay: 0,503 USD/)).toBeTruthy();
  expect(summary).toHaveBeenCalledWith({ from: undefined, to: undefined });
});

it('BR-NEW-D: a workspace is never deleted; the administrator archives it with a reason, and archived ones are hidden until asked for', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
    { id: 'ws1', name: 'Tổ Toán', department: 'Toán', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
    { id: 'ws2', name: 'Tổ Cũ', department: 'Lý', membersCount: 3, activeProjects: 0, status: 'ARCHIVED', statusReason: 'Giải thể' },
  ]);
  vi.spyOn(workspaceService, 'getCachedWorkspaceId').mockReturnValue('ws1');
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue('ws1');
  vi.spyOn(workspaceService, 'getMembers').mockResolvedValue([]);
  vi.spyOn(apiClient, 'get').mockResolvedValue([] as any);
  const change = vi.spyOn(workspaceService, 'updateWorkspaceStatus').mockResolvedValue({} as any);

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Người dùng' }));
  await screen.findByText('Đang hoạt động');

  const places = screen.getByRole('combobox', { name: /Không gian làm việc đang xem/ });
  fireEvent.click(places);
  expect(screen.queryByRole('option', { name: /Tổ Cũ/ })).toBeNull();
  fireEvent.click(places);
  fireEvent.click(screen.getByLabelText('Hiện cả nơi đã lưu trữ'));
  fireEvent.click(places);
  expect(screen.getByRole('option', { name: /Tổ Cũ.*Đã lưu trữ/ })).toBeTruthy();
  fireEvent.click(places);

  fireEvent.click(screen.getByRole('button', { name: 'Đổi trạng thái không gian làm việc' }));
  expect(screen.queryByRole('menuitem', { name: /Xóa/ })).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Lưu trữ' }));
  const confirm = screen.getByRole('button', { name: 'Lưu trữ' });
  expect(confirm.hasAttribute('disabled')).toBe(true);
  fireEvent.change(screen.getByLabelText('Lý do đổi trạng thái'), { target: { value: 'Tổ giải thể cuối năm' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(change).toHaveBeenCalledWith('ws1', 'ARCHIVED', 'Tổ giải thể cuối năm'));
});

it('asks before deactivating an account and never lets an admin lock out or delete their own', async () => {
  const { authService } = await import('../../../services/authService');
  vi.spyOn(authService, 'getCurrentUser').mockReturnValue({ id: 'me', name: 'Admin', email: 'a@test', systemRole: 'ADMIN' });
  const user = (id: string, fullName: string) =>
    ({ id, fullName, username: id, email: null, systemRole: id === 'me' ? 'ADMIN' : 'USER', status: 'ACTIVE', createdAt: '2026-12-01', version: 1 });
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([user('me', 'Quản trị'), user('other', 'Giáo viên')] as any);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  const update = vi.spyOn(adminService, 'updateUser').mockResolvedValue({ ...user('other', 'Giáo viên'), status: 'INACTIVE' } as any);

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Người dùng' }));
  await screen.findByText('Giáo viên');

  fireEvent.click(screen.getByRole('button', { name: 'Thao tác với Quản trị' }));
  for (const entry of [/^Khóa tài khoản/, /^Xóa tài khoản/])
    expect(screen.getByRole('menuitem', { name: entry }).getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Thao tác với Quản trị' }));

  chooseMenu('Thao tác với Giáo viên', 'Khóa tài khoản');
  expect(await screen.findByText('Khóa tài khoản "other"?')).toBeTruthy();
  await answerConfirm('Hủy');
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); }); // the action guard releases
  expect(update).not.toHaveBeenCalled();

  chooseMenu('Thao tác với Giáo viên', 'Khóa tài khoản');
  await answerConfirm('Khóa tài khoản');
  await waitFor(() => expect(update).toHaveBeenCalledWith('other', { status: 'INACTIVE' }, 1));
});

it('lets an admin publish an approved clip from the workspace video list', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([{ id: 'ws1', name: 'abc', department: 'abc', membersCount: 3 }] as any);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue('ws1');
  vi.spyOn(workspaceService, 'getMembers').mockResolvedValue([]);
  const clip = (id: string, title: string, videoStatus: string) =>
    ({ id, title, subject: 'Physics', gradeLevel: 'GRADE_11', videoStatus, scriptStatus: 'APPROVED', ownerName: 'a', sceneCount: 1, totalDurationSeconds: 30 });
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
    (url === '/workspaces/ws1/scripts'
      ? [clip('p1', 'Định luật Ôm', 'APPROVED'), clip('p2', 'Khúc xạ ánh sáng', 'PUBLISHED'), clip('p3', 'Lực đẩy', 'IN_QA')]
      : []) as any);
  const detail = vi.spyOn(projectService, 'getProjectById').mockResolvedValue({
    ...clip('p1', 'Định luật Ôm', 'APPROVED'), videoUrl: 'https://worker.test/videos/p1.mp4', scenes: [],
  } as any);

  vi.spyOn(stemClient, 'getArtifactStatus').mockResolvedValue({
    schemaVersion: 'stem-artifact.v1', target: { projectId: 'p1', versionId: 'v1' }, freshness: 'CURRENT', classification: 'CLASSIFIED',
    integrity: 'MATCH', publishEligibility: { allowed: true, route: 'CURRENT', requiresLegacyAcknowledgement: false },
    snapshotOrigin: {}, verificationStatus: 'UNVERIFIED', reasons: [],
  });

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  fireEvent.click(await screen.findByTitle(/video của abc/));
  fireEvent.click(await screen.findByRole('button', { name: /^Tất cả/ }));
  await screen.findByText('Lực đẩy');

  // Only the approved, unpublished clip can be published.
  const publish = screen.getAllByRole('button', { name: 'Xuất bản' });
  expect(publish).toHaveLength(1);
  // A published clip opens the same dialog, where it can still be sent to YouTube.
  expect(screen.getAllByRole('button', { name: 'YouTube' })).toHaveLength(1);
  fireEvent.click(publish[0]);

  const dialog = await screen.findByRole('dialog', { name: 'Xuất bản video' });
  expect(detail).toHaveBeenCalledWith('p1');
  expect(dialog.textContent).toContain('Video: Định luật Ôm');
  expect(dialog.textContent).not.toContain('Producer hoặc Quản trị viên xuất bản được');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Xuất bản video' })).toBeNull());
});

it('shows the pending application count on its tab and opens the applications', async () => {
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([]);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
    metrics: { cpuUsage: 0, memoryUsage: 0, activeRenderJobs: 0, completedToday: 0, failedToday: 0, storageUsedGb: 0, successRate: -1 },
    aiUsage: { avgLatencyMs: 0, monthlyBudgetUsd: 0, estimatedCostUsd: 0 }, recentRenderJobs: [], projectsBySubject: {},
  } as any);
  const pending = [
    { id: 'a1', organizationName: 'THPT Nguyễn Du', teamName: 'Tổ KHTN', contactName: 'Lan', contactEmail: 'lan@gmail.com', status: 'PENDING', people: 3, createdAt: '2026-12-15T10:00:00' },
    { id: 'a2', organizationName: 'THCS Lê Lợi', teamName: 'Tổ Toán', contactName: 'Hà', contactEmail: 'ha@gmail.com', status: 'PENDING', people: 4, createdAt: '2026-12-15T11:00:00' },
  ];
  vi.spyOn(workspaceApplicationService, 'list').mockResolvedValue(pending as any);
  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  const tab = await screen.findByRole('button', { name: /Đơn đăng ký.*2/ });
  fireEvent.click(tab);
  expect(await screen.findByRole('heading', { name: 'Đơn đăng ký không gian làm việc' })).toBeTruthy();
});

it('says it is saving only once the change is confirmed', async () => {
  const toast = await import('../../../lib/toast');
  const say = vi.spyOn(toast, 'showAppToast');
  const saving = () => say.mock.calls.filter(([text]) => String(text).startsWith('Đang lưu')).length;
  const user = { id: 'other', fullName: 'Giáo viên', username: 'other', email: null, systemRole: 'USER', status: 'ACTIVE', createdAt: '2026-12-01', version: 1 };
  vi.spyOn(adminService, 'getAllUsers').mockResolvedValue([user] as any);
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([]);
  vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
  vi.spyOn(adminService, 'getAiUsageHistory').mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as any);
  vi.spyOn(adminService, 'getAiUsageSummary').mockResolvedValue(EMPTY_SUMMARY);
  vi.spyOn(adminService, 'getDashboardOverview').mockRejectedValue(new Error('offline'));
  let finish!: (value: any) => void;
  vi.spyOn(adminService, 'updateUser').mockImplementation(() => new Promise((resolve) => { finish = resolve; }));

  render(<AdminPortal onOpenManageMembersModal={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Người dùng' }));
  await screen.findByText('Giáo viên');
  chooseMenu('Thao tác với Giáo viên', 'Khóa tài khoản');
  await screen.findByText('Khóa tài khoản "other"?');
  expect(saving()).toBe(0);
  await answerConfirm('Hủy');
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  expect(saving()).toBe(0);

  chooseMenu('Thao tác với Giáo viên', 'Khóa tài khoản');
  await answerConfirm('Khóa tài khoản');
  await waitFor(() => expect(saving()).toBe(1));
  await act(async () => finish({ ...user, status: 'INACTIVE' }));
});
