import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compositionService, reviewService } from '../../../services';
import type { Composition } from '../../../services';
import { scriptService } from '../../../services/scriptService';
import { ReviewerStudio } from './ReviewerStudio';

vi.mock('../../RemotionPlayerWrapper', () => ({
  RemotionPlayerWrapper: ({ script }: any) => <div data-testid="review-player">{script.scenes[0].title}</div>,
}));
vi.mock('../../modals/ClipCompareModal', () => ({ ClipCompareModal: () => null }));

const scene = { id: 's1', title: 'Kịch bản gốc', type: 'TITLE_HERO', durationInFrames: 90, narration: 'Hello' };
function props(id = 'p'): ComponentProps<typeof ReviewerStudio> {
  return {
    script: { id, title: 'Project', scriptStatus: 'APPROVED', videoStatus: 'IN_QA', scenes: [scene], fps: 30 },
    selectedScene: scene, reviewerMode: 'video', comments: [],
    newCommentInput: '',
    setScript: vi.fn(), setReviewerMode: vi.fn(), setActiveSceneId: vi.fn(),
    setNewCommentInput: vi.fn(),
    handleAddComment: vi.fn().mockResolvedValue(true), onOpenPublishModal: vi.fn(), showToast: vi.fn(),
  } as unknown as ComponentProps<typeof ReviewerStudio>;
}
const composition = (id = 'p'): Composition => ({
  projectId: id, revision: 2, scriptVersionNo: 1, editable: false,
  scenes: [{ ...scene, title: `Bản dựng ${id}` }] as any,
});

