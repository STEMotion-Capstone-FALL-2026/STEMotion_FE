import { expect, test } from '@playwright/test';
import {
  API_URL, CHANGED_PASSWORD, approvedProject, authHeader, createProject, formulaScenes, getJson, getProject, post, runId, setupWorkspace,
} from './support/api';
import { openProject, signInReady } from './support/ui';

/**
 * The script and render tools around WF-02/WF-03 that those walks do not reach: the AI's lesson
 * approaches, one-click actions and the accept/ignore decision, the storyboard suggestion, the
 * review queue, version history and its diff, the narration preview, cancelling and retrying a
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

  test('the review queue, version history and the diff window', async ({ page, request }) => {
    const title = `Phiên bản ${run}`;
    const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, title);
    await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
    const queue = await getJson(request, ws.tokens.REVIEWER, '/scripts/review-queue');
    expect(JSON.stringify(queue)).toContain(id);

    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/request-changes`, { note: 'Thêm ví dụ thực tế.' });
    const draft = await getProject(request, ws.tokens.WRITER, id);
    const saved = await request.put(`${API_URL}/scripts/${id}`, {
      headers: authHeader(ws.tokens.WRITER),
      data: { scenes: formulaScenes('Phần'), baseRevision: draft.draftRevision ?? 0 },
    });
    expect(saved.ok(), await saved.text()).toBeTruthy();
    await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
    const versions = await getJson(request, ws.tokens.WRITER, `/scripts/${id}/versions`);
    const list = (Array.isArray(versions) ? versions : versions.content) as { id: string; versionNo: number }[];
    expect(list.length).toBeGreaterThanOrEqual(2);
    const [newer, older] = [...list].sort((a, b) => b.versionNo - a.versionNo);
    const diff = await getJson(request, ws.tokens.REVIEWER, `/scripts/${id}/diff?left=${older.id}&right=${newer.id}`);
    expect(diff.left.versionNo).toBe(older.versionNo);
    expect(JSON.stringify(diff.rightScenes)).toContain('Phần 1');
    expect(JSON.stringify(diff.leftScenes)).toContain('Cảnh 1');

    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    await page.getByRole('button', { name: /Lịch Sử \(Diff\)/ }).click();
    await expect(page.getByRole('heading', { name: 'So sánh lịch sử phiên bản' })).toBeVisible();
    await expect(page.getByLabel('Phiên bản trước')).toBeVisible();
    await expect(page.getByLabel('Phiên bản đối chiếu')).toBeVisible();
    await page.getByRole('button', { name: 'Đóng lịch sử phiên bản' }).click();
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
    const id = await approvedProject(request, ws, `Huỷ render ${run}`);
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
    // The E2E back end allows one attempt per job (production: 3), so a retry is refused with the
    // limit; the producer then starts a fresh render, which is how the studio retries.
    const retried = await request.post(`${API_URL}/render/jobs/${first.jobId}/retry`, { headers: authHeader(ws.tokens.PRODUCER) });
    expect(retried.status()).toBe(400);
    expect((await retried.json()).message).toBe('Render job has already used its 1 attempts');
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
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: `Lưu trữ dự án ${title}` }).click();
    await expect(page.getByText(`Đã lưu trữ dự án "${title}".`)).toBeVisible();
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    const list = await getJson(request, ws.tokens.REVIEWER, `/workspaces/${ws.workspaceId}/scripts`);
    expect(JSON.stringify(list)).not.toContain(id);
  });
});
