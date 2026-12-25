import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  ADMIN, API_URL, CURRICULUM_CODE, CHANGED_PASSWORD, approvedProject, authHeader, createProject, getJson, login, outsider, post, provision, runId, setupWorkspace,
} from './support/api';
import { signIn, signInReady } from './support/ui';

/**
 * The Admin's side and the notification bell, beyond WF-01: editing a workspace and moving it
 * through ACTIVE, INACTIVE and ARCHIVED (read-only, reasons, forbidden moves), who may be seated,
 * animation templates, deleting an account, system metrics and render jobs, the AI budget, the
 * STEM catalogue import, the whitelist mail, and reading notifications one by one or all at once.
 */
test.describe.serial('Admin tools, workspace lifecycle and notifications', () => {
  const run = runId();
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;
  let admin: string;

  test.beforeAll(async ({ request }) => {
    ws = await setupWorkspace(request, run);
    admin = await login(request, ADMIN.username, ADMIN.password);
  });

  test('a workspace is edited, paused, archived and restored; a paused workspace is read-only', async ({ request }) => {
    const shown = await getJson(request, admin, `/workspaces/${ws.workspaceId}`);
    expect(shown.name).toBe(`E2E Workspace ${run}`);
    const edit = { name: `E2E Workspace ${run} (Tổ Lý)`, department: 'Vật Lý', leaderUserId: ws.writer.id, leaderRole: 'WRITER' };
    expect((await request.put(`${API_URL}/workspaces/${ws.workspaceId}`, { headers: authHeader(ws.tokens.WRITER), data: edit })).status()).toBe(403);
    const edited = await request.put(`${API_URL}/workspaces/${ws.workspaceId}`, { headers: authHeader(admin), data: edit });
    expect(edited.status(), await edited.text()).toBe(200);
    expect((await edited.json()).name).toBe(edit.name);

    // Whom to seat is the Leader's business: a fresh account joins, a member does not join twice.
    const stranger = await outsider(request, admin, run);
    const seat = (token: string, login: string) => request.post(`${API_URL}/workspaces/${ws.workspaceId}/members`, {
      headers: authHeader(token), data: { login, role: 'PRODUCER' },
    });
    expect((await seat(admin, stranger.username)).status()).toBe(403);
    const seated = await seat(ws.tokens.WRITER, stranger.username);
    expect(seated.status(), await seated.text()).toBe(201);
    expect((await seated.json()).member.userId).toBe(stranger.id);
    expect((await seat(ws.tokens.WRITER, stranger.username)).status()).toBe(409);

    const status = (body: object) => request.patch(`${API_URL}/workspaces/${ws.workspaceId}/status`, { headers: authHeader(admin), data: body });
    const noReason = await status({ status: 'INACTIVE' });
    expect(noReason.status()).toBe(400);
    expect((await noReason.json()).code).toBe('WORKSPACE_STATUS_REASON_REQUIRED');
    expect((await status({ status: 'INACTIVE', reason: 'Tạm dừng hết học kỳ' })).status()).toBe(200);
    const blocked = await request.post(`${API_URL}/workspaces/${ws.workspaceId}/scripts`, {
      headers: authHeader(ws.tokens.WRITER), data: { title: `Khi tạm dừng ${run}`, curriculumCode: CURRICULUM_CODE, scenes: [] },
    });
    expect([403, 409], 'a paused workspace takes no new project').toContain(blocked.status());
    expect((await status({ status: 'ACTIVE' })).status()).toBe(200);
    expect((await status({ status: 'ARCHIVED', reason: 'Tổ giải thể' })).status()).toBe(200);
    const backwards = await status({ status: 'INACTIVE', reason: 'thử' });
    expect(backwards.status()).toBe(409);
    expect((await backwards.json()).code).toBe('WORKSPACE_TRANSITION_NOT_ALLOWED');
    expect((await status({ status: 'ACTIVE', reason: 'Tổ hoạt động lại' })).status()).toBe(200);
    await createProject(request, ws.tokens.WRITER, ws.workspaceId, `Sau khi mở lại ${run}`);

    // Not while a render runs.
    const rendering = await approvedProject(request, ws, `Đang render ${run}`);
    await post(request, ws.tokens.PRODUCER, `/render/projects/${rendering}/start`);
    const busy = await status({ status: 'INACTIVE', reason: 'Tạm dừng' });
    expect(busy.status()).toBe(409);
    expect((await busy.json()).code).toBe('WORKSPACE_RENDER_RUNNING');
  });

  test('templates: the Admin creates, reads, renames and deletes one; others may not', async ({ request }) => {
    const body = { name: `Mẫu E2E ${run}`, category: 'MATH_FORMULA', isActive: true };
    expect((await request.post(`${API_URL}/templates`, { headers: authHeader(ws.tokens.WRITER), data: body })).status()).toBe(403);
    const created = await request.post(`${API_URL}/templates`, { headers: authHeader(admin), data: body });
    expect(created.status(), await created.text()).toBe(201);
    const id = (await created.json()).id as string;
    expect((await getJson(request, ws.tokens.WRITER, `/templates/${id}`)).name).toBe(body.name);
    const renamed = await request.put(`${API_URL}/templates/${id}`, { headers: authHeader(admin), data: { ...body, name: `${body.name} (sửa)` } });
    expect(renamed.status(), await renamed.text()).toBe(200);
    expect(JSON.stringify(await getJson(request, ws.tokens.WRITER, '/templates'))).toContain(`${body.name} (sửa)`);
    expect((await request.post(`${API_URL}/templates`, { headers: authHeader(admin), data: { name: ' ' } })).status()).toBe(400);
    expect((await request.delete(`${API_URL}/templates/${id}`, { headers: authHeader(ws.tokens.WRITER) })).status()).toBe(403);
    expect((await request.delete(`${API_URL}/templates/${id}`, { headers: authHeader(admin) })).status()).toBe(204);
    expect((await request.get(`${API_URL}/templates/${id}`, { headers: authHeader(admin) })).status()).toBe(404);
  });

  test('accounts: read by the Admin or oneself; deleting needs the current version', async ({ request }) => {
    const gone = await provision(request, admin, `E2E Xoá ${run}`, `e2e-delete-${run}`, 'WRITER');
    const own = await login(request, gone.username, 'E2e-initial-123');
    const user = await getJson(request, admin, `/users/${gone.id}`);
    expect(user.username).toBe(gone.username);
    expect((await request.get(`${API_URL}/users/${gone.id}`, { headers: authHeader(ws.tokens.WRITER) })).status()).toBe(403);
    const stale = await request.delete(`${API_URL}/users/${gone.id}`, { headers: { ...authHeader(admin), 'If-Match': String(Number(user.version) + 5) } });
    expect(stale.status()).toBe(409);
    expect((await request.delete(`${API_URL}/users/${gone.id}`, { headers: { ...authHeader(ws.tokens.WRITER), 'If-Match': String(user.version) } })).status()).toBe(403);
    expect((await request.delete(`${API_URL}/users/${gone.id}`, { headers: { ...authHeader(admin), 'If-Match': String(user.version) } })).status()).toBe(204);
    expect((await request.get(`${API_URL}/users/${gone.id}`, { headers: authHeader(admin) })).status()).toBe(404);
    expect((await request.get(`${API_URL}/auth/me`, { headers: authHeader(own) })).status()).toBe(401);

    // Nobody signs themselves up: accounts come from the Admin, a whitelist or an application.
    // The endpoint is denied outright at the security layer, signed in or not.
    const signup = { fullName: 'Tự Đăng Ký', username: `e2e-self-${run}`, password: 'E2e-self-123456' };
    expect((await request.post(`${API_URL}/auth/register`, { data: signup })).status()).toBe(401);
    expect((await request.post(`${API_URL}/auth/register`, { headers: authHeader(ws.tokens.WRITER), data: signup })).status()).toBe(401);
    expect((await request.post(`${API_URL}/auth/login`, { data: { username: signup.username, password: signup.password } })).status()).toBe(401);
  });

  test('metrics, render jobs, the STEM catalogue and the whitelist mail are the Admin\'s', async ({ request }) => {
    for (const path of ['/admin/metrics', '/admin/render-jobs', '/admin/ai-settings']) {
      expect((await request.get(`${API_URL}${path}`, { headers: authHeader(admin) })).status(), path).toBe(200);
      expect((await request.get(`${API_URL}${path}`, { headers: authHeader(ws.tokens.WRITER) })).status(), path).toBe(403);
    }
    expect(JSON.stringify(await getJson(request, admin, '/admin/render-jobs'))).toContain(`Đang render ${run}`);

    expect((await request.get(`${API_URL}/stem/frameworks`, { headers: authHeader(ws.tokens.WRITER) })).status()).toBe(403);
    const frameworks = await getJson(request, admin, '/stem/frameworks');
    expect(Array.isArray(frameworks) ? frameworks.length : Object.keys(frameworks).length).toBeGreaterThan(0);
    // By pack name (the Admin screen's default) and as an uploaded file's items: the seeded demo
    // pack is already there, so both only skip.
    const byName = await post(request, admin, '/stem/catalog/import', { pack: 'stem-demo-pack.v1', idempotencyKey: `e2e-import-${run}` });
    expect(byName.created).toBe(0);
    expect(byName.skipped).toBeGreaterThan(0);
    const file = JSON.parse(readFileSync(`${process.env.E2E_BE_DIR ?? '../STEMotion_BE'}/src/main/resources/stem/demo-pack/stem-demo-pack.v1.json`, 'utf-8'));
    const byFile = await post(request, admin, '/stem/catalog/import', { schemaVersion: 'stem.v1', idempotencyKey: `e2e-file-${run}`, items: file.items });
    expect(byFile).toEqual({ created: 0, skipped: byName.skipped });
    expect((await request.post(`${API_URL}/stem/catalog/import`, { headers: authHeader(ws.tokens.WRITER), data: { pack: 'stem-demo-pack.v1', idempotencyKey: `e2e-x-${run}` } })).status()).toBe(403);
    const unknown = await request.post(`${API_URL}/stem/catalog/import`, { headers: authHeader(admin), data: { pack: 'khong-co-goi-nay', idempotencyKey: `e2e-bad-${run}` } });
    expect(unknown.status()).toBe(400);
    expect((await unknown.json()).message).toContain('Unknown demo pack');

    const listed = await request.post(`${API_URL}/admin/google-whitelist`, { headers: authHeader(admin), data: { email: `mail.${run}@gmail.com` } });
    expect(listed.status()).toBe(201);
    const entry = await listed.json();
    const resend = await request.post(`${API_URL}/admin/google-whitelist/${entry.id}/notifications/resend`, { headers: authHeader(admin), data: { version: entry.version } });
    expect([200, 202, 409], await resend.text()).toContain(resend.status());
    expect((await request.post(`${API_URL}/admin/google-whitelist/${entry.id}/notifications/resend`, { headers: authHeader(ws.tokens.WRITER), data: { version: entry.version } })).status()).toBe(403);
  });

  test('the AI budget is saved from the Admin screen; a stale save is refused', async ({ page, request }) => {
    const before = await getJson(request, admin, '/admin/ai-settings');
    await signIn(page, ADMIN.username, ADMIN.password);
    await page.getByRole('button', { name: 'Cấu hình AI', exact: true }).click();
    const budget = page.getByLabel('Ngân sách mỗi tháng (USD)');
    await budget.fill(String(Number(before.monthlyBudgetUsd) + 1));
    await page.getByRole('button', { name: 'Lưu cấu hình' }).click();
    await expect.poll(async () => (await getJson(request, admin, '/admin/ai-settings')).revision).toBe(before.revision + 1);
    expect(Number((await getJson(request, admin, '/admin/ai-settings')).monthlyBudgetUsd)).toBe(Number(before.monthlyBudgetUsd) + 1);

    const restore = {
      allowedAiProviders: before.allowedAiProviders, allowedModels: before.allowedModels, allowedVoices: before.allowedVoices,
      monthlyBudgetUsd: before.monthlyBudgetUsd, perClipCapUsd: before.perClipCapUsd,
    };
    const stale = await request.put(`${API_URL}/admin/ai-settings`, { headers: authHeader(admin), data: { ...restore, baseRevision: before.revision } });
    expect(stale.status()).toBe(409);
    const negative = await request.put(`${API_URL}/admin/ai-settings`, { headers: authHeader(admin), data: { ...restore, monthlyBudgetUsd: -1, baseRevision: before.revision + 1 } });
    expect(negative.status()).toBe(400);
    expect((await request.put(`${API_URL}/admin/ai-settings`, { headers: authHeader(admin), data: { ...restore, baseRevision: before.revision + 1 } })).ok()).toBeTruthy();
  });

  test('notifications are read one at a time, then all at once from the bell', async ({ page, request }) => {
    for (const n of [1, 2]) {
      const id = await createProject(request, ws.tokens.WRITER, ws.workspaceId, `Thông báo ${n} ${run}`);
      await post(request, ws.tokens.WRITER, `/scripts/${id}/submit-review`);
      await post(request, ws.tokens.REVIEWER, `/scripts/${id}/request-changes`, { note: `Sửa lần ${n}` });
    }
    const unread = async () => {
      const body = await getJson(request, ws.tokens.WRITER, '/notifications');
      const items = (Array.isArray(body) ? body : body.content ?? body.items) as { id: string; read: boolean }[];
      return items.filter((i) => !i.read);
    };
    await expect.poll(async () => (await unread()).length).toBeGreaterThanOrEqual(2);
    const first = (await unread())[0];
    const read = await request.post(`${API_URL}/notifications/${first.id}/read`, { headers: authHeader(ws.tokens.WRITER) });
    expect(read.ok(), await read.text()).toBeTruthy();
    expect((await unread()).some((i) => i.id === first.id)).toBe(false);
    // Someone else's notice is not theirs to mark: the call is a silent no-op (it does not reveal
    // whether the notice exists) and the writer's notice stays unread.
    const others = (await unread())[0];
    expect((await request.post(`${API_URL}/notifications/${others.id}/read`, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(204);
    expect((await unread()).some((i) => i.id === others.id)).toBe(true);

    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    // Anchored: the cards of the projects above carry "Thông báo" in their buttons' names too.
    await page.getByRole('button', { name: /^Thông báo/ }).click();
    await page.getByRole('button', { name: 'Đánh dấu đã đọc hết' }).click();
    await expect.poll(async () => (await unread()).length).toBe(0);
  });
});
