import { expect, test, type Page } from '@playwright/test';
import {
  API_URL, CHANGED_PASSWORD, authHeader, clipInReview, getJson, getProject, outsider, post, runId, setupWorkspace,
} from './support/api';
import { openProject, signInReady } from './support/ui';

/**
 * WF-04, the parts WF-04 itself does not walk: the thread of a clip note (reply, resolve, reopen,
 * delete, and who may do which), notes pinned to a scene and who may read them, the library's
 * filters and clip detail, and withdrawing a published clip (BR-NEW-E).
 */
type Note = { id: string; status: string; content: string; parentId?: string | null };

async function notes(request: Parameters<typeof getJson>[0], token: string, projectId: string): Promise<Note[]> {
  const body = await getJson(request, token, `/scripts/${projectId}/qa-comments`);
  return (Array.isArray(body) ? body : body.content) as Note[];
}

async function openVideoReview(page: Page) {
  await page.getByRole('button', { name: /2\. Duyệt Video Thành Phẩm/ }).click();
  await page.getByRole('button', { name: /Web Player Trực Tiếp/ }).click();
}

/** The innermost block holding the note's text and its own buttons. */
const noteCard = (page: Page, text: string) =>
  page.locator('div').filter({ has: page.getByText(text, { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'Trả lời' }) }).last();

