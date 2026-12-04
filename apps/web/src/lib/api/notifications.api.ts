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

export type Recipient = { id: string; fullName: string; email: string; role: string };
export type SendInput = {
  audience: "ALL" | "ROLES" | "USERS";
  roles?: string[];
  userIds?: string[];
  title: string;
  message: string;
  href?: string;
  inApp: boolean;
  email: boolean;
};

export const notificationsApi = {
  recipients: (q: string) => api.get<{ items: Recipient[] }>(`/notifications/recipients?q=${encodeURIComponent(q)}`),
  send: (input: SendInput) => api.post<{ ok: true; recipients: number }>("/notifications/send", input),
  list: () => api.get<{ unread: number; items: NotificationItem[] }>("/notifications?limit=25"),
  count: () => api.get<{ unread: number }>("/notifications/unread-count"),
  read: (id: string) => api.post<{ unread: number }>(`/notifications/${id}/read`),
  readAll: () => api.post<{ unread: number }>("/notifications/read-all"),
};
