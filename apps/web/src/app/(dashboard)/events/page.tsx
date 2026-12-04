"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useEvents } from "@/hooks/useEvents";
import { usePermissions } from "@/hooks/usePermissions";
import { EventCard } from "@/components/events/EventCard";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Loader2, Plus } from "lucide-react";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS } from "@/types/events";
import { cn } from "@/lib/utils";
import { Pagination, slicePage } from "@/components/ui/Pagination";

const filters = ["All", ...EVENT_CATEGORIES] as const;
type Filter = (typeof filters)[number];

export default function EventsPage() {
  const { data, isLoading } = useEvents();
  const { can } = usePermissions();
  const [filter, setFilter] = useState<Filter>("All");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const items = useMemo(() => {
    if (!data) return [];
    return filter === "All" ? data : data.filter((e) => e.category === filter);
  }, [data, filter]);
  const paged = useMemo(() => slicePage(items, page, PAGE_SIZE), [items, page]);

  return (
    <div className="container-mobile py-5 sm:py-8">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[var(--fg)]">Events</h1>
          <p className="text-sm text-[var(--fg-muted)]">Join a field activity near you.</p>
        </div>
        {can("events:create") && (
          <Link href="/events/new">
            <Button size="sm">
              <Plus className="h-4 w-4" /> Create event
            </Button>
          </Link>
        )}
      </div>

      {/* Horizontally scrollable filter chips — mobile-friendly */}
      <div className="mb-4 -mx-4 overflow-x-auto px-4 scrollbar-none">
        <div className="flex gap-2">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-ring min-h-[36px]",
                filter === f
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)]",
              )}
            >
              {f === "All" ? "All" : EVENT_CATEGORY_LABELS[f]}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid place-items-center py-16 text-[var(--fg-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardBody className="py-10 text-center text-sm text-[var(--fg-muted)]">
            No events match this filter yet.
          </CardBody>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {paged.items.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}
      <Pagination page={paged.page} pages={paged.pages} total={paged.total} pageSize={PAGE_SIZE} onChange={setPage} />
    </div>
  );
}
