import { expect, test } from '@playwright/test';
import { ADMIN, API_URL, getJson, googleSignIn, runId } from './support/api';
import { signIn } from './support/ui';

// An organisation applies from the login page; the administrator approves one application
// (its Gmail addresses go on the whitelist) and refuses another with a reason. The listed people
// then sign in with Google (the E2E verifier) and the administrator creates the workspace from
// the application, with the contact as Leader.
test('an organisation applies, the administrator approves one application and refuses another', async ({ page, request }) => {
  const run = runId();
  const school = `THPT E2E ${run}`;
  const other = `THCS E2E ${run}`;

  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng ký cho tổ chức' }).click();
  await expect(page.getByRole('heading', { name: 'Đăng ký không gian làm việc cho tổ chức' })).toBeVisible();
  await page.getByLabel('Tên trường hoặc tổ chức').fill(school);
  await page.getByLabel('Tên tổ').fill('Tổ KHTN');
  await page.getByLabel('Họ tên người đại diện').fill('Nguyễn Thị Lan');
  await page.getByLabel('Gmail người đại diện').fill(`lan.${run}@gmail.com`);
  await page.getByLabel('Số điện thoại').fill('0901 234 567');
  await page.getByLabel('Vai của bạn').selectOption('WRITER');
  await page.getByLabel('Họ tên thành viên 1').fill('Trần Văn Bình');
  await page.getByLabel('Gmail thành viên 1').fill(`binh.${run}@gmail.com`);
  await page.getByLabel('Vai thành viên 1').selectOption('REVIEWER');
  await page.getByLabel('Họ tên thành viên 2').fill('Lê Minh Châu');
  await page.getByLabel('Gmail thành viên 2').fill(`chau.${run}@gmail.com`);
  await page.getByLabel('Vai thành viên 2').selectOption('PRODUCER');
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
  await page.getByRole('button', { name: /^Đơn đăng ký \(\d+\)$/ }).click();

  await page.getByRole('button', { name: new RegExp(school) }).click();
  await expect(page.getByRole('heading', { name: `${school} · Tổ KHTN` })).toBeVisible();
  await page.getByRole('button', { name: 'Duyệt đơn' }).click();
  await expect(page.getByText(/Còn 3 người chưa đăng nhập/)).toBeVisible();
  await expect(page.getByRole('table').getByText('Chưa đăng nhập')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Tạo không gian làm việc', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: new RegExp(other) }).click();
  await expect(page.getByRole('heading', { name: `${other} · Tổ Toán` })).toBeVisible();
  await page.getByRole('button', { name: 'Từ chối', exact: true }).click();
  await page.getByLabel('Lý do từ chối').fill('Chưa xác minh được trường');
  await page.getByRole('button', { name: 'Xác nhận từ chối' }).click();
  await expect(page.getByRole('link', { name: 'Gửi email báo kết quả' })).toBeVisible();
  await expect(page.getByText('Chưa xác minh được trường')).toBeVisible();

  // Everyone listed signs in with Google; then the workspace is created from the application.
  const tokens: Record<string, string> = {};
  for (const name of ['lan', 'binh', 'chau']) tokens[name] = await googleSignIn(request, `${name}.${run}@gmail.com`);
  await page.getByRole('button', { name: 'Làm mới danh sách' }).click();
  await page.getByRole('button', { name: new RegExp(school) }).click();
  await expect(page.getByRole('table').getByText('Đã đăng nhập')).toHaveCount(3);
  await expect(page.getByText(/chưa đăng nhập/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Tạo không gian làm việc', exact: true }).click();
  await expect(page.getByLabel('Tên Không gian làm việc *')).toHaveValue(`${school} · Tổ KHTN`);
  await page.getByRole('button', { name: 'Tạo không gian làm việc', exact: true }).click();
  await expect(page.getByText('Đã tạo không gian làm việc từ đơn này.')).toBeVisible();

  const mine = await getJson(request, tokens.binh, '/workspaces/mine');
  const created = mine.find((w: { name: string }) => w.name === `${school} · Tổ KHTN`);
  expect(created, 'the reviewer sits in the new workspace').toBeTruthy();
  const members = await getJson(request, tokens.lan, `/workspaces/${created.id}/members`);
  const lan = members.find((m: { email?: string; googleEmail?: string; fullName?: string }) =>
    JSON.stringify(m).includes(`lan.${run}@gmail.com`) || m.fullName === 'Nguyễn Thị Lan');
  expect(lan?.isLeader ?? lan?.leader, 'the contact leads the workspace').toBeTruthy();

  // A second creation from the same application is refused.
  const adminToken = await (await request.post(`${API_URL}/auth/login`, { data: ADMIN })).json();
  const apps = await getJson(request, adminToken.accessToken, '/admin/workspace-applications?status=WORKSPACE_CREATED');
  const app = apps.find((a: { organizationName: string }) => a.organizationName === school);
  const again = await request.post(`${API_URL}/admin/workspace-applications/${app.id}/workspace`, {
    headers: { Authorization: `Bearer ${adminToken.accessToken}` },
    data: { name: 'x', leaderUserId: created.id, leaderRole: 'WRITER', members: [] },
  });
  expect(again.status()).toBe(409);
});
