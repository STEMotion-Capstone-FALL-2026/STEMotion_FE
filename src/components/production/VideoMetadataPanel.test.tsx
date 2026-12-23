import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../services/apiClient';
import type { VideoMetadata } from '../../services/videoMetadataService';
import { VideoMetadataPanel } from './VideoMetadataPanel';
import { formatBytes, formatDuration } from '../../utils/fileInfo';

const published: VideoMetadata = {
  projectId: 'p',
  title: 'Định luật Ohm',
  subject: 'Physics',
  gradeLevel: '9',
  videoStatus: 'PUBLISHED',
  durationSec: 134,
  width: 1920,
  height: 1080,
  fps: 30,
  fileSizeBytes: 19_293_798,
  renderedAt: '2026-12-11T22:00:00',
  renderSeconds: 240,
  renderAttempt: 2,
  renderedByName: 'Producer A',
  scriptVersionNo: 3,
  compositionRevision: 2,
  youtubeStatus: 'UPLOADED',
  youtubeUrl: 'https://www.youtube.com/watch?v=abc',
  youtubePublishedAt: '2026-12-11T22:01:00',
  libraryPublishedAt: null,
};

afterEach(() => vi.restoreAllMocks());

describe('VideoMetadataPanel', () => {
  it('shows the technical, lesson and publication facts of the clip', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(published);

    render(<VideoMetadataPanel projectId="p" />);

    expect(await screen.findByText('2:14')).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/scripts/p/video-metadata');
    expect(screen.getByText('1920×1080 · 30 fps')).toBeTruthy();
    expect(screen.getByText('18,4 MB')).toBeTruthy();
    expect(screen.getByText('Khoa học Tự nhiên · Lớp 9')).toBeTruthy();
    expect(screen.getByText(/Lượt 2 · 4 phút · Producer A/)).toBeTruthy();
    expect(screen.getByText('Kịch bản v3 · composition r2')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Mở trên YouTube' });
    expect(link.getAttribute('href')).toBe('https://www.youtube.com/watch?v=abc');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('says the clip is not rendered yet instead of showing empty figures', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      ...published, videoStatus: 'NOT_RENDERED', durationSec: null, width: null, height: null, fps: null,
      fileSizeBytes: null, renderedAt: null, renderSeconds: null, renderAttempt: null, renderedByName: null,
      scriptVersionNo: null, compositionRevision: null, youtubeStatus: null, youtubeUrl: null, youtubePublishedAt: null,
    });

    render(<VideoMetadataPanel projectId="p" />);

    expect(await screen.findByText('Chưa có video đã kết xuất.')).toBeTruthy();
    expect(screen.getByText('Khoa học Tự nhiên · Lớp 9')).toBeTruthy();
    expect(screen.queryByText(/fps/)).toBeNull();
  });

  it('maps Primary and Upper Secondary subjects accurately per CT GDPT 2018', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ ...published, subject: 'Physics', gradeLevel: 'GRADE_4' });
    const view = render(<VideoMetadataPanel projectId="p4" />);
    expect(await screen.findByText('Khoa học · Lớp 4')).toBeTruthy();
    view.unmount();

    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ ...published, subject: 'Physics', gradeLevel: 'Lớp 11' });
    render(<VideoMetadataPanel projectId="p11" />);
    expect(await screen.findByText('Vật lí · Lớp 11')).toBeTruthy();
  });

  it('marks an unknown file size instead of hiding the row', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ ...published, fileSizeBytes: null });
    render(<VideoMetadataPanel projectId="p" />);
    expect(await screen.findByText('Chưa đọc được (máy render đang tắt?)')).toBeTruthy();
  });

  it('reports a failed read without breaking the page', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('network'));
    render(<VideoMetadataPanel projectId="p" />);
    expect(await screen.findByText('Chưa tải được thông tin video.')).toBeTruthy();
  });

  it('does not link a YouTube URL that is not https', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ ...published, youtubeUrl: 'javascript:alert(1)' });
    render(<VideoMetadataPanel projectId="p" />);
    await screen.findByText('2:14');
    expect(screen.queryByRole('link', { name: 'Mở trên YouTube' })).toBeNull();
  });
});

describe('formatting', () => {
  it('formats durations and sizes the Vietnamese way', () => {
    expect(formatDuration(134)).toBe('2:14');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatBytes(19_293_798)).toBe('18,4 MB');
    expect(formatBytes(512_000)).toBe('500 KB');
  });
});
