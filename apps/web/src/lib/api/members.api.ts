import { api } from "./client";
import type { Member, MembershipApplication } from "@/types/members";

export const membersApi = {
  list: (params?: { q?: string; skill?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.skill) qs.set("skill", params.skill);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return api.get<{ items: Member[]; total: number; page: number; pages: number }>(`/members${suffix}`);
  },
  detail: (id: string) => api.get<{ member: Member }>(`/members/${id}`),

  applications: () =>
    api.get<{ items: MembershipApplication[] }>("/members/applications"),
  approve: (id: string) =>
    api.post<{ application: MembershipApplication }>(`/members/applications/${id}/approve`),
  reject: (id: string, note: string) =>
    api.post<{ application: MembershipApplication }>(`/members/applications/${id}/reject`, { note }),
};
