import { expect, test } from '@playwright/test';
import {
  API_URL, CHANGED_PASSWORD, approvedProject, authHeader, createProject, formulaScenes, getJson, getProject, post, runId, setupWorkspace,
} from './support/api';
import { confirmWith, openProject, pickMenu, signInReady } from './support/ui';

/**
 * The script and render tools around WF-02/WF-03 that those walks do not reach: the AI's lesson
 * approaches, one-click actions and the accept/ignore decision, the storyboard suggestion, the
 * review queue, version history, the narration preview, cancelling and retrying a
 * render job, and archiving a project (who may, and not while it renders).
 */
test.describe.serial('WF-02/03 script tools and render jobs', () => {
  const run = runId();
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;

  test.beforeAll(async ({ request }) => {
    ws = await setupWorkspace(request, run);
  });

  test('AI approaches, an action with its decision; the storyboard suggestion is switched off', async ({ request }) => {
    const approaches = await post(request, ws.tokens.WRITER, '/ai/script/approaches', { topic: 'Định luật Ôm', subject: 'Physics', gradeLevel: 'Cơ bản' });
    expect(JSON.stringify(approaches).length).toBeGreaterThan(2);

    const action = await post(request, ws.tokens.WRITER, '/ai/script/action', {
      action: 'grade', scriptText: 'Cường độ dòng điện tỉ lệ thuận với hiệu điện thế.', subject: 'Physics', gradeLevel: 'Cơ bản',
    });
    expect(action.action).toBe('grade');
    expect(action.requestId).toBeTruthy();
    const decided = await request.put(`${API_URL}/ai/requests/${action.requestId}/decision`, {
      headers: authHeader(ws.tokens.WRITER), data: { decision: 'IGNORED' },
    });
    expect(decided.ok(), await decided.text()).toBeTruthy();
    const unknown = await request.post(`${API_URL}/ai/script/action`, {
      headers: authHeader(ws.tokens.WRITER), data: { action: 'not-an-action', scriptText: 'x', subject: 'Physics', gradeLevel: 'Cơ bản' },
    });
    expect(unknown.status()).toBe(400);

    const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, `Storyboard ${run}`);
    const project = await getProject(request, ws.tokens.WRITER, id);
    const base = { baseVersion: project.currentVersionNo, baseRevision: project.draftRevision ?? 0 };
    // The storyboard integration ships switched off (no screen calls it yet): it says so, and nothing is spent.
    const storyboard = await request.post(`${API_URL}/scripts/${id}/ai/storyboard`, { headers: authHeader(ws.tokens.WRITER), data: base });
    expect(storyboard.status()).toBe(409);
    expect((await storyboard.json()).message).toMatch(/storyboard suggestions are disabled/i);
    const byReviewer = await request.post(`${API_URL}/scripts/${id}/ai/storyboard`, { headers: authHeader(ws.tokens.REVIEWER), data: base });
    expect(byReviewer.status()).toBe(403);
    const noBase = await request.post(`${API_URL}/scripts/${id}/ai/storyboard`, { headers: authHeader(ws.tokens.WRITER), data: {} });
    expect(noBase.status()).toBe(400);
  });

  test('the history shows the request and only the scene the Writer edited', async ({ browser, page, request }) => {
    const title = `Phiên bản ${run}`;
    const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, title);
    await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
    const queue = await getJson(request, ws.tokens.REVIEWER, '/scripts/review-queue');
    expect(JSON.stringify(queue)).toContain(id);
    const second = (await getProject(request, ws.tokens.REVIEWER, id)).scenes[1].id;
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/qa-comments`, { sceneId: second, content: 'Thiếu ví dụ về bóng đèn' });
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/request-changes`, { note: 'Thêm ví dụ thực tế.' });

    // The Writer edits scene 2 in the studio, which saves the whole script.
    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    await page.getByRole('button', { name: 'Lịch sử phiên bản' }).click();
    const own = page.getByRole('dialog', { name: 'Lịch sử phiên bản' });
    await expect(own.getByText('Nội dung các cảnh không thay đổi so với phiên bản trước.')).toBeVisible();
    await expect(own.getByText('Đang sửa, chưa gửi duyệt')).toBeVisible();
    await own.getByRole('button', { name: 'Đóng lịch sử phiên bản' }).click();
    await page.getByText('Cảnh 2', { exact: true }).first().click();
    const narration = page.getByPlaceholder('Nhập lời giảng cho cảnh này');
    await expect(narration).toHaveValue(/cảnh 2/);
    await narration.fill('Đây là lời thoại của cảnh 2 về định luật Ôm, ví dụ bóng đèn.');
    await page.getByRole('button', { name: /Gửi duyệt/ }).click();
    await expect.poll(async () => (await getProject(request, ws.tokens.WRITER, id)).scriptStatus).toBe('IN_REVIEW');

    // The Reviewer sees what was asked for and that one scene, nothing else.
    const reviewer = await (await browser.newContext()).newPage();
    await signInReady(reviewer, ws.reviewer.username, CHANGED_PASSWORD);
    await openProject(reviewer, title);
    await reviewer.getByRole('button', { name: 'Lịch sử phiên bản' }).click();
    const history = reviewer.getByRole('dialog', { name: 'Lịch sử phiên bản' });
    const asked = history.getByRole('region', { name: 'Yêu cầu sửa của Reviewer' });
    await expect(asked.getByText('Thêm ví dụ thực tế.')).toBeVisible();
    await expect(asked.getByText('Cảnh 2: Thiếu ví dụ về bóng đèn')).toBeVisible();
    await expect(history.getByRole('heading', { name: /^Cảnh \d/ })).toHaveText(['Cảnh 2: Cảnh 2']);
    await expect(history.locator('ins')).toHaveText(', ví dụ bóng đèn');
    await expect(history.getByText('Lời thoại', { exact: true })).toHaveCount(1);
    await expect(history.getByText(/^Gửi .* · Cần sửa$/)).toBeVisible();
    await expect(history.getByText(/^Gửi .* · Chờ duyệt$/)).toBeVisible();
    await reviewer.context().close();
  });

  test('the narration preview is a WAV; an empty text is refused', async ({ request }) => {
    const id = await approvedProject(request, ws, `Thuyết minh ${run}`);
    const wav = await request.get(`${API_URL}/scripts/${id}/tts-preview?text=${encodeURIComponent('Xin chào các em.')}`, { headers: authHeader(ws.tokens.PRODUCER) });
    expect(wav.status(), await wav.text().catch(() => '')).toBe(200);
    expect((await wav.body()).subarray(0, 4).toString()).toBe('RIFF');
    const sceneId = (await getProject(request, ws.tokens.PRODUCER, id)).scenes[0].id;
    expect((await request.get(`${API_URL}/scripts/${id}/tts-preview?sceneId=${sceneId}`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(200);
    expect((await request.get(`${API_URL}/scripts/${id}/tts-preview`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(400);
  });

  test('a render is cancelled; a project cannot be archived while it renders; the retry of a failed job is bounded', async ({ request }) => {
    const id = await approvedProject(request, ws, `Hủy render ${run}`);
    const job = await post(request, ws.tokens.PRODUCER, `/render/projects/${id}/start`);
    const archive = await request.delete(`${API_URL}/scripts/${id}`, { headers: authHeader(ws.tokens.WRITER) });
    expect(archive.status()).toBe(409);
    const cancel = await request.delete(`${API_URL}/render/jobs/${job.jobId}`, { headers: authHeader(ws.tokens.PRODUCER) });
    expect(cancel.ok(), await cancel.text()).toBeTruthy();
    // A cancelled job ends FAILED with "Cancelled by user" (there is no separate CANCELLED state).
    const cancelled = await getJson(request, ws.tokens.PRODUCER, `/render/status/${job.jobId}`);
    expect(cancelled.status).toBe('FAILED');
    expect(JSON.stringify(cancelled)).toContain('Cancelled by user');
    // The worker's late COMPLETED callback does not revive a cancelled job.
    await new Promise((r) => setTimeout(r, 3500));
    expect((await getJson(request, ws.tokens.PRODUCER, `/render/status/${job.jobId}`)).status).toBe('FAILED');
    expect((await getProject(request, ws.tokens.PRODUCER, id)).videoStatus).not.toBe('RENDERING');

    const failing = await approvedProject(request, ws, `Lỗi render [render-fail] ${run}`);
    const first = await post(request, ws.tokens.PRODUCER, `/render/projects/${failing}/start`);
    await expect.poll(async () => (await getJson(request, ws.tokens.PRODUCER, `/render/status/${first.jobId}`)).status, { timeout: 20_000 }).toBe('FAILED');
    expect((await request.post(`${API_URL}/render/jobs/${first.jobId}/retry`, { headers: authHeader(ws.tokens.REVIEWER) })).status()).toBe(403);
    // Retrying a job that used all its attempts starts a new job; so does a fresh render from the studio.
    const retried = await request.post(`${API_URL}/render/jobs/${first.jobId}/retry`, { headers: authHeader(ws.tokens.PRODUCER) });
    expect(retried.ok(), await retried.text()).toBeTruthy();
    const again = await retried.json();
    expect(again.jobId).not.toBe(first.jobId);
    await expect.poll(async () => (await getJson(request, ws.tokens.PRODUCER, `/render/status/${again.jobId}`)).status, { timeout: 20_000 }).toBe('FAILED');
    const fresh = await post(request, ws.tokens.PRODUCER, `/render/projects/${failing}/start`);
    await expect.poll(async () => (await getJson(request, ws.tokens.PRODUCER, `/render/status/${fresh.jobId}`)).status, { timeout: 20_000 }).toBe('FAILED');
    const jobs = await getJson(request, ws.tokens.PRODUCER, `/render/projects/${failing}/jobs`);
    expect((Array.isArray(jobs) ? jobs : jobs.content).length).toBeGreaterThanOrEqual(2);
  });

  test('the owner archives a project from the dashboard; the producer may not', async ({ page, request }) => {
    const title = `Lưu trữ ${run}`;
    const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, title);
    expect((await request.delete(`${API_URL}/scripts/${id}`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(403);

    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await pickMenu(page, `Thao tác khác với dự án ${title}`, /^Lưu trữ dự án/);
    await confirmWith(page, 'Lưu trữ dự án');
    await expect(page.getByText(`Đã lưu trữ dự án "${title}".`)).toBeVisible();
    await expect(page.getByRole('article', { name: title, exact: true })).toHaveCount(0);
    const list = await getJson(request, ws.tokens.REVIEWER, `/workspaces/${ws.workspaceId}/scripts`);
    expect(JSON.stringify(list)).not.toContain(id);
  });
});
