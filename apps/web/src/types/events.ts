export const EVENT_CATEGORIES = [
  "CLEANUP",
  "PLANTING",
  "AWARENESS",
  "MEETING",
  "CAPACITY_BUILDING",
  "MENTORSHIP",
  "FIELD_DAY",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  CLEANUP: "Clean-up",
  PLANTING: "Tree planting",
  AWARENESS: "Awareness",
  MEETING: "Meeting",
  CAPACITY_BUILDING: "Capacity building",
  MENTORSHIP: "Mentorship",
  FIELD_DAY: "Field day",
};

export type EventStatus = "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED" | "CANCELLED";

export type GeoPoint = { lat: number; lng: number };

export type EventItem = {
  id: string;
  title: string;
  description: string;
  location: string;
  site: GeoPoint;
  startsAt: string;
  endsAt: string;
  status: EventStatus;
  capacity: number;
  attending: number;
  myRsvp: "GOING" | "WAITLIST" | "NONE";
  coverImageUrl?: string | null;
  category: EventCategory;
};

export type ProofOfWorkPayload = {
  clientId: string; // uuid generated on device
  eventId: string;
  photoDataUrl: string; // base64 (offline-safe)
  coords: GeoPoint;
  notes?: string;
  capturedAt: string; // ISO
};
