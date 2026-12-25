import { expect, test } from '@playwright/test';
import { API_URL, CHANGED_PASSWORD, authHeader, getJson, getProject, runId, setupWorkspace } from './support/api';
import { openProject, pick, signInReady } from './support/ui';

/**
 * Defense round 2, package 3: a project teaches one requirement of the 2018 programme. Its grade, subject
 * and STEM policy come from that requirement; no Admin takes part and none of them can be typed.
 */
test.describe.serial('WF-11 curriculum requirement', () => {
  const run = runId();
  const title = `Bình giữ nhiệt mini ${run}`;
  const requirement = 'Lấy được ví dụ về hiện tượng dẫn nhiệt, đối lưu, bức xạ nhiệt và mô tả sơ lược được sự truyền năng lượng trong mỗi hiện tượng đó.';
  let ws: Awaited<ReturnType<typeof setupWorkspace>>;
  let projectId: string;

  test.beforeAll(async ({ request }) => {
    ws = await setupWorkspace(request, run);
  });

  test('from a product name to a project, through knowledge and a printed requirement', async ({ page, request }) => {
    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await page.getByLabel('Kiến thức cần dạy trong video mới').fill('Bình giữ nhiệt mini');
    await page.getByRole('button', { name: 'Bắt đầu soạn với chủ đề này' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Chương trình không có cụm từ “Bình giữ nhiệt mini”/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Tạo và soạn kịch bản' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Nhờ AI gợi ý kiến thức' }).click();
    // The third thing the AI names is not in the programme, so it is not offered.
    await expect(dialog.getByText('chân không lượng tử')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'dẫn nhiệt', exact: true }).click();

    await expect(dialog.getByRole('button', { name: 'Khoa học · Lớp 4' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Khoa học tự nhiên · Lớp 8' }).click();
    await dialog.getByRole('button', { name: requirement }).click();
    const chosen = dialog.getByRole('region', { name: 'Yêu cầu cần đạt' });
    await expect(chosen).toContainText('Khoa học tự nhiên lớp 8');
    await expect(chosen).toContainText('trang 49');
    await dialog.getByLabel('Tên dự án').fill(title);
    await dialog.getByRole('button', { name: 'Tạo và soạn kịch bản' }).click();
    await expect(page.getByText('Kịch bản chưa có phân cảnh')).toBeVisible();

    const mine = await getJson(request, ws.tokens.WRITER, '/scripts/mine');
    projectId = (Array.isArray(mine) ? mine : mine.content).find((p: { title: string }) => p.title === title).id;
    expect(await getProject(request, ws.tokens.WRITER, projectId)).toMatchObject({
      subject: 'Physics', gradeLevel: 'Lớp 8', curriculum: { code: 'KHTN8.49.8', text: requirement, page: 49 },
    });

    const project = await getProject(request, ws.tokens.WRITER, projectId);
    const saved = await request.put(`${API_URL}/scripts/${projectId}`, {
      headers: authHeader(ws.tokens.WRITER),
      data: {
        baseRevision: project.draftRevision,
        scenes: [{
          type: 'MATH_FORMULA', title: 'Ba cách truyền nhiệt', narration: 'Nhiệt truyền bằng dẫn nhiệt, đối lưu và bức xạ nhiệt.',
          durationInFrames: 300, latex: 'Q = mc\\Delta t', steps: [{ label: 'Công thức', latexSnippet: 'Q = mc', explanation: 'Nhiệt lượng.' }],
        }],
      },
    });
    expect(saved.ok(), await saved.text()).toBeTruthy();
  });

  test('the STEM brief has its policy, grade and requirement without an Admin', async ({ page, request }) => {
    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    await page.getByRole('tab', { name: /^Hồ sơ STEM/ }).click();
    await expect(page.getByRole('region', { name: 'Yêu cầu cần đạt' })).toContainText(requirement);
    await page.getByLabel('Phạm vi video').fill('Ba cách truyền nhiệt trong bình giữ nhiệt mini (TEST_ONLY)');
    await expect(page.getByText(/Hướng dẫn STEM THCS/)).toBeVisible();

    const versions = await getJson(request, ws.tokens.WRITER, `/scripts/${projectId}/versions`);
    // The form saves itself shortly after typing stops.
    const stem = () => getJson(request, ws.tokens.WRITER, `/scripts/${projectId}/versions/${versions[0].id}/stem`);
    await expect.poll(async () => (await stem()).brief?.scopeOfClip).toContain('Ba cách truyền nhiệt');
    const view = await stem();
    expect(view.effectiveMode).toBe('ADVISORY');
    expect(view.brief).toMatchObject({ gradeKey: 'GRADE_8', subjectKeys: ['Physics'], policyVersionId: '00000000-0000-0000-0000-000000000010' });
    expect(view.brief.outcomeIds).toHaveLength(1);
  });

  test('the server refuses a project without a requirement and a changed grade', async ({ request }) => {
    const create = (data: object) =>
      request.post(`${API_URL}/workspaces/${ws.workspaceId}/scripts`, { headers: authHeader(ws.tokens.WRITER), data });
    for (const [data, code] of [
      [{ title: 'Tích phân', subject: 'Math', gradeLevel: 'Lớp 1' }, 'CURRICULUM_REQUIRED'],
      [{ title: 'Tích phân', curriculumCode: 'TOAN1.99.1' }, 'CURRICULUM_UNKNOWN'],
    ] as const) {
      const res = await create(data);
      expect(res.status()).toBe(400);
      expect((await res.json()).code).toBe(code);
    }
    const project = await getProject(request, ws.tokens.WRITER, projectId);
    const moved = await request.put(`${API_URL}/scripts/${projectId}`, {
      headers: authHeader(ws.tokens.WRITER), data: { gradeLevel: 'Lớp 1', baseRevision: project.draftRevision },
    });
    expect(moved.status()).toBe(400);
    expect((await moved.json()).code).toBe('CURRICULUM_LOCKED');
    const integrals = await getJson(request, ws.tokens.WRITER, `/curriculum/outcomes?q=${encodeURIComponent('tích phân')}`);
    expect(integrals.outcomes.every((o: { grade: number }) => o.grade >= 10)).toBe(true);
  });

  test('the Leader changes how strictly STEM briefs are checked', async ({ page, request }) => {
    await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
    await page.getByRole('button', { name: 'Bảng điều phối' }).click();
    const board = page.getByRole('dialog', { name: 'Bảng điều phối của Trưởng nhóm' });
    await pick(board.getByRole('combobox', { name: 'Mức kiểm tra hồ sơ STEM', exact: true }), { label: 'Bắt buộc' });
    await board.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByText('Đã đổi mức kiểm tra hồ sơ STEM thành "Bắt buộc".')).toBeVisible();
    expect((await getJson(request, ws.tokens.WRITER, `/workspaces/${ws.workspaceId}/stem-settings`)).mode).toBe('STRICT');
    await pick(board.getByRole('combobox', { name: 'Mức kiểm tra hồ sơ STEM', exact: true }), { label: 'Khuyến nghị' });
    await board.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByText('Đã đổi mức kiểm tra hồ sơ STEM thành "Khuyến nghị".')).toBeVisible();
  });

  test('the Reviewer reads the requirement beside the script', async ({ page, request }) => {
    const sent = await request.post(`${API_URL}/scripts/${projectId}/submit-review`, { headers: authHeader(ws.tokens.WRITER), data: {} });
    expect(sent.ok(), await sent.text()).toBeTruthy();

    await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
    await openProject(page, title);
    const card = page.getByRole('region', { name: 'Yêu cầu cần đạt' });
    await expect(card).toContainText(requirement);
    await expect(card).toContainText('Thông tư 32/2018/TT-BGDĐT, chương trình môn Khoa học tự nhiên, trang 49');
  });
});
