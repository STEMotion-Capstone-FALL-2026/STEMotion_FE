import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN, CHANGED_PASSWORD, clipInReview, createProject, getProject, runId, setupWorkspace, syncedFormulaScenes,
} from './support/api';
import { openPublish, openVideoReview, openProject, signIn, signInReady } from './support/ui';

/**
 * WF-13 The shared interface template on the screens teachers have: a 1280x720 projector laptop and a
 * 1366x650 school laptop (1366x768 less the browser's own bars). Every dialog keeps its buttons on the
 * screen, the player its play button, the writer enough room to read, and no text is under 13 px.
 */
const SIZES = [{ width: 1280, height: 720 }, { width: 1366, height: 650 }];

/** Text smaller than 13 px, outside the video itself. */
const smallText = (page: Page) => page.evaluate(() => {
  const found = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.replace(/\u200b/g, '').trim();
    const parent = node.parentElement;
    if (!text || !parent || parent.closest('[data-video-canvas], .__remotion-player, svg, script, style')) continue;
    const box = parent.getBoundingClientRect();
    if (box.width && box.height && parseFloat(getComputedStyle(parent).fontSize) < 13) found.add(`${getComputedStyle(parent).fontSize} ${text.slice(0, 40)}`);
  }
  return [...found];
});

/** The page never scrolls sideways. */
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function expectTidy(page: Page) {
  expect(await smallText(page)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
}

/** A dialog fits the screen and its last button (the main action) can be pressed without scrolling. */
async function expectDialogFits(page: Page, name: string, action: string | RegExp) {
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: action }).last()).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('button', { name: /^Đóng/ }).first()).toBeInViewport({ ratio: 1 });
  await expectTidy(page);
}

for (const size of SIZES) {
  test.describe.serial(`WF-13 layout at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });
    // Both sizes are set up in the same millisecond, so the size keeps their account names apart.
    const run = `${runId()}${size.width}`;
    let ws: Awaited<ReturnType<typeof setupWorkspace>>;

    test.beforeAll(async ({ request }) => {
      ws = await setupWorkspace(request, run);
    });

    test('Writer: board, workspace switcher, new script, split view', async ({ page, request }) => {
      const title = `Bố cục ${run}`;
      await createProject(request, ws.tokens.WRITER, ws.workspaceId, title, syncedFormulaScenes());
      await signInReady(page, ws.writer.username, CHANGED_PASSWORD);
      await expectTidy(page);

      // The arrow points down while the list is closed and up while it is open.
      const switcher = page.getByRole('button', { name: /^Không gian làm việc:/ });
      const arrow = switcher.locator('svg').last();
      const closed = await arrow.evaluate((el) => getComputedStyle(el).rotate + getComputedStyle(el).transform);
      await switcher.click();
      await expect(switcher).toHaveAttribute('aria-expanded', 'true');
      await expect.poll(() => arrow.evaluate((el) => getComputedStyle(el).rotate + getComputedStyle(el).transform)).not.toBe(closed);
      await page.getByRole('menuitem', { name: 'Tạo kịch bản mới' }).click();
      await expectDialogFits(page, 'Tạo dự án', 'Tạo và soạn kịch bản');
      await page.keyboard.press('Escape');

      await openProject(page, title);
      await page.getByRole('tab', { name: 'Song song' }).click();
      const narration = page.getByPlaceholder('Nhập lời giảng cho cảnh này');
      await expect(narration).toBeVisible();
      expect((await narration.boundingBox())!.width).toBeGreaterThanOrEqual(400);
      await expectTidy(page);
    });

    test('Reviewer and Producer: the player shows its controls; the dialogs show their buttons', async ({ page, request }) => {
      const title = `Trình phát ${run}`;
      const id = await clipInReview(request, ws, title);
      await signInReady(page, ws.reviewer.username, CHANGED_PASSWORD);
      await openProject(page, title);
      await openVideoReview(page);
      await expect(page.getByRole('button', { name: /^Phát/ }).first()).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'Ghim nhận xét' })).toBeInViewport({ ratio: 1 });
      await expectTidy(page);
      await page.getByRole('button', { name: 'Yêu cầu Producer sửa' }).click();
      await expectDialogFits(page, 'Lý do yêu cầu chỉnh sửa', 'Gửi yêu cầu sửa');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Duyệt video', exact: true }).click();
      await expect.poll(async () => (await getProject(request, ws.tokens.REVIEWER, id)).videoStatus, { timeout: 30_000 }).toBe('APPROVED');

      await page.context().clearCookies();
      await page.evaluate(() => localStorage.clear());
      await signInReady(page, ws.producer.username, CHANGED_PASSWORD);
      await openProject(page, title);
      await expect(page.getByRole('button', { name: /^Phát/ }).first()).toBeInViewport({ ratio: 1 });
      await expectTidy(page);
      await expect(page.getByRole('button', { name: 'Xuất bản', exact: true })).toBeVisible({ timeout: 30_000 });
      await openPublish(page);
      await expectDialogFits(page, 'Xuất bản video', 'Xuất bản vào thư viện');
    });

    test('Admin: every tab is readable; the workspace dialog keeps its button', async ({ page }) => {
      await signIn(page, ADMIN.username, ADMIN.password);
      for (const tab of ['Giám sát', 'Đơn đăng ký', 'Gmail được phép', 'Kho mẫu cảnh', 'Cấu hình AI', 'Danh mục STEM', 'Người dùng']) {
        await page.getByRole('button', { name: new RegExp(`^${tab}`) }).first().click();
        await expectTidy(page);
      }
      await page.getByRole('button', { name: 'Tạo không gian làm việc' }).click();
      await expectDialogFits(page, 'Tạo không gian làm việc', 'Tạo không gian làm việc');
    });
  });
}