beforeEach(() => {
  vi.spyOn(scriptService,'getStemTarget').mockResolvedValue({versionId:'TEST_ONLY_version',scriptRevision:0,workspaceId:'TEST_ONLY_workspace',versionNo:1});
  vi.spyOn(reviewService, 'getQaReport').mockResolvedValue({ passed: true, findings: [], failCount: 0, warnCount: 0 } as any);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('keeps separate scene drafts and preserves typing during a save', async () => {
  const input = props();
  input.reviewerMode = 'script';
  input.script.scriptStatus = 'IN_REVIEW';
  const second = { ...input.selectedScene, id: 's2', title: 'Cảnh 2' };
  input.script.scenes = [input.selectedScene, second];
  let finish!: (value: any) => void;
  const add = vi.spyOn(reviewService, 'addComment').mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const { rerender } = render(<ReviewerStudio {...input} />);
  const field = () => screen.getByPlaceholderText(/Nhập nội dung cần tác giả/) as HTMLTextAreaElement;
  fireEvent.change(field(), { target: { value: 'Cảnh một' } });
  rerender(<ReviewerStudio {...input} selectedScene={second} />);
  expect(field().value).toBe('');
  fireEvent.change(field(), { target: { value: 'Cảnh hai' } });
  rerender(<ReviewerStudio {...input} />);
  expect(field().value).toBe('Cảnh một');
  fireEvent.submit(field().closest('form')!);
  expect(add).toHaveBeenCalledWith('p', expect.objectContaining({ sceneId: 's1', content: 'Cảnh một' }), null);
  fireEvent.change(field(), { target: { value: 'Góp ý tiếp theo' } });
  await act(async () => finish({ id: 'c', sceneId: 's1', content: 'Cảnh một', status: 'OPEN', author: 'RV' }));
  expect(field().value).toBe('Góp ý tiếp theo');
  rerender(<ReviewerStudio {...input} selectedScene={second} />);
  expect(field().value).toBe('Cảnh hai');
});

it('only pins to a loaded MP4 and uses the newly opened clip clock', async () => {
  vi.spyOn(compositionService, 'get').mockImplementation(async id => composition(id));
  const first = props('first');
  const second = props('second');
  first.script.videoUrl = '/first.mp4';
  second.script.videoUrl = '/second.mp4';
  const player = render(<ReviewerStudio key="first" {...first} />);
  await waitFor(() => expect(player.container.querySelector('video')).toBeTruthy());
  const firstVideo = player.container.querySelector('video')!;
  firstVideo.currentTime = 17;
  fireEvent.timeUpdate(firstVideo);
  player.rerender(<ReviewerStudio key="second" {...second} newCommentInput="Xem lại" />);
  await waitFor(() => expect(player.container.querySelector('video')).toBeTruthy());
  const pin = screen.getByRole('button', { name: 'Ghim nhận xét' }) as HTMLButtonElement;
  expect(pin.disabled).toBe(true);
  fireEvent.submit(pin.closest('form')!);
  expect(second.handleAddComment).not.toHaveBeenCalled();
  fireEvent.loadedMetadata(player.container.querySelector('video')!);
  fireEvent.click(pin);
  expect(second.handleAddComment).toHaveBeenCalledWith(0, null);
});

describe('reviewing the producer composition', () => {
  it('retains the rejection reason when saving fails and guards repeated confirmation', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    let fail!: (error: Error) => void;
    const send = vi.spyOn(reviewService, 'sendBackVideo').mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
    render(<ReviewerStudio {...props()} />);
    await screen.findByTestId('review-player');
    fireEvent.click(screen.getByRole('button', { name: 'Yêu cầu Producer sửa' }));
    fireEvent.change(screen.getByPlaceholderText(/Phụ đề từ giây/), { target: { value: 'Giữ lý do khi mất mạng' } });
    const confirm = screen.getByRole('button', { name: 'Gửi yêu cầu sửa' });
    act(() => { fireEvent.click(confirm); fireEvent.click(confirm); });
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => fail(new Error('Offline')));
    expect(screen.getByDisplayValue('Giữ lý do khi mất mạng')).toBeTruthy();
    expect(confirm.hasAttribute('disabled')).toBe(false);
  });
  it('locks a comment action while saving and displays the server resolver', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    let finish!: (value: any) => void;
    const resolve = vi.spyOn(reviewService, 'resolveComment').mockImplementation(() => new Promise(done => { finish = done; }));
    const input = props();
    input.comments = [{ id: 'c', content: 'Fix scene', author: 'Reviewer', status: 'OPEN', timestampSec: 0 } as any];
    render(<ReviewerStudio {...input} />);
    await screen.findByTestId('review-player');
    const button = screen.getByRole('button', { name: /Đánh dấu đã sửa/ });
    act(() => { fireEvent.click(button); fireEvent.click(button); });
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute('disabled')).toBe(true);
    await act(async () => finish({ ...input.comments[0], status: 'RESOLVED', resolvedByName: 'Nguyen An', resolvedAt: '2026-10-23T10:00:00Z' }));
    expect(screen.getByText('Đã sửa bởi Nguyen An')).toBeTruthy();
  });

  it('blocks approval on a failed load, never shows the original script, and allows retry', async () => {
    vi.spyOn(compositionService, 'get').mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(composition());
    const approve = vi.spyOn(reviewService, 'approveVideo');
    render(<ReviewerStudio {...props()} />);
    const button = screen.getByRole('button', { name: 'Duyệt video' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await screen.findByRole('alert');
    expect(screen.queryByTestId('review-player')).toBeNull();
    fireEvent.click(button);
    expect(approve).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Tải lại bản dựng' }));
    await waitFor(() => expect(screen.getByTestId('review-player').textContent).toBe('Bản dựng p'));
    expect(button.disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores an old project response arriving after a new project is loaded', async () => {
    let finishOld!: (value: Composition) => void;
    vi.spyOn(compositionService, 'get')
      .mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }))
      .mockResolvedValueOnce(composition('new'));
    const { rerender } = render(<ReviewerStudio {...props('old')} />);
    rerender(<ReviewerStudio {...props('new')} />);
    await waitFor(() => expect(screen.getByTestId('review-player').textContent).toBe('Bản dựng new'));
    await act(async () => { finishOld(composition('old')); });
    expect(screen.getByTestId('review-player').textContent).toBe('Bản dựng new');
  });

  it('sends only one approval while the decision is pending, then unlocks after failure', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    let fail!: (error: Error) => void;
    const approve = vi.spyOn(reviewService, 'approveVideo').mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
    const input = props();
    render(<ReviewerStudio {...input} />);
    await screen.findByTestId('review-player');
    const button = screen.getByRole('button', { name: 'Duyệt video' }) as HTMLButtonElement;
    act(() => { fireEvent.click(button); fireEvent.click(button); });
    expect(approve).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Đang lưu quyết định');
    await act(async () => { fail(new Error('Offline')); });
    expect(button.disabled).toBe(false);
    expect(input.showToast).toHaveBeenCalledWith('Offline', 'error');
  });
});
it('seeks the open MP4 even when the same comment is clicked twice', async () => {
  vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const input = props();
  input.script.videoUrl = '/sample.mp4';
  input.comments = [{ id: 'c', content: 'Xem lại', timestampSec: 2, status: 'OPEN' } as any];
  const { container } = render(<ReviewerStudio {...input} />);
  await waitFor(() => expect(container.querySelector('video')).toBeTruthy());
  const video = container.querySelector('video')!;
  const jump = screen.getByRole('button', { name: /Nhảy tới/ });
  fireEvent.click(jump);
  expect(video.currentTime).toBe(2);
  video.currentTime = 0;
  fireEvent.click(jump);
  expect(video.currentTime).toBe(2);
});

