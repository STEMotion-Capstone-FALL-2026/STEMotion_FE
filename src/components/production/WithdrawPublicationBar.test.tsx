import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../../services/apiClient';
import { publicationService, type WithdrawResponse } from '../../services/publicationService';
import { WithdrawPublicationBar } from './WithdrawPublicationBar';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const withdrawn = (manual: boolean): WithdrawResponse => ({
  projectId: 'TEST_ONLY_project', videoStatus: 'WITHDRAWN', withdrawnAt: '2026-12-03T10:00:00', reason: 'Sai công thức',
  publications: [
    { platform: 'INTERNAL_LIBRARY', uploadStatus: null, externalUrl: null, manualActionRequired: false },
    { platform: 'YOUTUBE', uploadStatus: manual ? 'WITHDRAW_MANUAL_REQUIRED' : 'WITHDRAWN',
      externalUrl: manual ? 'https://www.youtube.com/watch?v=TEST_ONLY' : null, manualActionRequired: manual },
  ],
});

describe('WithdrawPublicationBar (BR-NEW-E)', () => {
  it('sends POST /scripts/{id}/withdraw with the trimmed reason', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue(withdrawn(false));
    await publicationService.withdraw('p 1', '  Sai số liệu  ');
    expect(post).toHaveBeenCalledWith('/scripts/p 1/withdraw', { reason: 'Sai số liệu' });
  });

  it('is not offered to someone who may not withdraw, nor on a clip that is not published', () => {
    const { container, rerender } = render(
      <WithdrawPublicationBar projectId="p" videoStatus="PUBLISHED" canWithdraw={false} onWithdrawn={vi.fn()} />);
    expect(container.innerHTML).toBe('');
    rerender(<WithdrawPublicationBar projectId="p" videoStatus="APPROVED" canWithdraw onWithdrawn={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('requires a reason, warns about YouTube and LMS, then reports the withdrawal', async () => {
    const withdraw = vi.spyOn(publicationService, 'withdraw').mockResolvedValue(withdrawn(true));
    const onWithdrawn = vi.fn();
    render(<WithdrawPublicationBar projectId="p" videoStatus="PUBLISHED" canWithdraw onWithdrawn={onWithdrawn} />);

    fireEvent.click(screen.getByRole('button', { name: 'Gỡ xuất bản' }));
    const dialog = screen.getByRole('dialog', { name: 'Gỡ xuất bản' });
    expect(dialog.textContent).toContain('YouTube');
    expect(dialog.textContent).toContain('LMS');
    const confirm = screen.getByRole('button', { name: 'Xác nhận gỡ xuất bản' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Lý do gỡ xuất bản'), { target: { value: '   ' } });
    expect(confirm.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Lý do gỡ xuất bản'), { target: { value: ' Sai công thức ' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledWith(withdrawn(true)));
    expect(withdraw).toHaveBeenCalledWith('p', 'Sai công thức');
  });

  it('shows the refusal of the server and keeps the dialog open', async () => {
    vi.spyOn(publicationService, 'withdraw').mockRejectedValue(new Error('Clip đã bị gỡ xuất bản'));
    const onWithdrawn = vi.fn();
    render(<WithdrawPublicationBar projectId="p" videoStatus="PUBLISHED" canWithdraw onWithdrawn={onWithdrawn} />);
    fireEvent.click(screen.getByRole('button', { name: 'Gỡ xuất bản' }));
    fireEvent.change(screen.getByLabelText('Lý do gỡ xuất bản'), { target: { value: 'Sai' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận gỡ xuất bản' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Clip đã bị gỡ xuất bản');
    expect(onWithdrawn).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Gỡ xuất bản' })).not.toBeNull();
  });

  it('on a withdrawn clip, says so and links the YouTube video still to remove by hand', async () => {
    vi.spyOn(publicationService, 'listPublications').mockResolvedValue([{
      id: 'pub', projectId: 'p', lmsEmbedCode: null, youtubeUrl: 'https://www.youtube.com/watch?v=TEST_ONLY',
      publishedAt: '2026-12-01T10:00:00', uploadStatus: 'WITHDRAW_MANUAL_REQUIRED', uploadError: null, externalId: 'TEST_ONLY',
    }]);
    render(<WithdrawPublicationBar projectId="p" videoStatus="WITHDRAWN" canWithdraw={false} onWithdrawn={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toContain('Đã gỡ xuất bản');
    expect(screen.queryByRole('button', { name: 'Gỡ xuất bản' })).toBeNull();
    const link = await screen.findByRole('link', { name: 'Mở video trên YouTube' });
    expect(link.getAttribute('href')).toBe('https://www.youtube.com/watch?v=TEST_ONLY');
  });

  it('on a withdrawn clip, shows the reason, who withdrew it and when', async () => {
    vi.spyOn(publicationService, 'listPublications').mockResolvedValue([{
      id: 'pub', projectId: 'p', lmsEmbedCode: null, youtubeUrl: null, publishedAt: '2026-12-01T10:00:00',
      uploadStatus: null, withdrawnAt: '2026-12-03T10:00:00', withdrawnByName: 'Reviewer Test', withdrawReason: 'Sai đơn vị ở cảnh 2',
    }]);
    render(<WithdrawPublicationBar projectId="p" videoStatus="WITHDRAWN" canWithdraw={false} onWithdrawn={vi.fn()} />);
    const status = screen.getByRole('status');
    await waitFor(() => expect(status.textContent).toContain('Lý do gỡ: Sai đơn vị ở cảnh 2'));
    expect(status.textContent).toContain('bởi Reviewer Test');
    expect(status.textContent).toMatch(/lúc .*2026/);
  });

  it('a clip withdrawn before the reason was returned shows no empty reason line', async () => {
    vi.spyOn(publicationService, 'listPublications').mockResolvedValue([{
      id: 'pub', projectId: 'p', lmsEmbedCode: null, youtubeUrl: null, publishedAt: '2026-12-01T10:00:00', uploadStatus: null,
    }]);
    render(<WithdrawPublicationBar projectId="p" videoStatus="WITHDRAWN" canWithdraw={false} onWithdrawn={vi.fn()} />);
    await waitFor(() => expect(publicationService.listPublications).toHaveBeenCalled());
    expect(screen.getByRole('status').textContent).not.toContain('Lý do gỡ');
  });
});
