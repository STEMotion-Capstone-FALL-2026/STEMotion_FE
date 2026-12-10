import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppToaster } from '../components/layout/ToastContainer';
import { dismissAppToast, notifyError, notifyInfo, notifySuccess, notifyWarn, showAppToast } from './toast';

afterEach(() => {
  dismissAppToast();
  cleanup();
});

describe('STEMotion bottom-right toast system (sonner)', () => {
  it('renders multiple (>2) distinct toasts concurrently without overlapping or overwriting', async () => {
    render(<AppToaster />);

    notifyError('Lỗi thứ nhất: không lưu được kịch bản.');
    notifyWarn('Cảnh báo thứ hai: hồ sơ STEM còn thiếu mục.');
    notifyInfo('Thông tin thứ ba: đang đồng bộ dữ liệu.');
    notifySuccess('Hoàn tất thứ tư: đã cập nhật cấu hình.');

    expect(await screen.findByText('Lỗi thứ nhất: không lưu được kịch bản.')).toBeTruthy();
    expect(await screen.findByText('Cảnh báo thứ hai: hồ sơ STEM còn thiếu mục.')).toBeTruthy();
    expect(await screen.findByText('Thông tin thứ ba: đang đồng bộ dữ liệu.')).toBeTruthy();
    expect(await screen.findByText('Hoàn tất thứ tư: đã cập nhật cấu hình.')).toBeTruthy();

    const cards = document.querySelectorAll('[data-stem-toast]');
    expect(cards.length).toBe(4);
  });

  it('deduplicates identical concurrent error messages instead of spamming', async () => {
    render(<AppToaster />);

    notifyError('Không thể kết nối máy chủ.');
    notifyError('Không thể kết nối máy chủ.');
    notifyError('Không thể kết nối máy chủ.');

    await screen.findByText('Không thể kết nối máy chủ.');
    const matches = screen.getAllByText('Không thể kết nối máy chủ.');
    expect(matches).toHaveLength(1);
  });

  it('automatically localizes raw backend English errors to Vietnamese', async () => {
    render(<AppToaster />);

    notifyError(new Error('Policy is not assigned'));

    expect(
      await screen.findByText(/Chính sách STEM đã chọn chưa được gán cho nhóm làm việc/i)
    ).toBeTruthy();
    expect(screen.queryByText('Policy is not assigned')).toBeNull();
  });

  it('allows dismissing a toast via the close button', async () => {
    render(<AppToaster />);

    notifyError('Lỗi cần đóng thủ công.');
    expect(await screen.findByText('Lỗi cần đóng thủ công.')).toBeTruthy();

    const closeBtn = screen.getByRole('button', { name: 'Đóng thông báo' });
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByText('Lỗi cần đóng thủ công.')).toBeNull();
    });
  });

  it('updates a saving toast in place to an error toast with a retry action without stacking', async () => {
    render(<AppToaster />);
    const retry = vi.fn();

    showAppToast('Đang lưu thay đổi…', 'info', {
      id: 'autosave',
      title: 'Đồng bộ tự động',
      loading: true,
      duration: Infinity,
    });
    expect(await screen.findByText('Đang lưu thay đổi…')).toBeTruthy();

    showAppToast('Lưu thất bại do mất mạng.', 'error', {
      id: 'autosave',
      title: 'Lưu thất bại',
      duration: Infinity,
      action: { label: 'Thử lưu lại', onClick: retry },
    });

    expect(await screen.findByText('Lưu thất bại do mất mạng.')).toBeTruthy();
    expect(document.querySelectorAll('[data-stem-toast]').length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lưu lại' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
