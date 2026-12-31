import { expect, type Locator, type Page } from '@playwright/test';

export async function signIn(page: Page, username: string, password: string) {
  // Password workflow tests never load Google's external SDK. The dedicated auth spec
  // installs a test-side GIS implementation to exercise the real component callback.
  await page.route('https://accounts.google.com/gsi/client', route => route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Tài khoản').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

/** Chooses an entry of the shared dropdown (ui/Select): open the list, click the entry. */
export async function pick(trigger: Locator, choice: { value: string } | { label: string | RegExp }) {
  await trigger.click();
  const list = trigger.page().locator('[data-popover="open"]');
  const entry = 'value' in choice
    ? list.locator(`[role="option"][data-value="${choice.value}"]`)
    : list.getByRole('option', { name: choice.label });
  await entry.click();
  await expect(list).toHaveCount(0);
}

/** Opens a shared menu (ui/Menu) by its button's name and clicks one entry. */
export async function pickMenu(page: Page, menu: string | RegExp, entry: string | RegExp) {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('menuitem', { name: entry }).click();
}

/** Presses the named button of the confirmation box (ui/confirm), which opens above everything else. */
export async function confirmWith(page: Page, name: string) {
  const box = page.getByRole('dialog').last();
  await box.getByRole('button', { name, exact: true }).click();
}

/** First login of an Admin-provisioned account (FR-04): the dialog blocks everything else. */
export async function changeFirstPassword(page: Page, current: string, next: string) {
  const dialog = page.getByRole('dialog', { name: 'Đổi mật khẩu' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Mật khẩu hiện tại (được cấp)').fill(current);
  await dialog.getByLabel('Mật khẩu mới (tối thiểu 8 ký tự)').fill(next);
  await dialog.getByLabel('Xác nhận mật khẩu mới').fill(next);
  await dialog.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** Signs in an account whose password was already changed (setupWorkspace). */
export async function signInReady(page: Page, username: string, password: string) {
  await signIn(page, username, password);
  await expect(page.getByRole('button', { name: /Thành viên/ }).first()).toBeVisible();
}

/** Opens a project from the dashboard by its title. */
export async function openProject(page: Page, title: string) {
  await page.getByRole('article', { name: title, exact: true }).click();
}

/** The Reviewer's video tab, on the browser preview: the E2E clip file is not a playable MP4. */
export async function openVideoReview(page: Page) {
  await page.getByRole('tab', { name: /^Video/ }).click();
  await page.getByRole('tab', { name: 'Xem trước bản dựng' }).click();
}

/** The Producer's next step after approval; a new workspace confirms publishing an unverified STEM brief. */
export async function openPublish(page: Page) {
  await page.getByRole('button', { name: 'Xuất bản', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Xuất bản video' })).toBeVisible();
}
