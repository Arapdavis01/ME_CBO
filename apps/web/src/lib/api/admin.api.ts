// apps/web/src/lib/api/admin.api.ts
import { api } from "./client";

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AuditLogsResponse = any;

export const adminApi = {
  auditLogs: (params: { page?: number; pageSize?: number } = {}): Promise<AuditLogsResponse> => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    const q = qs.toString();
    return api.get<AuditLogsResponse>(`/admin/audit-logs${q ? `?${q}` : ""}`);
  },

  roles: () => api.get<RolesResponse>("/admin/roles"),
  setRole: (role: string, permissions: string[]) =>
    api.patch<RolesResponse>(`/admin/roles/${role}`, { permissions }),
  resetRole: (role: string) => api.post<RolesResponse>(`/admin/roles/${role}/reset`),

  users: (q = "") =>
    api.get<{ items: AdminUser[] }>(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  updateUser: (id: string, input: { role?: string; status?: "ACTIVE" | "SUSPENDED" }) =>
    api.patch<{ user: AdminUser }>(`/admin/users/${id}`, input),
};
