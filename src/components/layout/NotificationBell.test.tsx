import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notificationService, timeAgo, type NotificationInbox } from '../../services/notificationService';
import { NotificationBell } from './NotificationBell';

const inbox: NotificationInbox = {
  unread: 2,
  items: [
    { id: 'n1', projectId: 'p1', type: 'SCRIPT_SUBMITTED', title: 'Kịch bản «Định luật Ôm» đang chờ duyệt',
      body: 'Mở Reviewer Studio để duyệt kịch bản.', createdAt: new Date(Date.now() - 5 * 60_000).toISOString(), read: false },
    { id: 'n2', projectId: 'p2', type: 'SCRIPT_CHANGES_REQUESTED', title: 'Kịch bản «Lực» cần chỉnh sửa',
      body: 'Thiếu ví dụ', createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(), read: false },
    { id: 'n3', projectId: null, type: 'PROJECT_ARCHIVED', title: 'Dự án «Cũ» đã được lưu trữ',
      body: null, createdAt: new Date(Date.now() - 3 * 86400_000).toISOString(), read: true },
  ],
};

afterEach(() => vi.restoreAllMocks());

describe('timeAgo', () => {
  const now = new Date('2026-12-12T10:00:00Z');
  it('reads minutes, hours and days', () => {
    expect(timeAgo('2026-12-12T09:59:30Z', now)).toBe('vừa xong');
    expect(timeAgo('2026-12-12T09:55:00Z', now)).toBe('5 phút trước');
    expect(timeAgo('2026-12-12T07:00:00Z', now)).toBe('3 giờ trước');
    expect(timeAgo('2026-12-10T10:00:00Z', now)).toBe('2 ngày trước');
  });
});

describe('NotificationBell', () => {
  it('asks nothing while the first password change is pending, then loads once it is done', async () => {
    const read = vi.spyOn(notificationService, 'inbox').mockResolvedValue(inbox);
    const { rerender } = render(<NotificationBell onOpenProject={vi.fn()} paused />);
    act(() => { window.dispatchEvent(new Event('focus')); });
    fireEvent.click(screen.getByRole('button', { name: 'Thông báo' }));
    expect(read).not.toHaveBeenCalled();

    rerender(<NotificationBell onOpenProject={vi.fn()} paused={false} />);
    expect(await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' })).toBeTruthy();
    expect(read).toHaveBeenCalled();
  });

  it('shows the unread count on the bell', async () => {
    vi.spyOn(notificationService, 'inbox').mockResolvedValue(inbox);
    render(<NotificationBell onOpenProject={vi.fn()} />);
    const bell = await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });
    expect(bell.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('lists notices and opens the project of the one clicked, marking it read', async () => {
    vi.spyOn(notificationService, 'inbox').mockResolvedValue(inbox);
    const markRead = vi.spyOn(notificationService, 'markRead').mockResolvedValue(undefined);
    const onOpenProject = vi.fn();
    render(<NotificationBell onOpenProject={onOpenProject} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' }));

    expect(screen.getByText('5 phút trước')).toBeTruthy();
    expect(screen.getByText('Thiếu ví dụ')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Kịch bản «Lực» cần chỉnh sửa/ }));

    await waitFor(() => expect(markRead).toHaveBeenCalledWith('n2'));
    expect(onOpenProject).toHaveBeenCalledWith('p2');
    expect(screen.queryByRole('dialog', { name: 'Thông báo' })).toBeNull();
  });

  it('marks everything read in one click', async () => {
    vi.spyOn(notificationService, 'inbox').mockResolvedValue(inbox);
    const markAll = vi.spyOn(notificationService, 'markAllRead').mockResolvedValue(undefined);
    render(<NotificationBell onOpenProject={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc hết' }));
    await waitFor(() => expect(markAll).toHaveBeenCalled());
    expect(await screen.findByRole('button', { name: 'Thông báo' })).toBeTruthy();
  });

  it('says so when there is nothing, and when the inbox cannot be read', async () => {
    const read = vi.spyOn(notificationService, 'inbox').mockResolvedValue({ items: [], unread: 0 });
    const { unmount } = render(<NotificationBell onOpenProject={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo' }));
    expect(await screen.findByText('Chưa có thông báo nào.')).toBeTruthy();
    unmount();

    read.mockRejectedValue(new Error('500'));
    render(<NotificationBell onOpenProject={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo' }));
    expect(await screen.findByText('Chưa tải được thông báo.')).toBeTruthy();
  });

  it('closes on Escape', async () => {
    vi.spyOn(notificationService, 'inbox').mockResolvedValue(inbox);
    render(<NotificationBell onOpenProject={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' }));
    expect(screen.getByRole('dialog', { name: 'Thông báo' })).toBeTruthy();
    act(() => { fireEvent.keyDown(document, { key: 'Escape' }); });
    expect(screen.queryByRole('dialog', { name: 'Thông báo' })).toBeNull();
  });
});

describe('news that arrives while the page is open', () => {
  it('is reported once, and never for what was there at the start', async () => {
    const news = { ...inbox.items[0], id: 'n9', projectId: 'p9' };
    vi.spyOn(notificationService, 'inbox').mockResolvedValueOnce(inbox)
      .mockResolvedValue({ unread: 3, items: [news, ...inbox.items] });
    const onNews = vi.fn();
    render(<NotificationBell onOpenProject={vi.fn()} onNews={onNews} />);
    await screen.findByRole('button', { name: 'Thông báo, 2 chưa đọc' });
    expect(onNews).not.toHaveBeenCalled();

    act(() => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => expect(onNews).toHaveBeenCalledWith([news]));
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    expect(onNews).toHaveBeenCalledTimes(1);
  });
});
