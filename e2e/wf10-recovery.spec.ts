import { expect, test, type APIRequestContext } from '@playwright/test';
import { API_URL, CHANGED_PASSWORD, approvedProject, createProject, getProject, post, runId, setupWorkspace, syncedFormulaScenes } from './support/api';
import { openProject, signInReady } from './support/ui';

/**
 * WF-10 The main flow when something goes wrong: a script or clip sent back, a render that fails
 * after approval, two people deciding at the same moment. Each case stopped a project for good
 * before 23/12/2026.
 */
const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

/** Approved script with synced narration, handed to the Reviewer in the web player. */
async function sendClipToReview(request: APIRequestContext, producer: string, id: string) {
  await post(request, producer, `/scripts/${id}/sync-durations`, { baseRevision: 0 });
  await post(request, producer, `/scripts/${id}/submit-video-review`);
}

test.describe('WF-10 recovery in the main flow', () => {
  const run = `wf10-${runId()}`;
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;

  test.beforeAll(async ({ request }) => { ws = await setupWorkspace(request, run); });

  test('a scene note reaches the Writer in the new version and does not block the video', async ({ page, request }) => {
    const title = `Ghi chú cảnh ${run}`;
    const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, title, syncedFormulaScenes());
    await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
    const scene = (await getProject(request, ws.tokens.REVIEWER, id)).scenes[0].id;
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/qa-comments`, { sceneId: scene, content: 'Thiếu ví dụ thực tế' });
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/request-changes`, { note: 'Bổ sung ví dụ' });

    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    await expect(page.getByRole('region', { name: 'Nhận xét của Reviewer' })).toBeVisible();
    await expect(page.getByText('Thiếu ví dụ thực tế')).toBeVisible();

    // Nobody closes the note; the clip is still approved.
    await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/approve`, { note: 'đạt' });
    await sendClipToReview(request, ws.tokens.PRODUCER, id);
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/approve-video`);
    expect((await getProject(request, ws.tokens.REVIEWER, id)).videoStatus).toBe('APPROVED');
  });

  test('the Producer sees each pinned note, marks it fixed and sends the clip again', async ({ page, request }) => {
    const title = `Ghi chú video ${run}`;
    const id = await approvedProject(request, ws, title, syncedFormulaScenes());
    await sendClipToReview(request, ws.tokens.PRODUCER, id);
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/qa-comments`, { timestampSec: 4, content: 'Chữ công thức nhỏ' });
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/send-back`, { note: 'Sửa cỡ chữ' });

    await signInReady(page, ws.producer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    const notes = page.getByRole('region', { name: 'Nhận xét của Reviewer trên video' });
    await expect(notes.getByText('Chữ công thức nhỏ')).toBeVisible();
    await notes.getByRole('button', { name: 'Xem đoạn 0:04' }).click();
    await notes.getByRole('button', { name: 'Đã sửa' }).click();
    await expect(notes).toBeHidden();
    await page.getByRole('button', { name: 'Gửi duyệt' }).click();
    await expect.poll(async () => (await getProject(request, ws.tokens.PRODUCER, id)).videoStatus).toBe('IN_QA');
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/approve-video`);
  });

  test('a render that fails after approval is started again and the clip is published', async ({ page, request }) => {
    const title = `Kết xuất lại [render-fail-once] ${run}`;
    const id = await approvedProject(request, ws, title, syncedFormulaScenes());
    await sendClipToReview(request, ws.tokens.PRODUCER, id);
    await post(request, ws.tokens.REVIEWER, `/scripts/${id}/approve-video`);

    await signInReady(page, ws.producer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    const publish = page.getByRole('button', { name: 'Xuất bản', exact: true });
    const again = page.getByRole('button', { name: 'Kết xuất lại', exact: true });
    await expect(again).toBeEnabled({ timeout: 20_000 });
    await expect(publish).toHaveCount(0);
    await expect(page.getByText(/không cần duyệt lại video/)).toBeVisible();
    await again.click();
    await expect(publish).toBeEnabled({ timeout: 30_000 });
    expect((await getProject(request, ws.tokens.PRODUCER, id)).videoStatus).toBe('APPROVED');

    // The new file belongs to the approval that was already given, so it can be published.
    await publish.click();
    // A new workspace starts in ADVISORY mode, where publishing an unverified STEM brief is confirmed.
    await page.getByRole('checkbox', { name: /Tôi xác nhận xuất bản nội dung chưa được thẩm định STEM/ }).check();
    await page.getByRole('button', { name: 'Xuất bản vào thư viện' }).click();
    await expect.poll(async () => (await getProject(request, ws.tokens.PRODUCER, id)).videoStatus).toBe('PUBLISHED');
  });

  test('six projects of one team are submitted and approved at the same moment', async ({ request }) => {
    const ids = await Promise.all([1, 2, 3, 4, 5, 6].map((n) =>
      createProject(request, ws.tokens.WRITER, ws.workspaceId, `Cùng lúc ${n} ${run}`, syncedFormulaScenes())));
    const all = async (token: string, path: string) => Promise.all(ids.map(async (id) =>
      (await request.post(`${API_URL}/scripts/${id}/${path}`, { ...auth(token), data: {} })).status()));
    expect(await all(ws.tokens.WRITER, 'submit-review')).toEqual(ids.map(() => 200));
    expect(await all(ws.tokens.REVIEWER, 'approve')).toEqual(ids.map(() => 200));
  });

  test('a finished render tells the Reviewer, and the Writer finds the video under "Chờ duyệt video"', async ({ page, request }) => {
    const title = `Render trước ${run}`;
    const id = await approvedProject(request, ws, title, syncedFormulaScenes());
    await post(request, ws.tokens.PRODUCER, `/scripts/${id}/sync-durations`, { baseRevision: 0 });
    await post(request, ws.tokens.PRODUCER, `/render/projects/${id}/start`);
    await expect.poll(async () => (await getProject(request, ws.tokens.PRODUCER, id)).videoStatus, { timeout: 30_000 }).toBe('IN_QA');
    await expect.poll(async () => {
      const inbox = await (await request.get(`${API_URL}/notifications`, auth(ws.tokens.REVIEWER))).json();
      return inbox.items.filter((n: { projectId: string; type: string }) => n.projectId === id && n.type === 'CLIP_SUBMITTED').length;
    }).toBe(1);

    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await page.getByRole('button', { name: /Chờ duyệt video/ }).click();
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
  });
});
