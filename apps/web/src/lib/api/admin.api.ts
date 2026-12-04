// apps/web/src/lib/api/admin.api.ts
import { api } from "./client";
import type { AuditLogEntry, SystemSettings } from "@/types/admin";

export type CatalogueGroup = { group: string; items: { key: string; label: string }[] };

export type RoleInfo = {
  role: string;
  label: string;
  permissions: string[];
  defaults: string[];
  locked: string[];
  customised: boolean;
};

export type RolesResponse = { catalogue: CatalogueGroup[]; roles: RoleInfo[] };

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  status: "PENDING" | "ACTIVE" | "SUSPENDED";
  lastLoginAt: string | null;
  createdAt: string;
};

export type EmailStatus = {
  configured: boolean;
  verified: boolean;
  error: string | null;
  host: string | null;
  port: number;
  from: string;
  appOrigin: string | null;
};

export type RecoveryAction = "reset-link" | "reset-mfa" | "unlock" | "sign-out" | "resend-invite";

export const adminApi = {
  auditLogs: (params?: { page?: number; pageSize?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
    const q = qs.toString() ? `?${qs.toString()}` : "";
    return api.get<{ items: AuditLogEntry[]; total: number }>(`/admin/audit-logs${q}`);
  },

  settings: () => api.get<{ settings: SystemSettings }>("/admin/settings"),
  updateSettings: (patch: Partial<SystemSettings>) =>
    api.patch<{ settings: SystemSettings }>("/admin/settings", patch),

  roles: () => api.get<RolesResponse>("/admin/roles"),
  setRole: (role: string, permissions: string[]) =>
    api.patch<RolesResponse>(`/admin/roles/${role}`, { permissions }),
  resetRole: (role: string) => api.post<RolesResponse>(`/admin/roles/${role}/reset`),

  users: (q = "", page = 1, limit = 20) =>
    api.get<{ items: AdminUser[]; total: number; page: number; pages: number }>(
      `/admin/users?page=${page}&limit=${limit}${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    ),
  emailStatus: () => api.get<EmailStatus>("/admin/email/status"),
  emailTest: (to: string) => api.post<{ ok: boolean; message: string }>("/admin/email/test", { to }),
  recover: (id: string, action: RecoveryAction) =>
    api.post<{ ok: true; message: string; emailSent?: boolean }>(`/admin/users/${id}/recovery`, { action }),
  changeEmail: (id: string, email: string) =>
    api.patch<{ ok: true; message: string; email: string }>(`/admin/users/${id}/email`, { email }),
  updateUser: (id: string, input: { role?: string; status?: "ACTIVE" | "SUSPENDED" }) =>
    api.patch<{ user: AdminUser }>(`/admin/users/${id}`, input),
};