describe('an approved clip that cannot be published', () => {
  const approvedProps = (status = 'APPROVED') => {
    const input = props();
    input.script.videoStatus = status as any;
    input.script.videoUrl = '/clip.mp4';
    return input;
  };

  it('can be sent back to production with a reason while it is approved and unpublished', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    const send = vi.spyOn(reviewService, 'sendBackVideo').mockResolvedValue({} as any);
    render(<ReviewerStudio {...approvedProps()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Yêu cầu Producer sửa' }));
    const confirm = screen.getByRole('button', { name: 'Gửi yêu cầu sửa' });
    fireEvent.change(screen.getByPlaceholderText(/Phụ đề từ giây/), { target: { value: 'Video dài 184 giây, cần rút ngắn' } });
    await act(async () => { fireEvent.click(confirm); });
    expect(send).toHaveBeenCalledWith('p', 'Video dài 184 giây, cần rút ngắn');
  });

  it('offers no send-back once the clip is published or withdrawn', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    for (const status of ['PUBLISHED', 'WITHDRAWN']) {
      const view = render(<ReviewerStudio {...approvedProps(status)} />);
      await waitFor(() => expect(reviewService.getQaReport).toHaveBeenCalled());
      expect(screen.queryByRole('button', { name: 'Yêu cầu Producer sửa' })).toBeNull();
      view.unmount();
    }
  });

  it('waits for the MP4 render before the send-back', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    render(<ReviewerStudio {...approvedProps()} isRendering />);
    const button = await screen.findByRole('button', { name: 'Yêu cầu Producer sửa' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.title).toBe('Đợi kết xuất MP4 xong rồi mới trả lại được');
  });

  it('lists the QA failures when the server refuses the approval, without internal codes', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    const { ApiError } = await import('../../../services/apiClient');
    vi.spyOn(reviewService, 'approveVideo').mockRejectedValue(new ApiError(
      'Kiểm tra tự động chưa đạt (1 lỗi).', 'QA_FAILED', 400,
      { failCount: 1, findings: [{ check: 'DURATION_BOUNDS', sceneId: null, message: 'Video chỉ dài 12s, ngắn hơn mức tối thiểu 20s.', suggestion: 'Kéo dài các phân cảnh.' }] }));
    const input = props();
    render(<ReviewerStudio {...input} />);
    await screen.findByTestId('review-player');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Duyệt video' })); });
    const alert = (await screen.findByText('Video chưa qua kiểm tra tự động.')).closest<HTMLElement>('[role="alert"]')!;
    expect(alert.textContent).toContain('Video chỉ dài 12s, ngắn hơn mức tối thiểu 20s.');
    expect(alert.textContent).toContain('Cách sửa: Kéo dài các phân cảnh.');
    expect(alert.textContent).not.toContain('DURATION_BOUNDS');
    expect(input.showToast).toHaveBeenCalledWith(expect.stringContaining('chưa qua kiểm tra tự động'), 'warn');
    expect(screen.getAllByRole('button', { name: 'Yêu cầu Producer sửa' }).length).toBe(1);
  });
});

