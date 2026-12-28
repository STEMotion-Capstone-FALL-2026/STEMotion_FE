import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProducerStudio } from './ProducerStudio';
import { renderService } from '../../../services/renderService';
import { reviewService } from '../../../services/reviewService';
import type { STEMScript } from '../../../types/stem';

vi.mock('../../../hooks/useEditLease', () => ({
  useEditLease: () => ({ canEdit: true, heldBy: null, error: null, retry: vi.fn() }),
}));
vi.mock('../../RemotionPlayerWrapper', () => ({
  RemotionPlayerWrapper: ({ seekTimestampSec }: { seekTimestampSec?: number | null }) => (
    <div data-testid="player">{seekTimestampSec ?? 'none'}</div>
  ),
}));
vi.mock('./SceneListColumn', () => ({ SceneListColumn: () => null }));
vi.mock('./SceneInspector', () => ({ SceneInspector: () => null }));
vi.mock('./useTtsPreview', () => ({ useTtsPreview: () => ({ previewAudioBySceneId: {} }) }));
vi.mock('../../stem/StemReadOnlySummary', () => ({ StemReadOnlySummary: () => null }));
vi.mock('../../stem/useStemTarget', () => ({ useStemTarget: () => ({ target: null }) }));
vi.mock('../../stem/useStemOverlay', () => ({ useStemOverlay: () => null }));

const scene = { id: 's1', type: 'TITLE_HERO', title: 'Cảnh 1', narration: '', durationInFrames: 900 } as any;
const project = (videoStatus: string) =>
  ({ id: 'p1', title: 'Bình giữ nhiệt', subject: 'Physics', gradeLevel: 'Lớp 8', scriptStatus: 'APPROVED', videoStatus, scenes: [scene] }) as unknown as STEMScript;

const show = (videoStatus: string, extra: Record<string, unknown> = {}) => {
  const noop = vi.fn();
  const props = {
    selectedScene: scene, activeSceneId: 's1', setActiveSceneId: noop, updateSceneProperty: noop, handleDeleteScene: noop,
    handleMoveScene: noop, handleReorderScenes: noop, handleDuplicateScene: noop, handleChangeDuration: noop,
    handleUpdateSceneTitle: noop, onOpenTemplateCatalog: noop, isRendering: false, renderProgress: 0, renderStageText: '',
    renderPercentageText: '', startRender: vi.fn(), onVideoReady: vi.fn(), onOpenPublishModal: vi.fn(), ...extra,
  };
  render(<ProducerStudio {...(props as any)} script={project(videoStatus)} />);
  return props;
};

