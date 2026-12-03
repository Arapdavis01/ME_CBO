import { api } from "./client";

export type NotificationItem = {
  id: string;
  kind: "BLOG" | "EVENT" | "NOTICE" | "MEMBER" | "INFO" | string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

export const notificationsApi = {
  list: () => api.get<{ unread: number; items: NotificationItem[] }>("/notifications?limit=25"),
  count: () => api.get<{ unread: number }>("/notifications/unread-count"),
  read: (id: string) => api.post<{ unread: number }>(`/notifications/${id}/read`),
  readAll: () => api.post<{ unread: number }>("/notifications/read-all"),
};
