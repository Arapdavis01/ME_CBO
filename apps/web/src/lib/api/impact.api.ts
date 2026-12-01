import { api } from "./client";
import type {
  ImpactMetric,
  ClubMetric,
  Badge,
  Certificate,
  ImpactHistory,
} from "@/types/impact";

export type RecordableType =
  | "TREES_PLANTED"
  | "WASTE_COLLECTED"
  | "HOURS_VOLUNTEERED"
  | "EVENT_ATTENDED";

export type MemberOption = { id: string; fullName: string; location: string | null };

export type ClaimStatus = "PENDING" | "APPROVED" | "REJECTED";

export type ImpactClaim = {
  id: string;
  userId: string;
  memberName: string;
  type: RecordableType | "CARBON_OFFSET";
  value: number;
  notes: string | null;
  status: ClaimStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export const impactApi = {
  mine: () => api.get<{ metrics: ImpactMetric }>("/impact/me"),

  club: () => api.get<{ metrics: ClubMetric }>("/impact/club"),

  history: (months = 6) =>
    api.get<{ items: ImpactHistory[] }>(`/impact/history?months=${months}`),

  badges: () => api.get<{ items: Badge[] }>("/impact/badges"),

  certificates: () => api.get<{ items: Certificate[] }>("/impact/certificates"),

  certificate: (id: string) =>
    api.get<{ certificate: Certificate }>(`/impact/certificates/${id}`),

  issueCertificate: (type: Certificate["type"]) =>
    api.post<{ certificate: Certificate }>("/impact/certificates", { type }),

  /** Admins / field officers: names of active members for the picker. */
  members: (q = "") =>
    api.get<{ items: MemberOption[] }>(`/impact/members${q ? `?q=${encodeURIComponent(q)}` : ""}`),

  /** Admins / field officers: record impact on behalf of a member. */
  record: (input: {
    userId: string;
    type: RecordableType;
    value: number;
    notes?: string;
  }) =>
    api.post<{ logId: string; memberName: string; newBadges: unknown[] }>(
      "/impact/record",
      input,
    ),

  /* ---- Member submissions (need approval) ---- */
  submitClaim: (input: { type: RecordableType; value: number; notes?: string }) =>
    api.post<{ claim: ImpactClaim }>("/impact/claims", input),
  myClaims: () => api.get<{ items: ImpactClaim[] }>("/impact/claims/mine"),
  pendingClaims: () => api.get<{ items: ImpactClaim[] }>("/impact/claims"),
  reviewClaim: (id: string, decision: "APPROVED" | "REJECTED", note?: string) =>
    api.patch<{ claim: ImpactClaim }>(`/impact/claims/${id}/review`, {
      decision,
      ...(note ? { note } : {}),
    }),
};
