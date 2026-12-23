import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { libraryService, type LibraryItem } from '../../../services/libraryService';
import { MediaLibraryView } from './MediaLibraryView';

const clip = (title: string, subject = 'Physics'): LibraryItem => ({
  id: title, title, subject: subject as any, gradeLevel: 'General', totalDurationSeconds: 30,
  sceneCount: 1, ownerName: 'Writer', workspaceName: 'STEM', videoUrl: 'https://example.com/v.mp4',
  embedCode: '<iframe />', publishedAt: '',
});
const props = { script: { videoStatus: 'NOT_RENDERED' } as any, onOpenPublishModal: vi.fn() };
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('library loading states', () => {
  it('shows an error instead of a false empty state and allows retry', async () => {
    vi.spyOn(libraryService, 'getPublishedClips').mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce([clip('Recovered')]);
    render(<MediaLibraryView {...props} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Offline');
    expect(screen.queryByText('Chưa có video nào')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thử tải lại' }));
    await screen.findByText('Recovered');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps previously loaded clips when a refresh fails', async () => {
    vi.spyOn(libraryService, 'getPublishedClips').mockResolvedValueOnce([clip('Existing')]).mockRejectedValueOnce(new Error('Offline'));
    render(<MediaLibraryView {...props} />);
    await screen.findByText('Existing');
    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    await screen.findByRole('alert');
    expect(screen.getByText('Existing')).toBeTruthy();
    expect(screen.getByText('Đang hiển thị dữ liệu đã tải trước đó.')).toBeTruthy();
  });

  it('ignores an old subject response and does not refetch unused filter metadata', async () => {
    let finishOld!: (rows: LibraryItem[]) => void;
    const load = vi.spyOn(libraryService, 'getPublishedClips')
      .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
      .mockResolvedValueOnce([clip('Chemistry result', 'Chemistry')]);
    const filters = vi.spyOn(libraryService, 'getFilters');
    render(<MediaLibraryView {...props} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('Lọc theo môn học'), { target: { value: 'Chemistry' } });
    await screen.findByText('Chemistry result');
    await act(async () => finishOld([clip('Stale result')]));
    expect(screen.queryByText('Stale result')).toBeNull();
    expect(filters).not.toHaveBeenCalled();
  });

  it('gives one length per card: the one measured from the file, else the composition', async () => {
    const file = { name: 'Đo được.mp4', durationSec: 35, sizeBytes: 1024, width: 1920, height: 1080, fps: 30 };
    vi.spyOn(libraryService, 'getPublishedClips').mockResolvedValue([
      { ...clip('Đo được'), totalDurationSeconds: 36, file } as LibraryItem, clip('Chưa đo'),
    ]);
    render(<MediaLibraryView {...props} />);
    await screen.findByText('Đo được');
    expect(screen.getByText('0:35 · 1 cảnh')).toBeTruthy();
    expect(screen.getByText('0:30 · 1 cảnh')).toBeTruthy();
    expect(document.body.textContent).not.toContain('36');
  });

  it('shows one line on the card and opens the video with its STEM detail on click', async () => {
    const publishedWithObjectLocator: LibraryItem = {
      ...clip('Mạch nối tiếp và song song — KHTN Lớp 8', 'Physics'),
      learningCard: {
        schemaVersion: 'stem-learning-card.v1',
        publicationId: 'pub-1',
        snapshotId: 'snap-1',
        verificationStatus: 'UNVERIFIED',
        capturedMode: 'STRICT',
        gradeKey: 'GRADE_8',
        subjectKeys: ['Physics', 'Math'],
        distributionChannels: ['DEPARTMENT_LIBRARY'],
        objectives: [{ key: 'o1', learnerAction: 'Phân biệt mạch nối tiếp và song song' }],
        sources: [
          {
            id: 'src-1',
            kind: 'SOURCE',
            version: 1,
            title: 'CT GDPT 2018 — KHTN 8',
            locator: {
              page: '42',
              sha256: 'deadbeef1234567890',
              section: 'Chủ đề Điện',
              fileName: 'khtn8.pdf',
              sourceLogicalKey: 'stem-source-gdpt2018',
            },
          },
        ],
      },
    };
    vi.spyOn(libraryService, 'getPublishedClips').mockResolvedValueOnce([publishedWithObjectLocator]);
    render(<MediaLibraryView {...props} />);
    await screen.findByText('Mạch nối tiếp và song song — KHTN Lớp 8');

    // The card says what students learn; the tasks and the reviewer wait for the click.
    expect(screen.getByText(/Phân biệt mạch nối tiếp và song song/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Có người chịu trách nhiệm' })).toBeNull();

    // Clicking the compact STEM badge opens the detail modal
    fireEvent.click(screen.getByRole('button', { name: /^Xem video/ }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(/Lớp 8 · THCS · Khoa học Tự nhiên, Toán học/)).toBeTruthy();
    expect(screen.getByText(/CT GDPT 2018 — KHTN 8/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Có người chịu trách nhiệm' })).toBeTruthy();
    expect(screen.queryByText(/deadbeef1234567890/)).toBeNull();

    // Closing modal hides detail again
    fireEvent.click(screen.getByRole('button', { name: 'Đóng video' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows publish buttons only when canPublish is true and an active project id exists', async () => {
    vi.spyOn(libraryService, 'getPublishedClips').mockResolvedValue([]);
    const approvedScript = { id: 'p1', title: 'Định luật Ôm', videoStatus: 'APPROVED' } as any;

    const nonPublisher = render(<MediaLibraryView script={approvedScript} canPublish={false} onOpenPublishModal={vi.fn()} />);
    await screen.findByText('Chưa có video nào');
    expect(screen.queryByRole('button', { name: /Xuất bản video/ })).toBeNull();
    nonPublisher.unmount();

    render(<MediaLibraryView script={approvedScript} canPublish onOpenPublishModal={vi.fn()} />);
    await screen.findByText('Chưa có video nào');
    expect(screen.getByRole('button', { name: 'Xuất bản video đang mở' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xuất bản video đang mở (Định luật Ôm)' })).toBeTruthy();
  });
});
