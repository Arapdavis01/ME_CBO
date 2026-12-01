// apps/web/src/lib/api/account.api.ts
import { api } from "./client";

export type Profile = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  location: string | null;
  bio: string | null;
  skills: string[];
  role: string;
  status: string;
  mfaEnabled: boolean;
  backupCodesLeft: number;
  mfaRequired: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export type SessionInfo = {
  id: string;
  device: string;
  ip: string | null;
  signedInAt: string;
  lastActiveAt: string;
  current: boolean;
};

export type ActivityItem = {
  id: string;
  action: string;
  ip: string | null;
  device: string;
  createdAt: string;
};

export type ProfileInput = {
  fullName?: string;
  phone?: string;
  location?: string;
  bio?: string;
  skills?: string[];
};

export const accountApi = {
  profile: () => api.get<{ profile: Profile }>("/account/profile"),
  updateProfile: (input: ProfileInput) =>
    api.patch<{ profile: Profile }>("/account/profile", input),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ ok: true }>("/account/password", { currentPassword, newPassword }),

  sessions: () => api.get<{ items: SessionInfo[] }>("/account/sessions"),
  revokeSession: (id: string) => api.delete<{ ok: true }>(`/account/sessions/${id}`),
  revokeOthers: () => api.post<{ ok: true; revoked: number }>("/account/sessions/revoke-others"),

  activity: () => api.get<{ items: ActivityItem[] }>("/account/activity"),

  // Turning MFA on reuses the existing login-time endpoints.
  mfaStart: () => api.post<{ qrDataUrl: string; secret: string }>("/auth/mfa/setup/start"),
  mfaConfirm: (code: string) =>
    api.post<{ backupCodes: string[] }>("/auth/mfa/setup/confirm", { code }),
  newBackupCodes: (password: string, code: string) =>
    api.post<{ backupCodes: string[] }>("/account/mfa/backup-codes", { password, code }),
  mfaDisable: (password: string, code: string) =>
    api.post<{ ok: true }>("/account/mfa/disable", { password, code }),
};
