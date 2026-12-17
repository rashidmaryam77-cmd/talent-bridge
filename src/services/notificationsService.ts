import { apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface NotificationItemDto {
  id: string;
  notificationId: number;
  title: string;
  message: string;
  timestamp: string;
  unread: boolean;
  targetRoute: string;
  eventType: string;
}

export interface NotificationsListResponse {
  status: string;
  notifications: NotificationItemDto[];
}

export interface MarkNotificationReadResponse {
  status: string;
  notification: NotificationItemDto;
}

export interface MarkAllNotificationsReadResponse {
  status: string;
  updatedCount: number;
  message?: string;
}

export async function fetchNotifications(): Promise<NotificationItemDto[]> {
  const response = await apiRequest<NotificationsListResponse>('/notifications', {
    method: 'GET',
  });
  return response.notifications;
}

export async function markNotificationReadApi(
  notificationId: string
): Promise<NotificationItemDto> {
  await ensureCsrfToken();
  const response = await apiRequest<MarkNotificationReadResponse>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
    }
  );
  return response.notification;
}

export async function markAllNotificationsReadApi(): Promise<number> {
  await ensureCsrfToken();
  const response = await apiRequest<MarkAllNotificationsReadResponse>(
    '/notifications/read-all',
    {
      method: 'POST',
    }
  );
  return response.updatedCount;
}
