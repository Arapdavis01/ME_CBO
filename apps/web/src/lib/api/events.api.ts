import { api } from "./client";
import type { EventItem, ProofOfWorkPayload } from "@/types/events";

export type CheckinCodeInfo = {
  code: string;
  url: string;
  qrDataUrl: string;
  event: { id: string; title: string; location: string; startsAt: string; endsAt: string; status: string };
};

export type AttendanceInfo = {
  total: number;
  items: { userId: string; fullName: string; location: string | null; checkedAt: string; method: string }[];
};

export const eventsApi = {
  checkinCode: (id: string) => api.get<CheckinCodeInfo>(`/events/${id}/checkin-code`),
  regenerateCode: (id: string) => api.post<CheckinCodeInfo>(`/events/${id}/checkin-code/regenerate`),
  attendance: (id: string) => api.get<AttendanceInfo>(`/events/${id}/attendance`),

  list: () => api.get<{ items: EventItem[] }>("/events"),

  detail: (id: string) => api.get<{ event: EventItem }>(`/events/${id}`),

  rsvp: (id: string) => api.post<{ event: EventItem }>(`/events/${id}/rsvp`),

  cancelRsvp: (id: string) => api.post<{ event: EventItem }>(`/events/${id}/rsvp/cancel`),

  checkin: (id: string, token: string) =>
    api.post<{ ok: true; alreadyCheckedIn: boolean }>(`/events/${id}/checkin`, { token }),

  uploadProof: (payload: Omit<ProofOfWorkPayload, "clientId"> & { clientId: string }) =>
    api.post<{ ok: true; proofId: string }>("/events/proofs", payload),
};
