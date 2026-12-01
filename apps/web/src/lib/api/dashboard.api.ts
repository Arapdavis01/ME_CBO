// apps/web/src/lib/api/dashboard.api.ts
import { api } from "./client";

export type Totals = {
  treesPlanted: number;
  wasteCollectedKg: number;
  volunteerHours: number;
  eventsAttended: number;
};

export type DashboardSummary = {
  me: Totals;
  upcomingEvents: {
    id: string;
    title: string;
    startsAt: string;
    location: string;
    category: string;
  }[];
  /** Present for roles that can see the member directory. */
  admin?: {
    activeMembers: number;
    pendingApplications: number;
    upcomingEventsCount: number;
    pendingInventoryRequests: number | null;
    club: Totals;
  };
  /** Present for roles that can record impact for members. */
  fieldwork?: { recordedLast30Days: number; pendingClaims: number };
  /** Present for roles that can borrow equipment. */
  equipment?: { myOpenRequests: number };
};

export const dashboardApi = {
  summary: () => api.get<DashboardSummary>("/dashboard/summary"),
};
