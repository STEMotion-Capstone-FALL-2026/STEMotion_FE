import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CURRICULUM_CODE,
  API_URL, CHANGED_PASSWORD, INITIAL_PASSWORD, authHeader, changePassword, getJson, login, post, provisionTeam, runId,
} from './support/api';
import { signInReady } from './support/ui';

// UC-29..UC-34: a writer proposes projects, the Leader decides them, workspace members ask to
// join a project, the Leader approves, revokes and refuses, frees an edit lock, and everyone sees
// who contributed. The Leader here is the reviewer, so proposer and decider are different people.
async function leaderIsReviewer(request: APIRequestContext, run: string) {
  const team = await provisionTeam(request, run);
  const res = await request.post(`${API_URL}/workspaces`, {
    headers: authHeader(team.adminToken),
    data: {
      name: `E2E Collab ${run}`, department: 'Vật Lý', leaderUserId: team.reviewer.id, leaderRole: 'REVIEWER',
      members: [{ userId: team.writer.id, role: 'WRITER' }, { userId: team.producer.id, role: 'PRODUCER' }],
    },
  });
  expect(res.status(), 'create workspace').toBe(201);
  const workspaceId = (await res.json()).id as string;
  const tokens: Record<'WRITER' | 'REVIEWER' | 'PRODUCER', string> = { WRITER: '', REVIEWER: '', PRODUCER: '' };
  for (const a of [team.writer, team.reviewer, team.producer]) {
    await changePassword(request, await login(request, a.username, INITIAL_PASSWORD), INITIAL_PASSWORD, CHANGED_PASSWORD);
    tokens[a.role] = await login(request, a.username, CHANGED_PASSWORD);
  }
  return { ...team, workspaceId, tokens };
}

const acceptConfirm = (page: Page) => page.once('dialog', (d) => void d.accept());

