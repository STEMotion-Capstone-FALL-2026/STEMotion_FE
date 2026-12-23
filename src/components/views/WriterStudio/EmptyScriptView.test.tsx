import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { STEMScript } from '../../../types/stem';
import { EmptyScriptView } from './EmptyScriptView';

const reloadDraft = vi.hoisted(() => vi.fn());
vi.mock('../../../services/sceneSaveQueue', () => ({ sceneSaveQueue: { reloadDraft, flush: vi.fn() } }));
vi.mock('../../../services/projectService', () => ({ projectService: { getProjectById: vi.fn() } }));
vi.mock('../../modals/WorkbookImportModal', () => ({
  WorkbookImportModal: ({ projectId, onApplied }: { projectId: string; onApplied: () => void }) => (
    <div role="dialog"><button onClick={onApplied}>Áp dụng cho {projectId}</button></div>
  ),
}));

const script = { id: 'p1', title: 'Bình giữ nhiệt', scenes: [] } as unknown as STEMScript;
const view = (props = {}) => {
  const on = { onBack: vi.fn(), onAddScene: vi.fn(), onImported: vi.fn(), showToast: vi.fn() };
  render(<EmptyScriptView script={script} loading={false} canWrite {...on} {...props} />);
  return on;
};

describe('EmptyScriptView', () => {
  beforeEach(() => reloadDraft.mockReset());

  it('starts a new script from Excel without adding a scene first', async () => {
    const filled = { ...script, scenes: [{ id: 's1' }] } as unknown as STEMScript;
    reloadDraft.mockResolvedValue(filled);
    const on = view();
    fireEvent.click(screen.getByRole('button', { name: 'Nhập từ Excel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng cho p1' }));
    await waitFor(() => expect(on.onImported).toHaveBeenCalledWith(filled));
    expect(on.showToast).toHaveBeenCalledWith('Đã áp dụng nội dung từ Excel vào kịch bản.', 'success');
    expect(on.onAddScene).not.toHaveBeenCalled();
  });

  it('offers nothing to write to someone who only reads', () => {
    view({ canWrite: false });
    expect(screen.queryByRole('button', { name: 'Nhập từ Excel' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Thêm phân cảnh' })).toBeNull();
    expect(screen.getByText('Kịch bản này chưa có nội dung.')).toBeTruthy();
  });
});
