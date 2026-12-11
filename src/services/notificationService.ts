import { apiClient } from './apiClient';

/** One in-app notification. createdAt carries its offset, so `new Date` reads it in local time. */
export interface AppNotification {
  id: string;
  projectId: string | null;
  type: string;
  title: string;
  body: string | null;
  createdAt: string;
  read: boolean;
}

export interface NotificationInbox {
  items: AppNotification[];
  unread: number;
}

export const notificationService = {
  inbox: () => apiClient.get<NotificationInbox>('/notifications'),
  markRead: (id: string) => apiClient.post<void>(`/notifications/${encodeURIComponent(id)}/read`),
  markAllRead: () => apiClient.post<void>('/notifications/read-all'),
};

/** "vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước", else the date. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const seconds = Math.max(0, Math.round((now.getTime() - then.getTime()) / 1000));
  if (seconds < 60) return 'vừa xong';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return then.toLocaleDateString('vi-VN');
}