test.describe.serial('WF-04 notes, library and withdrawal', () => {
  const run = runId();
  const title = `Gỡ xuất bản E2E ${run}`;
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;
  let projectId: string;

  test.beforeAll(async ({ request }) => {
    ws = await setupWorkspace(request, run);
    projectId = await clipInReview(request, ws, title);
  });

  test('a note is replied to, resolved, reopened and deleted; only its author deletes it', async ({ page, request }) => {
    const text = 'Giảm tốc độ chữ ở cảnh 1.';
    await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    await openVideoReview(page);
    await page.getByPlaceholder('Nhập góp ý sư phạm hoặc đồ họa...').fill(text);
    await page.getByRole('button', { name: 'Ghim Vào Clip' }).click();
    await expect.poll(async () => (await notes(request, ws.tokens.REVIEWER, projectId)).filter((n) => n.content === text).length).toBe(1);
    const noteId = (await notes(request, ws.tokens.REVIEWER, projectId)).find((n) => n.content === text)!.id;

    const card = noteCard(page, text);
    await card.getByRole('button', { name: 'Trả lời' }).click();
    await page.getByPlaceholder('Nhập câu trả lời cho nhận xét này...').fill('Đã ghi nhận, sẽ sửa.');
    await page.getByRole('button', { name: 'Gửi Phản Hồi' }).click();
    await expect(page.getByText('Đã gửi phản hồi nhận xét.')).toBeVisible();
    await expect(card.getByText('Đã ghi nhận, sẽ sửa.')).toBeVisible();

    // The producer answers in the thread but may neither reopen nor delete the reviewer's note.
    await post(request, ws.tokens.PRODUCER, `/qa-comments/${noteId}/replies`, { content: 'Producer: đã giảm tốc độ.' });
    expect((await request.delete(`${API_URL}/qa-comments/${noteId}`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(403);

    await card.getByRole('button', { name: 'Đánh dấu đã sửa' }).click();
    await expect(card.getByRole('button', { name: 'Mở lại' })).toBeVisible();
    expect((await request.put(`${API_URL}/qa-comments/${noteId}/reopen`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(403);
    await card.getByRole('button', { name: 'Mở lại' }).click();
    await expect(page.getByText('Đã mở lại nhận xét.')).toBeVisible();
    await expect.poll(async () => (await notes(request, ws.tokens.REVIEWER, projectId)).find((n) => n.id === noteId)?.status).not.toBe('RESOLVED');

    // The reviewer deletes their own reply, then the note.
    await card.getByTitle('Xóa phản hồi').first().click();
    await expect(card.getByText('Đã ghi nhận, sẽ sửa.')).toBeHidden();
    await card.getByTitle('Xóa nhận xét').click();
    await expect(page.getByText('Đã xóa nhận xét.')).toBeVisible();
    await expect.poll(async () => (await notes(request, ws.tokens.REVIEWER, projectId)).some((n) => n.id === noteId)).toBe(false);
  });

  test('a note pinned to a scene is read by the team and refused to an outsider', async ({ request }) => {
    const sceneId = (await getProject(request, ws.tokens.REVIEWER, projectId)).scenes[0].id as string;
    const pinned = await post(request, ws.tokens.REVIEWER, `/scripts/${projectId}/qa-comments`, { sceneId, content: 'Cảnh 1: thiếu đơn vị.' });
    const onScene = await getJson(request, ws.tokens.PRODUCER, `/scenes/${sceneId}/comments`);
    expect(onScene.map((n: Note) => n.content)).toContain('Cảnh 1: thiếu đơn vị.');

    const stranger = await outsider(request, ws.adminToken, run);
    for (const path of [`/scenes/${sceneId}/comments`, `/scripts/${projectId}/qa-comments`, `/scripts/${projectId}/qa-report`]) {
      const res = await request.get(`${API_URL}${path}`, { headers: authHeader(stranger.token) });
      expect([403, 404], `outsider GET ${path}`).toContain(res.status());
    }
    const empty = await request.post(`${API_URL}/scripts/${projectId}/qa-comments`, { headers: authHeader(ws.tokens.REVIEWER), data: { sceneId, content: ' ' } });
    expect(empty.status()).toBe(400);
    expect((await request.delete(`${API_URL}/qa-comments/${pinned.id}`, { headers: authHeader(ws.tokens.REVIEWER) })).status()).toBe(204);
  });

  test('the published clip is in the library with its filters and detail, then withdrawn for good', async ({ page, request }) => {
    await post(request, ws.tokens.REVIEWER, `/scripts/${projectId}/approve-video`);
    await expect.poll(async () => (await getProject(request, ws.tokens.REVIEWER, projectId)).videoStatus, { timeout: 30_000 }).toBe('APPROVED');
    await post(request, ws.tokens.PRODUCER, `/scripts/${projectId}/publish`, {
      targets: ['INTERNAL_LIBRARY', 'LMS'], title, idempotencyKey: `e2e-${run}`, legacyUnverifiedAcknowledged: true,
    });
    await expect.poll(async () => (await getProject(request, ws.tokens.PRODUCER, projectId)).videoStatus).toBe('PUBLISHED');

    const filters = await getJson(request, ws.tokens.PRODUCER, '/library/filters');
    expect(JSON.stringify(filters)).toContain('Physics');
    const detail = await getJson(request, ws.tokens.PRODUCER, `/library/clips/${projectId}`);
    expect(detail.title).toBe(title);

    // Only the reviewer, the Leader or an Admin withdraws, and never without a reason.
    expect((await request.post(`${API_URL}/scripts/${projectId}/withdraw`, { headers: authHeader(ws.tokens.PRODUCER), data: { reason: 'x' } })).status()).toBe(403);
    const blank = await request.post(`${API_URL}/scripts/${projectId}/withdraw`, { headers: authHeader(ws.tokens.REVIEWER), data: { reason: '  ' } });
    expect(blank.status()).toBe(400);
    expect((await blank.json()).code).toBe('WITHDRAW_REASON_REQUIRED');

    await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    // Exact: the project card's own buttons carry its title, which starts with the same words.
    await page.getByRole('button', { name: 'Gỡ xuất bản', exact: true }).click();
    const confirm = page.getByRole('button', { name: 'Xác nhận gỡ xuất bản' });
    await expect(confirm).toBeDisabled();
    await page.getByLabel('Lý do gỡ xuất bản').fill('Sai công thức ở cảnh 2');
    await confirm.click();
    await expect(page.getByText('Đã gỡ xuất bản.')).toBeVisible();
    await expect(page.getByText('Sai công thức ở cảnh 2')).toBeVisible();
    await expect.poll(async () => (await getProject(request, ws.tokens.REVIEWER, projectId)).videoStatus).toBe('WITHDRAWN');

    // Gone from the library; final: no second withdrawal, render or publish.
    const gone = await request.get(`${API_URL}/library/clips/${projectId}`, { headers: authHeader(ws.tokens.PRODUCER) });
    expect(gone.status()).toBe(400);
    expect((await gone.json()).message).toBe('Clip chưa được xuất bản nên không có trong thư viện');
    const listed = await getJson(request, ws.tokens.PRODUCER, '/library/clips');
    expect(JSON.stringify(listed)).not.toContain(projectId);
    const again = await request.post(`${API_URL}/scripts/${projectId}/withdraw`, { headers: authHeader(ws.tokens.REVIEWER), data: { reason: 'lần hai' } });
    expect(again.status()).toBe(409);
    expect((await request.post(`${API_URL}/render/projects/${projectId}/start`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(409);
    const republish = await request.post(`${API_URL}/scripts/${projectId}/publish`, {
      headers: authHeader(ws.tokens.PRODUCER), data: { targets: ['INTERNAL_LIBRARY'], title, idempotencyKey: `e2e-again-${run}`, legacyUnverifiedAcknowledged: true },
    });
    expect(republish.status()).toBe(409);
    const effects = await request.post(`${API_URL}/scripts/${projectId}/withdraw/effects`, { headers: authHeader(ws.tokens.REVIEWER) });
    expect(effects.ok(), await effects.text()).toBeTruthy();
  });
});
