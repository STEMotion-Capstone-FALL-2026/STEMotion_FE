import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { projectService } from '../../services/projectService';
import { choose } from '../../test/select';
import { VersionDiffModal } from './VersionDiffModal';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const version = (versionNo: number, patch: object = {}) => ({
  id: `v${versionNo}`, versionNo, title: 'Bình giữ nhiệt', status: 'CHANGE_REQUESTED', isCurrent: false,
  createdAt: '2026-12-20T08:00:00', submittedAt: '2026-12-20T09:30:00', reviewNote: null, ...patch,
}) as any;
const scene = (patch: object = {}) => ({ id: 's', type: 'TITLE_HERO', title: 'Lớp chân không', narration: 'Nước nóng lâu', ...patch }) as any;
const history = (rows: any[], diff: object = {}) => {
  vi.spyOn(projectService, 'getVersions').mockResolvedValue(rows);
  return vi.spyOn(projectService, 'diffVersions').mockResolvedValue(
    { left: rows[1], right: rows[0], sceneNotes: [], changes: [], ...diff } as any);
};

it('puts the request first, then the changed scene before and after with the new words marked', async () => {
  const diff = history(
    [version(2, { status: 'IN_REVIEW', isCurrent: true }), version(1, { reviewNote: 'Bổ sung ví dụ' })],
    {
      sceneNotes: [{ sceneNo: 2, content: 'Thiếu ví dụ thực tế' }],
      changes: [{ beforeNo: 2, before: scene(), afterNo: 2, after: scene({ narration: 'Nước nóng rất lâu' }), moved: false }],
    });
  render(<VersionDiffModal isOpen projectId="p" onClose={vi.fn()} />);
  const request = await screen.findByRole('region', { name: 'Yêu cầu sửa của Reviewer' });
  expect(diff).toHaveBeenCalledWith('p', 'v1', 'v2');
  expect(within(request).getByText('Bổ sung ví dụ')).toBeTruthy();
  expect(within(request).getByText('Cảnh 2: Thiếu ví dụ thực tế')).toBeTruthy();
  const cards = screen.getAllByRole('listitem').filter((li) => !request.contains(li));
  expect(cards).toHaveLength(1);
  expect(cards[0].querySelector('ins')?.textContent?.trim()).toBe('rất');
  expect(cards[0].querySelector('del')).toBeNull();
  // Only the narration changed, so the title is not repeated as a change.
  expect(within(cards[0]).queryByText('Tiêu đề')).toBeNull();
  expect(screen.getByText(/20\/12\/2026.*Cần sửa/)).toBeTruthy();
  expect(screen.getByText(/20\/12\/2026.*Chờ duyệt/)).toBeTruthy();
});

it('says so when nothing changed, and shows no counters', async () => {
  history([version(2, { isCurrent: true, submittedAt: null }), version(1)]);
  render(<VersionDiffModal isOpen projectId="p" onClose={vi.fn()} />);
  await screen.findByText('Nội dung các cảnh không thay đổi so với phiên bản trước.');
  expect(screen.getByText('Đang sửa, chưa gửi duyệt')).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/giữ nguyên|[+~=-]\d/);
});

it('tells an added, a removed and a moved scene apart', async () => {
  history([version(2, { status: 'IN_REVIEW' }), version(1)], {
    changes: [
      { beforeNo: null, before: null, afterNo: 1, after: scene({ id: 'a', title: 'Mở đầu' }), moved: false },
      { beforeNo: 2, before: scene({ id: 'b', title: 'Thừa' }), afterNo: null, after: null, moved: false },
      { beforeNo: 4, before: scene({ id: 'c0' }), afterNo: 3, after: scene({ id: 'c' }), moved: true },
    ],
  });
  render(<VersionDiffModal isOpen projectId="p" onClose={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Cảnh 1: Mở đầu (cảnh mới)' });
  expect(screen.getByRole('heading', { name: 'Cảnh 2: Thừa (đã bỏ)' })).toBeTruthy();
  expect(screen.getByText('Chuyển từ vị trí 4 sang vị trí 3.')).toBeTruthy();
});

it('compares an older version with the one before it', async () => {
  const diff = history([version(3), version(2), version(1)]);
  render(<VersionDiffModal isOpen projectId="p" onClose={vi.fn()} />);
  choose(await screen.findByRole('combobox', { name: /Chọn phiên bản/ }), 'v2');
  await vi.waitFor(() => expect(diff).toHaveBeenLastCalledWith('p', 'v1', 'v2'));
});

it('explains a script that was never returned, and retries a failed request', async () => {
  vi.spyOn(projectService, 'getVersions').mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue([version(1, { status: 'APPROVED', isCurrent: true })]);
  const diff = vi.spyOn(projectService, 'diffVersions');
  render(<VersionDiffModal isOpen projectId="p" onClose={vi.fn()} />);
  await screen.findByText('Offline');
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  await screen.findByText(/chưa bị trả về lần nào/);
  expect(diff).not.toHaveBeenCalled();
});

it('ignores a late version history for the previous project', async () => {
  let finish!: (value: any) => void;
  vi.spyOn(projectService, 'getVersions').mockImplementationOnce(() => new Promise((done) => { finish = done; }))
    .mockResolvedValue([version(1)]);
  const diff = vi.spyOn(projectService, 'diffVersions');
  const { rerender } = render(<VersionDiffModal isOpen projectId="old" onClose={vi.fn()} />);
  rerender(<VersionDiffModal isOpen projectId="new" onClose={vi.fn()} />);
  await screen.findByText(/chưa bị trả về lần nào/);
  await act(async () => finish([version(9), version(8)]));
  expect(diff).not.toHaveBeenCalled();
});