beforeEach(() => {
  vi.spyOn(reviewService, 'getQaReport').mockResolvedValue(null as any);
  vi.spyOn(reviewService, 'getReviewHistory').mockResolvedValue([]);
  vi.spyOn(reviewService, 'getComments').mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('an approved clip whose MP4 is rendered in the background', () => {
  it('offers to render again, not to publish, when that render failed', async () => {
    vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j', status: 'FAILED', errorMessage: 'Chromium died' }]);
    const props = show('APPROVED');
    const again = await screen.findByRole('button', { name: 'Kết xuất lại' });
    expect(screen.queryByRole('button', { name: 'Xuất bản' })).toBeNull();
    expect((await screen.findByRole('alert')).textContent).toContain('không cần duyệt lại');
    fireEvent.click(again);
    expect(props.startRender).toHaveBeenCalledOnce();
  });

  it('keeps publishing shut until the file exists', async () => {
    vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j', status: 'PROCESSING' }]);
    show('APPROVED');
    await waitFor(() => expect(renderService.getHistory).toHaveBeenCalled());
    expect(await screen.findByText(/Đang kết xuất/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Xuất bản' })).toBeNull();
  });

  it('publishes once it is rendered', async () => {
    vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j', status: 'COMPLETED', videoUrl: 'https://x/v.mp4' }]);
    const props = show('APPROVED');
    fireEvent.click(await screen.findByRole('button', { name: 'Xuất bản' }));
    expect(props.onOpenPublishModal).toHaveBeenCalledOnce();
    expect(props.onVideoReady).toHaveBeenCalledWith('https://x/v.mp4');
  });

  it('ignores a completed MP4 from an earlier rejected compositionRevision and offers to render again', async () => {
    vi.spyOn(renderService, 'getHistory').mockResolvedValue([
      { jobId: 'old-rev1', status: 'COMPLETED', compositionRevision: 1, videoUrl: 'https://x/rev1.mp4' },
    ]);
    const props = show('APPROVED', {
      production: { revision: 2, scriptVersionNo: 1, editable: false, saving: false },
    });
    const again = await screen.findByRole('button', { name: 'Kết xuất lại' });
    expect(screen.queryByRole('button', { name: 'Xuất bản' })).toBeNull();
    expect(props.onVideoReady).not.toHaveBeenCalled();
    fireEvent.click(again);
    expect(props.startRender).toHaveBeenCalledOnce();
  });
});

describe('a clip in production', () => {
  it('says why the last render failed, but not for a render somebody cancelled', async () => {
    const history = vi.spyOn(renderService, 'getHistory').mockResolvedValue([{ jobId: 'j', status: 'FAILED', errorMessage: 'Chromium died' }]);
    show('NOT_RENDERED');
    expect((await screen.findByRole('alert')).textContent).toContain('Lần kết xuất gần nhất thất bại');
    cleanup();
    history.mockClear();
    history.mockResolvedValue([{ jobId: 'j', status: 'FAILED', errorMessage: 'Cancelled by user' }]);
    show('NOT_RENDERED');
    await waitFor(() => expect(history).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lists the open notes pinned on the video, jumps to them and marks them fixed', async () => {
    vi.spyOn(renderService, 'getHistory').mockResolvedValue([]);
    const note = (id: string, extra: object) => ({ id, content: id, timestampSec: 65, status: 'OPEN', author: 'RV', role: 'Reviewer', avatar: '', createdAt: '', ...extra }) as any;
    vi.mocked(reviewService.getComments).mockResolvedValue([
      note('Chữ nhỏ', {}), note('Ghi chú kịch bản', { sceneId: 's1' }), note('Đã xong', { status: 'RESOLVED' }), note('Trả lời', { parentId: 'Chữ nhỏ' }),
    ]);
    const resolve = vi.spyOn(reviewService, 'resolveComment').mockResolvedValue(note('Chữ nhỏ', { status: 'RESOLVED' }));
    show('NOT_RENDERED');
    const list = await screen.findByRole('region', { name: 'Nhận xét của Reviewer trên video' });
    expect(list.querySelectorAll('li')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Xem đoạn 1:05' }));
    expect(screen.getByTestId('player').textContent).toBe('65');
    fireEvent.click(screen.getByRole('button', { name: 'Đã sửa' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Nhận xét của Reviewer trên video' })).toBeNull());
    expect(resolve).toHaveBeenCalledWith('p1', 'Chữ nhỏ');
  });
});

describe('sending a video with technical errors', () => {
  const finding = (check: string) => ({ check, severity: 'FAIL', sceneId: 's1', message: 'Phụ đề dài hơn cảnh' });
  const send = () => screen.getByRole('button', { name: 'Gửi duyệt' }) as HTMLButtonElement;
  beforeEach(() => { vi.spyOn(renderService, 'getHistory').mockResolvedValue([]); });

  it('is held back, since the reviewer could not approve it, and says where the errors are', async () => {
    vi.mocked(reviewService.getQaReport).mockResolvedValue({ passed: false, findings: [finding('CAPTIONS')] } as any);
    const onSubmitForReview = vi.fn();
    show('NOT_RENDERED', { onSubmitForReview });
    expect(await screen.findByTestId('technical-errors')).toBeTruthy();
    expect(send().disabled).toBe(true);
    fireEvent.click(send());
    expect(onSubmitForReview).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Xem lỗi' }));
    expect(await screen.findByRole('dialog', { name: 'Các lỗi kỹ thuật cần sửa' })).toBeTruthy();
  });

  it('goes through when only the optional MP4 is out of date', async () => {
    vi.mocked(reviewService.getQaReport).mockResolvedValue({ passed: false, findings: [finding('RENDER_FRESHNESS')] } as any);
    const onSubmitForReview = vi.fn();
    show('NOT_RENDERED', { onSubmitForReview });
    await waitFor(() => expect(reviewService.getQaReport).toHaveBeenCalled());
    await waitFor(() => expect(send().disabled).toBe(false));
    fireEvent.click(send());
    expect(onSubmitForReview).toHaveBeenCalledOnce();
  });
});
