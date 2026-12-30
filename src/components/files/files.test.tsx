import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AttachmentPicker, CommentAttachment } from './CommentAttachment';
import { ClipFileInfo, useClipFile } from './ClipFileInfo';
import { apiClient } from '../../services/apiClient';
import { reviewService } from '../../services/reviewService';
import { clipDownloadUrl, clipFacts, MAX_UPLOAD_BYTES } from '../../utils/fileInfo';
import type { FeedbackComment } from '../../types/stem';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const clip = { name: 'Lực ma sát.mp4', sizeBytes: 19_293_798, durationSec: 134, width: 1920, height: 1080, fps: 30 };
const note: FeedbackComment = { id: 'c1', author: 'Reviewer', avatar: 'RV', role: 'Reviewer', timestampSec: 3, content: 'Xem phiếu',
  status: 'OPEN', createdAt: '', attachment: { name: 'Phiếu góp ý.pdf', type: 'application/pdf', size: 245_760 } };

describe('clip file', () => {
  it('shows name, length, picture and size, and says when the size is unknown unless hideUnknownSize is requested', () => {
    render(<ClipFileInfo file={clip} />);
    expect(screen.getByText('Lực ma sát.mp4')).toBeTruthy();
    expect(screen.getByText('2:14 · 1920×1080 · 30 fps · 18,4 MB')).toBeTruthy();
    expect(clipFacts({ ...clip, sizeBytes: null })).toBe('2:14 · 1920×1080 · 30 fps · chưa đọc được dung lượng');
    expect(clipFacts({ ...clip, sizeBytes: null }, { hideUnknownSize: true })).toBe('2:14 · 1920×1080 · 30 fps');
  });

  it('reads the file again when the project gets another video', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async () => ({ fileName: `Bài ${get.mock.calls.length}.mp4`, durationSec: 5,
      fileSizeBytes: 2048, width: 1280, height: 720, fps: 30 }) as any);
    const Probe = ({ url }: { url?: string }) => { const file = useClipFile('p', url); return file ? <ClipFileInfo file={file} /> : null; };
    const view = render(<Probe />);
    expect(get).not.toHaveBeenCalled();
    view.rerender(<Probe url="https://worker.example/videos/a.mp4" />);
    expect(await screen.findByText('Bài 1.mp4')).toBeTruthy();
    view.rerender(<Probe url="https://worker.example/videos/b.mp4" />);
    expect(await screen.findByText('Bài 2.mp4')).toBeTruthy();
  });

  it('downloads under the name on screen, and never touches a signed address', () => {
    const url = new URL(clipDownloadUrl('https://worker.example/videos/job-1.mp4', clip.name));
    expect(url.pathname).toBe('/videos/job-1.mp4');
    expect(url.searchParams.get('download')).toBe('1');
    expect(url.searchParams.get('filename')).toBe('Lực ma sát.mp4');
    for (const other of ['https://s3.example/clip.mp4?X-Amz-Signature=1', 'https://s3.example/clip.mp4', 'không phải link']) {
      expect(clipDownloadUrl(other, clip.name)).toBe(other);
    }
    expect(clipDownloadUrl('https://worker.example/videos/job-1.mp4', null)).toBe('https://worker.example/videos/job-1.mp4');
  });
});

describe('comment attachment', () => {
  it('says what is allowed before choosing and refuses the wrong files on the spot', () => {
    const change = vi.fn();
    render(<AttachmentPicker file={null} onChange={change} />);
    expect(screen.getByText('.docx, .pdf, .png, .jpg; tối đa 10 MB')).toBeTruthy();
    const input = screen.getByTestId('attachment-input');
    const choose = (file: File) => fireEvent.change(input, { target: { files: [file] } });
    choose(new File(['MZ'], 'chay.exe'));
    expect(screen.getByRole('alert').textContent).toContain('không đúng loại');
    const big = new File(['x'], 'lon.pdf');
    Object.defineProperty(big, 'size', { value: MAX_UPLOAD_BYTES + 1 });
    choose(big);
    expect(screen.getByRole('alert').textContent).toContain('vượt quá 10 MB');
    expect(change).not.toHaveBeenCalled();
    const good = new File(['%PDF-'], 'Góp ý.PDF');
    choose(good);
    expect(change).toHaveBeenCalledWith(good);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sends the comment and its file in one request, and plain JSON without a file', async () => {
    const fetched = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ data: { ...note, systemRole: 'USER' } }), { status: 201 }));
    vi.stubGlobal('fetch', fetched);
    const file = new File(['%PDF-'], 'Phiếu góp ý.pdf');
    const saved = await reviewService.replyComment('c0', 'Đã sửa', file);
    expect(saved.attachment).toEqual(note.attachment);
    const [, init] = fetched.mock.calls[0];
    const form = init.body as FormData;
    expect((form.get('file') as File).name).toBe('Phiếu góp ý.pdf');
    expect((form.get('comment') as Blob).type).toBe('application/json');
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();

    await reviewService.replyComment('c0', 'Đã sửa');
    expect(fetched.mock.calls[1][1].body).toBe('{"content":"Đã sửa"}');
    expect((fetched.mock.calls[1][1].headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('shows name, kind and size, downloads through the API and reports a machine that is off', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const read = vi.spyOn(apiClient, 'getFile').mockResolvedValueOnce(new Blob(['%PDF-']));
    render(<CommentAttachment comment={note} />);
    expect(screen.getByText('PDF · 240 KB')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tải tệp Phiếu góp ý.pdf' }));
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(read).toHaveBeenCalledWith('/qa-comments/c1/attachment');

    read.mockRejectedValueOnce(new Error('Chưa mở được tệp vì máy lưu tệp đang tắt hoặc mất mạng. Bạn thử lại sau.'));
    fireEvent.click(screen.getByRole('button', { name: 'Tải tệp Phiếu góp ý.pdf' }));
    expect((await screen.findByRole('alert')).textContent).toContain('máy lưu tệp đang tắt');
  });
});