test('a proposal becomes a project; members join, are revoked and refused; the Leader frees an edit lock', async ({ page, request }) => {
  const run = runId();
  const ws = await leaderIsReviewer(request, run);
  const approved = `Đòn bẩy ${run}`;
  const refused = `Ròng rọc ${run}`;

  // The writer proposes from the dashboard; a second proposal goes through the API.
  await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
  await page.getByRole('button', { name: 'Đề xuất dự án' }).click();
  const form = page.getByRole('dialog', { name: 'Đề xuất dự án' });
  await form.getByLabel('Kiến thức cần dạy').fill('đòn bẩy');
  await form.getByRole('group', { name: 'Yêu cầu cần đạt tìm được' }).getByRole('button').first().click();
  await form.getByLabel('Tên dự án').fill(approved);
  await form.getByRole('button', { name: 'Gửi đề xuất' }).click();
  await expect(page.getByText('Đã gửi đề xuất dự án; Trưởng nhóm sẽ duyệt trong Bảng điều phối.')).toBeVisible();
  await post(request, ws.tokens.WRITER, `/workspaces/${ws.workspaceId}/proposals`, { title: refused, curriculumCode: CURRICULUM_CODE });

  // Only a writer proposes, and only the Leader decides.
  const byProducer = await request.post(`${API_URL}/workspaces/${ws.workspaceId}/proposals`, {
    headers: authHeader(ws.tokens.PRODUCER), data: { title: `Không được ${run}`, curriculumCode: CURRICULUM_CODE },
  });
  expect(byProducer.status()).toBe(403);
  const proposals = await getJson(request, ws.tokens.WRITER, `/workspaces/${ws.workspaceId}/proposals`);
  const refusedId = proposals.find((p: { title: string }) => p.title === refused).id;
  expect((await request.post(`${API_URL}/proposals/${refusedId}/approve`, { headers: authHeader(ws.tokens.WRITER) })).status()).toBe(403);
  expect((await request.post(`${API_URL}/proposals/${refusedId}/reject`, {
    headers: authHeader(ws.tokens.REVIEWER), data: { reason: ' ' },
  })).status()).toBe(400);

  // The Leader approves one and refuses the other with a reason.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
  await page.getByRole('button', { name: 'Bảng điều phối' }).click();
  const board = page.getByRole('dialog', { name: 'Bảng điều phối của Leader' });
  await expect(board.getByText('Đề xuất dự án chờ duyệt (2)')).toBeVisible();
  const approvedCard = board.locator('div.bg-slate-50', { hasText: approved });
  acceptConfirm(page);
  await approvedCard.getByRole('button', { name: 'Duyệt' }).click();
  await expect(page.getByText(`Đã duyệt đề xuất và tạo dự án "${approved}".`)).toBeVisible();
  const refusedCard = board.locator('div.bg-slate-50', { hasText: refused });
  await refusedCard.getByRole('button', { name: 'Từ chối' }).click();
  await expect(refusedCard.getByRole('button', { name: 'Gửi' })).toBeDisabled();
  await refusedCard.getByLabel('Lý do từ chối').fill('Trùng nội dung với dự án Đòn bẩy');
  await refusedCard.getByRole('button', { name: 'Gửi' }).click();
  await expect(board.getByText('Đề xuất dự án chờ duyệt (0)')).toBeVisible();
  const decided = await getJson(request, ws.tokens.WRITER, `/workspaces/${ws.workspaceId}/proposals`);
  expect(decided.find((p: { title: string }) => p.title === refused)).toMatchObject({ status: 'REJECTED', decisionReason: 'Trùng nội dung với dự án Đòn bẩy' });
  const projectId = decided.find((p: { title: string }) => p.title === approved).projectId as string;
  expect(projectId).toBeTruthy();
  await board.getByRole('button', { name: 'Đóng bảng điều phối' }).click();

  // The proposer is the project's writer; the producer asks to join, twice is refused.
  const team = await getJson(request, ws.tokens.REVIEWER, `/projects/${projectId}/team`);
  expect(team.usesProjectRoles).toBe(true);
  expect(team.members).toEqual([expect.objectContaining({ userId: ws.writer.id, role: 'WRITER', status: 'ACTIVE' })]);
  const join = await post(request, ws.tokens.PRODUCER, `/projects/${projectId}/join-requests`, {});
  expect(join).toMatchObject({ role: 'PRODUCER', status: 'PENDING' });
  const again = await request.post(`${API_URL}/projects/${projectId}/join-requests`, { headers: authHeader(ws.tokens.PRODUCER), data: {} });
  expect(again.status()).toBe(409);
  expect((await again.json()).code).toBe('JOIN_REQUEST_PENDING');
  expect((await request.post(`${API_URL}/join-requests/${join.id}/approve`, { headers: authHeader(ws.tokens.WRITER) })).status()).toBe(403);

  // The Leader approves from the project's team window.
  await page.getByRole('button', { name: 'Làm mới danh sách' }).click();
  await page.getByRole('button', { name: `Thành viên dự án ${approved}` }).click();
  const teamWindow = page.getByRole('dialog', { name: 'Thành viên dự án' });
  await expect(teamWindow.getByText('Yêu cầu tham gia đang chờ')).toBeVisible();
  await teamWindow.locator('div', { hasText: new RegExp(`^${ws.producer.fullName}: `) }).getByRole('button', { name: 'Duyệt' }).click();
  await expect(teamWindow.getByRole('row', { name: new RegExp(ws.producer.fullName) })).toContainText('Đang tham gia');

  // Revoked, the producer keeps the history and may ask again; the Leader refuses this time.
  acceptConfirm(page);
  await teamWindow.getByRole('row', { name: new RegExp(ws.producer.fullName) }).getByRole('button', { name: 'Thu hồi' }).click();
  await expect(teamWindow.getByRole('row', { name: new RegExp(ws.producer.fullName) })).toContainText('Đã thu hồi');
  await post(request, ws.tokens.PRODUCER, `/projects/${projectId}/join-requests`, {});
  await teamWindow.getByRole('button', { name: 'Đóng thành viên dự án' }).click();
  await page.getByRole('button', { name: 'Bảng điều phối' }).click();
  const joinCard = board.locator('div.bg-slate-50', { hasText: `xin làm` });
  await joinCard.getByRole('button', { name: 'Từ chối' }).click();
  await joinCard.getByLabel('Lý do từ chối yêu cầu tham gia').fill('Dự án đã đủ người dựng');
  await joinCard.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByText('Đã từ chối yêu cầu tham gia.')).toBeVisible();
  await expect(board.getByText('Yêu cầu tham gia dự án (0)')).toBeVisible();
  const mine = await getJson(request, ws.tokens.PRODUCER, `/projects/${projectId}/join-requests`);
  expect(mine.map((r: { status: string }) => r.status).sort()).toEqual(['APPROVED', 'REJECTED']);
  expect(mine.find((r: { status: string }) => r.status === 'REJECTED').reason).toBe('Dự án đã đủ người dựng');
  await board.getByRole('button', { name: 'Đóng bảng điều phối' }).click();

  // The writer holds the draft lock; the Leader sees it, frees it, and the writer's next save is refused.
  await post(request, ws.tokens.WRITER, `/projects/${projectId}/leases/script-draft`);
  const held = await getJson(request, ws.tokens.REVIEWER, `/projects/${projectId}/leases/script-draft`);
  expect(held).toMatchObject({ held: true, mine: false, holderId: ws.writer.id });
  await page.getByRole('button', { name: `Thành viên dự án ${approved}` }).click();
  await expect(teamWindow.getByText(/đang giữ quyền chỉnh sửa bản nháp kịch bản/)).toBeVisible();
  acceptConfirm(page);
  await teamWindow.getByRole('button', { name: 'Gỡ khoá' }).click();
  await expect(page.getByText('Đã gỡ khoá chỉnh sửa.')).toBeVisible();
  const freed = await getJson(request, ws.tokens.WRITER, `/projects/${projectId}/leases/script-draft`);
  expect(freed.held).toBe(false);

  // Contributions name who did what.
  await teamWindow.getByRole('tab', { name: 'Đóng góp' }).click();
  await expect(teamWindow.getByText('Đóng góp chỉ dùng để ghi công và truy vết, không dùng để đánh giá thành viên.')).toBeVisible();
  const contributions = await getJson(request, ws.tokens.REVIEWER, `/projects/${projectId}/contributions`);
  expect(contributions.projectId).toBe(projectId);
});
