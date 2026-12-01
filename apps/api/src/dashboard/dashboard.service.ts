import { Injectable } from "@nestjs/common";
import type { ImpactType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { permissionsFor } from "../auth/permissions";
import type { AccessClaims } from "../auth/token.service";

type Totals = {
  treesPlanted: number;
  wasteCollectedKg: number;
  volunteerHours: number;
  eventsAttended: number;
};

const EMPTY: Totals = {
  treesPlanted: 0,
  wasteCollectedKg: 0,
  volunteerHours: 0,
  eventsAttended: 0,
};

function toTotals(rows: { type: ImpactType; _sum: { value: number | null } }[]): Totals {
  const t = { ...EMPTY };
  for (const r of rows) {
    const v = r._sum.value ?? 0;
    if (r.type === "TREES_PLANTED") t.treesPlanted = v;
    else if (r.type === "WASTE_COLLECTED") t.wasteCollectedKg = v;
    else if (r.type === "HOURS_VOLUNTEERED") t.volunteerHours = v;
    else if (r.type === "EVENT_ATTENDED") t.eventsAttended = v;
  }
  return t;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(claims: AccessClaims) {
    const perms = permissionsFor(claims.role);
    const has = (p: string) => (perms as string[]).includes(p);
    const now = new Date();
    const openEvent = {
      status: { in: ["PUBLISHED", "ONGOING"] as ("PUBLISHED" | "ONGOING")[] },
      endsAt: { gte: now },
    };

    const [mine, upcoming] = await Promise.all([
      this.prisma.impactLog.groupBy({
        by: ["type"],
        where: { userId: claims.sub },
        _sum: { value: true },
      }),
      this.prisma.event.findMany({
        where: openEvent,
        orderBy: { startsAt: "asc" },
        take: 3,
        select: { id: true, title: true, startsAt: true, location: true, category: true },
      }),
    ]);

    const result: {
      me: Totals;
      upcomingEvents: {
        id: string;
        title: string;
        startsAt: string;
        location: string;
        category: string;
      }[];
      admin?: {
        activeMembers: number;
        pendingApplications: number;
        upcomingEventsCount: number;
        pendingInventoryRequests: number | null;
        club: Totals;
      };
      fieldwork?: { recordedLast30Days: number; pendingClaims: number };
      equipment?: { myOpenRequests: number };
    } = {
      me: toTotals(mine),
      upcomingEvents: upcoming.map((e) => ({
        id: e.id,
        title: e.title,
        startsAt: e.startsAt.toISOString(),
        location: e.location,
        category: e.category,
      })),
    };

    if (has("members:directory")) {
      const [activeMembers, pendingApplications, upcomingEventsCount, club, pendingLoans] =
        await Promise.all([
          this.prisma.user.count({ where: { status: "ACTIVE" } }),
          this.prisma.membershipApplication.count({ where: { status: "PENDING" } }),
          this.prisma.event.count({ where: openEvent }),
          this.prisma.impactLog.groupBy({ by: ["type"], _sum: { value: true } }),
          has("inventory:approve")
            ? this.prisma.inventoryLoan.count({ where: { status: "REQUESTED" } })
            : Promise.resolve(null),
        ]);
      result.admin = {
        activeMembers,
        pendingApplications,
        upcomingEventsCount,
        pendingInventoryRequests: pendingLoans,
        club: toTotals(club),
      };
    }

    if (has("impact:record")) {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [recordedLast30Days, pendingClaims] = await Promise.all([
        this.prisma.impactLog.count({
          where: { createdById: claims.sub, createdAt: { gte: since } },
        }),
        this.prisma.impactClaim.count({ where: { status: "PENDING" } }),
      ]);
      result.fieldwork = { recordedLast30Days, pendingClaims };
    }

    if (has("inventory:checkout")) {
      result.equipment = {
        myOpenRequests: await this.prisma.inventoryLoan.count({
          where: { userId: claims.sub, status: { in: ["REQUESTED", "APPROVED"] } },
        }),
      };
    }

    return result;
  }
}
