import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError, apiClient } from '../../services/apiClient';
import type { WorkbookImport } from '../../services/workbookService';
import { WorkbookImportModal } from './WorkbookImportModal';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const scene = (patch: object = {}) => ({ id: 's1', type: 'TITLE_HERO', title: 'Mở đầu', narration: 'Lời cũ', durationInFrames: 150, ...patch }) as any;
const result = (patch: Partial<WorkbookImport> = {}): WorkbookImport => ({
  applied: false, errors: [], warnings: [], sceneCount: 2, totalDurationSeconds: 65, sceneChanges: [], briefChanges: [],
  stemMissing: [], scriptRevision: 4, briefRevision: null, ...patch,
});
const changed = result({
  sceneChanges: [{ beforeNo: 1, before: scene(), afterNo: 1, after: scene({ narration: 'Lời mới' }), moved: false }],
  briefChanges: [{ label: 'Nhiệm vụ NV1', before: null, after: 'Kéo khối gỗ' }],
});
const xlsx = (name = 'kich-ban.xlsx', size = 20) => {
  const file = new File([new Uint8Array(size)], name);
  // jsdom has no File.arrayBuffer
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new ArrayBuffer(size) });
  return file;
};
function open(overrides: object = {}) {
  const props = { projectId: 'p', title: 'Lực ma sát: lớp 8', onClose: vi.fn(), onBeforeRead: vi.fn().mockResolvedValue(undefined), onApplied: vi.fn().mockResolvedValue(undefined), ...overrides };
  render(<WorkbookImportModal {...props} />);
  return props;
}
const choose = (file: File) => fireEvent.change(screen.getByTestId('workbook-input'), { target: { files: [file] } });
const applyButton = () => screen.getByRole('button', { name: 'Áp dụng vào dự án' }) as HTMLButtonElement;

it('says what it takes before a file is chosen and refuses the rest without asking the server', async () => {
  const post = vi.spyOn(apiClient, 'postForm');
  open();
  expect(screen.getByText('Chỉ nhận .xlsx, tối đa 2 MB')).toBeTruthy();
  expect(applyButton().disabled).toBe(true);
  choose(xlsx('bai.xls'));
  expect((await screen.findByRole('alert')).textContent).toContain('Chỉ nhận .xlsx');
  choose(xlsx('bai.xlsx', 3 * 1024 * 1024));
  expect((await screen.findByRole('alert')).textContent).toContain('3,0 MB, vượt quá 2 MB');
  expect(post).not.toHaveBeenCalled();
});

it('saves what is on screen before making the template', async () => {
  const order: string[] = [];
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
  vi.spyOn(apiClient, 'getFile').mockImplementation(async (path) => { order.push(path); return new Blob(['x']); });
  open({ onBeforeRead: async () => { order.push('saved'); } });
  fireEvent.click(screen.getByRole('button', { name: 'Tải file mẫu (.xlsx)' }));
  await waitFor(() => expect(names).toEqual(['Kịch bản - Lực ma sát lớp 8.xlsx']));
  expect(order).toEqual(['saved', '/scripts/p/workbook']);
});

it('lists every mistake with its row and keeps Apply closed', async () => {
  vi.spyOn(apiClient, 'postForm').mockResolvedValue(result({ errors: ['Phân cảnh, dòng 5: thiếu lời thoại', 'Hồ sơ STEM, dòng 21: không có cảnh số “9”'] }));
  open();
  choose(xlsx());
  const alert = await screen.findByRole('alert');
  expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Phân cảnh, dòng 5: thiếu lời thoại', 'Hồ sơ STEM, dòng 21: không có cảnh số “9”']);
  expect(alert.textContent).toContain('dự án vẫn giữ nguyên');
  expect(applyButton().disabled).toBe(true);
});

it('shows the changes, what the STEM brief still needs, then applies against the previewed revision', async () => {
  const post = vi.spyOn(apiClient, 'postForm').mockResolvedValueOnce({ ...changed, briefRevision: 2, stemMissing: [
    { ruleId: 'TECH-TASK', field: 'brief.studentTasks.a', severity: 'ERROR', message: 'x' }, { ruleId: 'TECH-TASK', field: 'brief.studentTasks.b', severity: 'ERROR', message: 'x' }] })
    .mockResolvedValueOnce({ ...changed, applied: true });
  const props = open();
  choose(xlsx());
  expect(await screen.findByText('Phân cảnh: sau khi áp dụng có 2 cảnh, dài 1:05')).toBeTruthy();
  expect(screen.getByText('Kéo khối gỗ')).toBeTruthy();
  expect(screen.getAllByText('Nhiệm vụ của học sinh chưa đủ.')).toHaveLength(1);
  fireEvent.click(applyButton());
  await waitFor(() => expect(props.onApplied).toHaveBeenCalledTimes(1));
  expect(post.mock.calls.map(([path]) => path)).toEqual(['/scripts/p/workbook/preview', '/scripts/p/workbook?scriptRevision=4&briefRevision=2']);
  // The very bytes that were previewed.
  expect(post.mock.calls[1][1].get('file')).toBe(post.mock.calls[0][1].get('file'));
});

it('previews again when somebody saved the draft in between', async () => {
  vi.spyOn(apiClient, 'postForm').mockResolvedValueOnce(changed)
    .mockRejectedValueOnce(new ApiError('stale', 'STALE_REVISION', 409))
    .mockResolvedValueOnce({ ...changed, sceneCount: 3, scriptRevision: 5 });
  const props = open();
  choose(xlsx());
  await screen.findByText(/có 2 cảnh/);
  fireEvent.click(applyButton());
  expect(await screen.findByText(/có 3 cảnh/)).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('vừa được sửa sau lần xem trước');
  expect(props.onApplied).not.toHaveBeenCalled();
  expect(applyButton().disabled).toBe(false);
});

it('has nothing to apply when the file says what the project says', async () => {
  vi.spyOn(apiClient, 'postForm').mockResolvedValue(result());
  open();
  choose(xlsx());
  expect(await screen.findByText(/giống hệt nội dung trên web/)).toBeTruthy();
  expect(applyButton().disabled).toBe(true);
});
