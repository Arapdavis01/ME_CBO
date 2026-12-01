"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Leaf,
  TreePine,
  Recycle,
  ArrowRight,
  Users,
  UserCheck,
  Package,
  ClipboardList,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { roleLabel } from "@/lib/auth/permissions";
import { dashboardApi, type Totals } from "@/lib/api/dashboard.api";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";

const nf = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 1 });

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

function ImpactCards({ t }: { t: Totals }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Trees" value={nf.format(t.treesPlanted)} hint="Planted" icon={TreePine} />
      <StatCard label="Waste" value={`${nf.format(t.wasteCollectedKg)} kg`} hint="Collected" icon={Recycle} tone="leaf" />
      <StatCard label="Events" value={nf.format(t.eventsAttended)} hint="Attended" icon={CalendarDays} tone="earth" />
      <StatCard label="Hours" value={nf.format(t.volunteerHours)} hint="Volunteered" icon={Leaf} />
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: dashboardApi.summary,
    staleTime: 30_000,
  });

  return (
    <div className="container-mobile py-5 sm:py-8">
      <div className="mb-6">
        <h1 className="text-[var(--fg)]">
          Karibu, {user?.fullName?.split(" ")[0] ?? "friend"} 🌿
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          {user ? roleLabel[user.role] : ""} · Here&apos;s how things stand today.
        </p>
      </div>

      {/* ---------------- Organisation overview (admins) ---------------- */}
      {data?.admin && (
        <section className="mb-8">
          <h2 className="mb-3 text-base font-semibold text-[var(--fg)]">Organisation overview</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link href="/members">
              <StatCard label="Active members" value={nf.format(data.admin.activeMembers)} hint="Registered" icon={Users} />
            </Link>
            <Link href="/members/applications">
              <StatCard
                label="Applications"
                value={nf.format(data.admin.pendingApplications)}
                hint="Waiting for review"
                icon={UserCheck}
                tone="earth"
              />
            </Link>
            <Link href="/events">
              <StatCard
                label="Upcoming events"
                value={nf.format(data.admin.upcomingEventsCount)}
                hint="Open to members"
                icon={CalendarDays}
                tone="forest"
              />
            </Link>
            {data.admin.pendingInventoryRequests !== null && (
              <Link href="/inventory">
                <StatCard
                  label="Equipment requests"
                  value={nf.format(data.admin.pendingInventoryRequests)}
                  hint="Waiting for approval"
                  icon={Package}
                  tone="leaf"
                />
              </Link>
            )}
          </div>

          <h3 className="mb-2 mt-5 text-sm font-semibold text-[var(--fg-muted)]">
            Whole club, all time
          </h3>
          <ImpactCards t={data.admin.club} />
        </section>
      )}

      {/* ---------------- My impact ---------------- */}
      <section>
        <h2 className="mb-3 text-base font-semibold text-[var(--fg)]">My impact</h2>
        {isLoading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <ImpactCards t={data.me} />
        )}
      </section>

      {/* ---------------- Field work (record impact) ---------------- */}
      {data?.fieldwork && (
        <Card className="mt-6">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-[var(--primary)]" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-[var(--fg)]">
                  {nf.format(data.fieldwork.recordedLast30Days)} impact entries recorded
                </p>
                <p className="text-xs text-[var(--fg-subtle)]">By you, in the last 30 days</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/impact/review">
                <Button size="sm" variant="outline">
                  Review submissions
                  {data.fieldwork.pendingClaims > 0 ? ` (${data.fieldwork.pendingClaims})` : ""}
                </Button>
              </Link>
              <Link href="/impact/record">
                <Button size="sm">Record impact</Button>
              </Link>
            </div>
          </CardBody>
        </Card>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Upcoming events</CardTitle>
            <Link href="/events" className="text-sm font-semibold text-[var(--primary)]">
              View all
            </Link>
          </CardHeader>
          <CardBody className="space-y-3">
            {isLoading || !data ? (
              <Skeleton className="h-16" />
            ) : data.upcomingEvents.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--fg-muted)]">
                No events are scheduled right now.
              </p>
            ) : (
              data.upcomingEvents.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--fg)]">{e.title}</p>
                    <p className="truncate text-xs text-[var(--fg-subtle)]">
                      {when(e.startsAt)} · {e.location}
                    </p>
                  </div>
                  <Link href={`/events/${e.id}`}>
                    <Button size="sm" variant="outline">
                      Open
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
          </CardHeader>
          <CardBody className="grid grid-cols-1 gap-2 xs:grid-cols-2">
            {can("impact:record") && (
              <Link href="/impact/record">
                <Button fullWidth>Record impact</Button>
              </Link>
            )}
            {can("impact:log") && (
              <Link href="/impact/submit">
                <Button variant={can("impact:record") ? "secondary" : "primary"} fullWidth>
                  Submit my activity
                </Button>
              </Link>
            )}
            {can("events:create") && (
              <Link href="/events/new">
                <Button variant="secondary" fullWidth>Create event</Button>
              </Link>
            )}
            {can("members:create") && (
              <Link href="/members/new">
                <Button variant="secondary" fullWidth>Add member</Button>
              </Link>
            )}
            {can("members:approve") && (
              <Link href="/members/applications">
                <Button variant="secondary" fullWidth>Review applications</Button>
              </Link>
            )}
            <Link href="/events">
              <Button variant="secondary" fullWidth>Events</Button>
            </Link>
            <Link href="/swap-shop">
              <Button variant="secondary" fullWidth>Swap shop</Button>
            </Link>
            <Link href="/learning">
              <Button variant="secondary" fullWidth>Learning hub</Button>
            </Link>
            {can("inventory:read") && (
              <Link href="/inventory">
                <Button variant="secondary" fullWidth>
                  Inventory
                  {data?.equipment && data.equipment.myOpenRequests > 0
                    ? ` (${data.equipment.myOpenRequests})`
                    : ""}
                </Button>
              </Link>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-6">
        <Link href="/impact">
          <Button fullWidth size="lg" variant="outline">
            See my full impact <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
