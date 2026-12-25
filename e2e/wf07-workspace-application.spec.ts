import { expect, test } from '@playwright/test';
import { ADMIN, API_URL, getJson, googleSignIn, runId } from './support/api';
import { pick, signIn } from './support/ui';

// An organisation applies from the login page; the administrator refuses one application with a
// reason and approves another, which opens its workspace. That is the administrator's last step:
// the listed people sign in with Google (the E2E verifier) and find themselves in the workspace,
// where the contact, its Leader, adds one more person.
test('an organisation applies, the administrator approves one application and refuses another', async ({ page, request }) => {
  const run = runId();
  const school = `THPT E2E ${run}`;
  const other = `THCS E2E ${run}`;

  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng ký cho tổ chức' }).click();
  await expect(page.getByRole('heading', { name: 'Đăng ký không gian làm việc cho tổ chức' })).toBeVisible();
  await page.getByLabel('Tên trường hoặc tổ chức').fill(school);
  await page.getByLabel('Tên không gian làm việc').fill('Tổ KHTN');
  await page.getByLabel('Họ tên người đại diện').fill('Nguyễn Thị Lan');
  await page.getByLabel('Gmail người đại diện').fill(`lan.${run}@gmail.com`);
  await page.getByLabel('Số điện thoại').fill('0901 234 567');
  await pick(page.getByRole('combobox', { name: 'Vai trò của bạn', exact: true }), { value: 'WRITER' });
  await page.getByLabel('Họ tên thành viên 1').fill('Trần Văn Bình');
  await page.getByLabel('Gmail thành viên 1').fill(`binh.${run}@gmail.com`);
  await pick(page.getByRole('combobox', { name: 'Vai trò thành viên 1', exact: true }), { value: 'REVIEWER' });
  await page.getByLabel('Họ tên thành viên 2').fill('Lê Minh Châu');
  await page.getByLabel('Gmail thành viên 2').fill(`chau.${run}@gmail.com`);
  await pick(page.getByRole('combobox', { name: 'Vai trò thành viên 2', exact: true }), { value: 'PRODUCER' });
  await page.getByLabel('Mục đích sử dụng').fill('Làm video bài giảng Vật lí 9');
  await page.getByRole('button', { name: 'Gửi đơn đăng ký' }).click();
  await expect(page.getByRole('heading', { name: 'Đã nhận đơn đăng ký' })).toBeVisible();

  const sent = await request.post(`${API_URL}/public/workspace-applications`, {
    data: {
      organizationName: other, teamName: 'Tổ Toán', contactName: 'Đỗ Thu Hà', contactEmail: `ha.${run}@gmail.com`,
      contactPhone: '0912 345 678', contactRole: 'REVIEWER', purpose: 'Video Toán 8', website: '',
      members: [
        { fullName: 'Vũ Quang Huy', email: `huy.${run}@gmail.com`, role: 'WRITER' },
        { fullName: 'Phạm Gia Bảo', email: `bao.${run}@gmail.com`, role: 'PRODUCER' },
      ],
    },
  });
  expect(sent.status()).toBe(202);

  await page.getByRole('link', { name: 'Về trang đăng nhập' }).click();
  await signIn(page, ADMIN.username, ADMIN.password);
  await page.getByRole('button', { name: /^Đơn đăng ký/ }).click();

  await page.getByRole('button', { name: new RegExp(school) }).click();
  await expect(page.getByRole('heading', { name: `${school} · Tổ KHTN` })).toBeVisible();
  await expect(page.getByText(/3 người chưa có tài khoản nhận email mời/)).toBeVisible();
  await page.getByRole('button', { name: 'Duyệt đơn' }).click();
  await expect(page.getByText('Không gian làm việc đã mở. Nguyễn Thị Lan là Trưởng nhóm và quản lý thành viên từ đây.')).toBeVisible();

  await page.getByRole('button', { name: new RegExp(other) }).click();
  await expect(page.getByRole('heading', { name: `${other} · Tổ Toán` })).toBeVisible();
  await page.getByRole('button', { name: 'Từ chối', exact: true }).click();
  await page.getByLabel('Lý do từ chối').fill('Chưa xác minh được trường');
  await page.getByRole('button', { name: 'Từ chối đơn' }).click();
  await expect(page.getByRole('link', { name: 'Gửi email báo kết quả' })).toBeVisible();
  await expect(page.getByText('Chưa xác minh được trường')).toBeVisible();

  // Nobody comes back to the application: each first sign-in finds the seat, whoever comes first.
  const tokens: Record<string, string> = {};
  for (const name of ['binh', 'lan', 'chau']) tokens[name] = await googleSignIn(request, `${name}.${run}@gmail.com`);
  const [created] = await getJson(request, tokens.binh, '/workspaces/mine');
  expect(created).toMatchObject({ name: `${school} · Tổ KHTN`, myRole: 'REVIEWER', isLeader: false });
  const [leads] = await getJson(request, tokens.lan, '/workspaces/mine');
  expect(leads, 'the contact leads the workspace').toMatchObject({ id: created.id, myRole: 'WRITER', isLeader: true });
  const members = await getJson(request, tokens.lan, `/workspaces/${created.id}/members`);
  expect(members.map((m: { role: string }) => m.role).sort()).toEqual(['PRODUCER', 'REVIEWER', 'WRITER']);
  expect(await getJson(request, tokens.lan, `/workspaces/${created.id}/members/pending`)).toEqual([]);

  // The Leader brings in one more person without an administrator; an ordinary member may not.
  const extra = { login: `them.${run}@gmail.com`, role: 'PRODUCER' };
  const refused = await request.post(`${API_URL}/workspaces/${created.id}/members`, { headers: { Authorization: `Bearer ${tokens.binh}` }, data: extra });
  expect(refused.status()).toBe(403);
  const added = await request.post(`${API_URL}/workspaces/${created.id}/members`, { headers: { Authorization: `Bearer ${tokens.lan}` }, data: extra });
  expect(added.status()).toBe(201);
  expect((await added.json()).pending.email).toBe(extra.login);
  const newcomer = await googleSignIn(request, extra.login);
  expect((await getJson(request, newcomer, '/workspaces/mine'))[0]).toMatchObject({ id: created.id, myRole: 'PRODUCER' });

  // Approving the same application again is refused.
  const adminToken = await (await request.post(`${API_URL}/auth/login`, { data: ADMIN })).json();
  const apps = await getJson(request, adminToken.accessToken, '/admin/workspace-applications?status=WORKSPACE_CREATED');
  const app = apps.find((a: { organizationName: string }) => a.organizationName === school);
  const { version } = await getJson(request, adminToken.accessToken, `/admin/workspace-applications/${app.id}`);
  const again = await request.post(`${API_URL}/admin/workspace-applications/${app.id}/approve`, {
    headers: { Authorization: `Bearer ${adminToken.accessToken}` }, data: { version },
  });
  expect(again.status()).toBe(409);
});
