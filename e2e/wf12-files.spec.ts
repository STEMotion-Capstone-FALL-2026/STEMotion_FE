import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  API_URL, CHANGED_PASSWORD, authHeader, clipInReview, createProject, getProject, outsider, post, runId, setupWorkspace,
} from './support/api';
import { openProject, signInReady } from './support/ui';

/**
 * Defense round 2, package 4: a script goes out to Excel and back, a review comment carries a file, and
 * every screen that offers a clip says what the file is before it is opened.
 */
test.describe.serial('WF-12 Excel and files', () => {
  const run = runId();
  const scriptTitle = `Định luật Ôm Excel ${run}`;
  const clipTitle = `Định luật Ôm ${run}`;
  const clipFacts = '0:21 · 1920×1080 · 30 fps · 18,4 MB';
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;
  let scriptId: string;
  let clipId: string;

  test.beforeAll(async ({ request }) => {
    ws = await setupWorkspace(request, run);
    scriptId = await createProject(request, ws.tokens.WRITER, ws.workspaceId, scriptTitle);
    clipId = await clipInReview(request, ws, clipTitle);
  });

  const openImport = async (page: Page) => {
    await openProject(page, scriptTitle);
    await page.getByRole('button', { name: 'Nhập từ Excel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nhập kịch bản từ Excel' });
    await expect(dialog).toContainText('Chỉ nhận .xlsx, tối đa 2 MB');
    return dialog;
  };

  test('the template is downloaded, compared and applied; a broken file changes nothing', async ({ page, request }) => {
    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    let dialog = await openImport(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'Tải file mẫu (.xlsx)' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`Kịch bản - ${scriptTitle}.xlsx`);
    const template = await readFile(await download.path());
    const upload = (buffer: Buffer, name = 'kich-ban.xlsx') =>
      dialog.getByTestId('workbook-input').setInputFiles({ name, mimeType: '', buffer });
    const apply = dialog.getByRole('button', { name: 'Áp dụng vào dự án' });

    await upload(template);
    await expect(dialog.getByText('Nội dung trong file giống hệt nội dung trên web, không có gì để áp dụng.')).toBeVisible();
    await expect(apply).toBeDisabled();
    await upload(Buffer.from('không phải Excel'));
    await expect(dialog.getByRole('alert')).toContainText('Không đọc được tệp Excel');
    await upload(template, 'kich-ban.xls');
    await expect(dialog.getByRole('alert')).toContainText('Chỉ nhận .xlsx');
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    await expect(dialog).toBeHidden();

    // The draft moves on without the second scene; the file still has both.
    const project = await getProject(request, ws.tokens.WRITER, scriptId);
    const [first] = project.scenes;
    const saved = await request.put(`${API_URL}/scripts/${scriptId}`, {
      headers: authHeader(ws.tokens.WRITER),
      data: { baseRevision: project.draftRevision, scenes: [{ ...first, narration: 'Lời thoại viết vội trên web.' }] },
    });
    expect(saved.ok(), await saved.text()).toBeTruthy();
    await page.reload();
    dialog = await openImport(page);
    await upload(template);
    const preview = dialog.getByRole('region', { name: 'Xem trước thay đổi' });
    await expect(preview).toContainText('Kịch bản trên web đã được sửa sau khi tải file mẫu');
    await expect(preview).toContainText('sau khi áp dụng có 2 cảnh');
    await expect(preview).toContainText('Lời thoại viết vội trên web.');
    await expect(preview.getByRole('heading', { name: 'Cảnh 2: Cảnh 2 (cảnh mới)' })).toBeVisible();
    expect((await getProject(request, ws.tokens.WRITER, scriptId)).scenes, 'a preview writes nothing').toHaveLength(1);

    await dialog.getByRole('button', { name: 'Áp dụng vào dự án' }).click();
    await expect(page.getByText('Đã áp dụng nội dung từ Excel vào kịch bản.')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Phân Cảnh (2)')).toBeVisible();
    const restored = await getProject(request, ws.tokens.WRITER, scriptId);
    expect(restored.scenes.map((s: { narration: string }) => s.narration)).toEqual(project.scenes.map((s: { narration: string }) => s.narration));
    expect(restored.scenes[0].id, 'the scene that stayed is the same scene').toBe(first.id);

    const refused = await request.get(`${API_URL}/scripts/${scriptId}/workbook`, { headers: authHeader(ws.tokens.REVIEWER) });
    expect(refused.status()).toBe(403);
  });

  test('a review comment carries a file that only the team can download', async ({ page, request }) => {
    const pdf = Buffer.from(`%PDF-1.4\n% phiếu góp ý ${run}\n%%EOF\n`);
    await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
    await openProject(page, clipTitle);
    await page.getByRole('button', { name: /2\. Duyệt Video Thành Phẩm/ }).click();
    const info = page.getByRole('region', { name: 'Thông tin video' });
    for (const fact of [`${clipTitle}.mp4`, '0:21', '1920×1080 · 30 fps', '18,4 MB']) await expect(info).toContainText(fact);
    await page.getByRole('button', { name: /Web Player Trực Tiếp/ }).click();
    await expect(page.getByText('.docx, .pdf, .png, .jpg; tối đa 10 MB').first()).toBeVisible();
    const input = page.getByTestId('attachment-input').first();
    await input.setInputFiles({ name: 'chuong-trinh.exe', mimeType: '', buffer: Buffer.from('MZ') });
    await expect(page.getByText(/"chuong-trinh\.exe" không đúng loại/)).toBeVisible();
    await input.setInputFiles({ name: 'Phiếu góp ý.pdf', mimeType: 'application/pdf', buffer: pdf });
    await page.getByPlaceholder('Nhập góp ý sư phạm hoặc đồ họa...').fill('Xem phiếu góp ý kèm theo.');
    await page.getByRole('button', { name: 'Ghim Vào Clip' }).click();
    const file = page.getByRole('button', { name: 'Tải tệp Phiếu góp ý.pdf' });
    await expect(file).toContainText('PDF · 1 KB');
    const [download] = await Promise.all([page.waitForEvent('download'), file.click()]);
    expect(download.suggestedFilename()).toBe('Phiếu góp ý.pdf');
    expect((await readFile(await download.path())).equals(pdf)).toBe(true);

    const list = await request.get(`${API_URL}/scripts/${clipId}/qa-comments`, { headers: authHeader(ws.tokens.PRODUCER) });
    const note = (await list.json()).find((n: { attachment?: { name: string } }) => n.attachment?.name === 'Phiếu góp ý.pdf');
    const path = `${API_URL}/qa-comments/${note.id}/attachment`;
    expect((await request.get(path, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(200);
    const stranger = await outsider(request, ws.adminToken, run);
    expect([403, 404]).toContain((await request.get(path, { headers: authHeader(stranger.token) })).status());

    // The file goes with its note.
    expect((await request.delete(`${API_URL}/qa-comments/${note.id}`, { headers: authHeader(ws.tokens.REVIEWER) })).status()).toBe(204);
    expect((await request.get(path, { headers: authHeader(ws.tokens.PRODUCER) })).status()).toBe(404);
  });

  test('producer and library say what the clip file is before it is downloaded', async ({ page, request }) => {
    await signInReady(page, ws.producer.username, CHANGED_PASSWORD);
    await openProject(page, clipTitle);
    const file = page.getByTestId('producer-clip-file');
    await expect(file).toContainText(`${clipTitle}.mp4`);
    await expect(file).toContainText(clipFacts);

    await post(request, ws.tokens.REVIEWER, `/scripts/${clipId}/approve-video`);
    await expect.poll(async () => (await getProject(request, ws.tokens.REVIEWER, clipId)).videoStatus, { timeout: 30_000 }).toBe('APPROVED');
    await post(request, ws.tokens.PRODUCER, `/scripts/${clipId}/publish`, {
      targets: ['INTERNAL_LIBRARY'], title: clipTitle, idempotencyKey: `e2e-files-${run}`, legacyUnverifiedAcknowledged: true,
    });
    await expect.poll(async () => (await getProject(request, ws.tokens.PRODUCER, clipId)).videoStatus).toBe('PUBLISHED');
    await page.goto('/');
    await page.getByRole('button', { name: /Thư viện/i }).first().click();
    await expect(page.getByText(`${clipTitle}.mp4`).first()).toBeVisible();
    await expect(page.getByText(clipFacts).first()).toBeVisible();
  });
});