describe('script version diff action in script review mode', () => {
  it('shows Lịch sử phiên bản in script review mode for both pending and approved scripts and invokes callback', async () => {
    const onOpenVersionDiffModal = vi.fn();
    const pendingInput = props();
    pendingInput.reviewerMode = 'script';
    pendingInput.script.scriptStatus = 'IN_REVIEW';
    pendingInput.onOpenVersionDiffModal = onOpenVersionDiffModal;

    const { rerender } = render(<ReviewerStudio {...pendingInput} />);
    await waitFor(() => expect(scriptService.getStemTarget).toHaveBeenCalled());
    const pendingBtn = screen.getByRole('button', { name: 'Lịch sử phiên bản' });
    fireEvent.click(pendingBtn);
    expect(onOpenVersionDiffModal).toHaveBeenCalledTimes(1);

    const approvedInput = props();
    approvedInput.reviewerMode = 'script';
    approvedInput.script.scriptStatus = 'APPROVED';
    approvedInput.onOpenVersionDiffModal = onOpenVersionDiffModal;

    rerender(<ReviewerStudio {...approvedInput} />);
    const approvedBtn = screen.getByRole('button', { name: 'Lịch sử phiên bản' });
    fireEvent.click(approvedBtn);
    expect(onOpenVersionDiffModal).toHaveBeenCalledTimes(2);
  });

  it('shows video clip compare instead of script diff when in video review mode', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    const input = props();
    input.reviewerMode = 'video';
    input.onOpenVersionDiffModal = vi.fn();

    render(<ReviewerStudio {...input} />);
    await screen.findByTestId('review-player');
    expect(screen.queryByRole('button', { name: 'Lịch sử phiên bản' })).toBeNull();
    expect(screen.getByRole('button', { name: 'So sánh hai bản video' })).toBeTruthy();
  });
});

describe('decision buttons follow the state the server accepts', () => {
  it('offers script decisions only while the script is in review', async () => {
    for (const status of ['DRAFT', 'CHANGE_REQUESTED']) {
      const input = props();
      input.reviewerMode = 'script';
      input.script.scriptStatus = status as any;
      input.script.videoStatus = 'NOT_RENDERED' as any;
      const view = render(<ReviewerStudio {...input} />);
      await waitFor(() => expect(scriptService.getStemTarget).toHaveBeenCalled());
      expect(screen.queryByRole('button', { name: 'Duyệt kịch bản' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Yêu cầu Writer sửa' })).toBeNull();
      expect(screen.getByTestId('script-not-in-review').textContent).toContain(
        status === 'DRAFT' ? 'chưa gửi kịch bản' : 'chờ Writer gửi lại');
      view.unmount();
    }
    const inReview = props();
    inReview.reviewerMode = 'script';
    inReview.script.scriptStatus = 'IN_REVIEW' as any;
    const inReviewView = render(<ReviewerStudio {...inReview} />);
    expect(await screen.findByRole('button', { name: 'Duyệt kịch bản' })).toBeTruthy();
    inReviewView.unmount();

    // Once script is APPROVED, the approve button, scene comment form, and comment mutation actions hide
    const approvedScript = props();
    approvedScript.reviewerMode = 'script';
    approvedScript.script.scriptStatus = 'APPROVED' as any;
    approvedScript.comments = [
      { id: 'cm1', sceneId: 's1', content: 'Old note', status: 'OPEN', author: 'Reviewer' } as any,
    ];
    render(<ReviewerStudio {...approvedScript} />);
    await waitFor(() => expect(scriptService.getStemTarget).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Duyệt kịch bản' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gửi nhận xét' })).toBeNull();
    expect(await screen.findByText('Old note')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Đánh dấu đã sửa/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Trả lời/ })).toBeNull();
  });

  it('offers no video decision on a withdrawn clip', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    const input = props();
    input.script.videoStatus = 'WITHDRAWN' as any;
    input.script.videoUrl = '/clip.mp4';
    render(<ReviewerStudio {...input} />);
    await waitFor(() => expect(reviewService.getQaReport).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Duyệt video' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Yêu cầu Producer sửa' })).toBeNull();
    expect(screen.getByTestId('video-no-decision').textContent).toContain('Video đã gỡ xuất bản');
  });

  it('ignores RENDER_FRESHNESS in script review and web-first video review without MP4', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    vi.spyOn(reviewService, 'getQaReport').mockResolvedValue({
      projectId: 'p',
      passed: false,
      failCount: 1,
      warnCount: 0,
      findings: [
        {
          check: 'RENDER_FRESHNESS',
          severity: 'FAIL',
          sceneId: null,
          message: 'Dự án chưa có video đã kết xuất.',
        },
      ],
    } as any);

    const scriptReview = props();
    scriptReview.reviewerMode = 'script';
    scriptReview.script.scriptStatus = 'IN_REVIEW' as any;
    scriptReview.script.videoUrl = undefined;
    const scriptView = render(<ReviewerStudio {...scriptReview} />);
    expect(await screen.findByText('Không có lỗi')).toBeTruthy();
    expect(screen.queryByText('Dự án chưa có video đã kết xuất.')).toBeNull();
    scriptView.unmount();

    const videoReview = props();
    videoReview.reviewerMode = 'video';
    videoReview.script.videoStatus = 'IN_QA' as any;
    videoReview.script.videoUrl = undefined;
    const videoView = render(<ReviewerStudio {...videoReview} />);
    expect(await screen.findByText('Không có lỗi')).toBeTruthy();
    expect(screen.queryByText('Dự án chưa có video đã kết xuất.')).toBeNull();
    videoView.unmount();
  });

  it('switches to live Web Player instead of playing stale MP4 after video send-back and revision edit', async () => {
    vi.spyOn(compositionService, 'get').mockResolvedValue(composition());
    vi.spyOn(reviewService, 'getQaReport').mockResolvedValue({
      projectId: 'p',
      passed: false,
      failCount: 1,
      warnCount: 0,
      findings: [
        {
          check: 'RENDER_FRESHNESS',
          severity: 'FAIL',
          sceneId: null,
          message: 'Video MP4 hiện tại là của bản dựng cũ trước khi chỉnh sửa.',
        },
      ],
    } as any);

    const resubmitted = props();
    resubmitted.reviewerMode = 'video';
    resubmitted.script.videoStatus = 'IN_QA' as any;
    resubmitted.script.videoUrl = '/old-revision-1.mp4';

    const { container } = render(<ReviewerStudio {...resubmitted} />);
    expect(await screen.findByTestId('review-player')).toBeTruthy();
    expect(await screen.findByText(/Tệp MP4 trước đó thuộc phiên bản cũ/)).toBeTruthy();
    expect(container.querySelector('video')).toBeNull();
    expect(await screen.findByText('Không có lỗi')).toBeTruthy();
    const approveBtn = screen.getByRole('button', { name: 'Duyệt video' }) as HTMLButtonElement;
    expect(approveBtn.disabled).toBe(false);
  });
});

