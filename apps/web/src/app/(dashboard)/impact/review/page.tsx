"use client";

import { promptDialog } from "@/components/ui/dialogs";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { impactApi } from "@/lib/api/impact.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

const LABELS: Record<string, { label: string; unit: string }> = {
  TREES_PLANTED: { label: "Trees planted", unit: "trees" },
  WASTE_COLLECTED: { label: "Waste collected", unit: "kg" },
  HOURS_VOLUNTEERED: { label: "Volunteer hours", unit: "hours" },
  EVENT_ATTENDED: { label: "Event attended", unit: "events" },
};

export default function ReviewSubmissionsPage() {
  const { can } = usePermissions();
  const qc = useQueryClient();
  const allowed = can("impact:record");

  const { data, isLoading } = useQuery({
    queryKey: ["impact", "claims", "pending"],
    queryFn: async () => (await impactApi.pendingClaims()).items,
    enabled: allowed,
  });

  const review = useMutation({
    mutationFn: (v: { id: string; decision: "APPROVED" | "REJECTED"; note?: string }) =>
      impactApi.reviewClaim(v.id, v.decision, v.note),
    onSuccess: async (_r, v) => {
      toast.success(v.decision === "APPROVED" ? "Approved and added." : "Rejected.");
      await qc.invalidateQueries({ queryKey: ["impact"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not update."),
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Only administrators and field officers can review submissions.
        </p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm font-medium underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Dashboard
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Review submissions</h1>
      <p className="mb-6 mt-1 text-sm text-[var(--fg-muted)]">
        Members submit their activity here. Approved entries are added to their impact. You
        cannot review your own submissions.
      </p>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : !data || data.length === 0 ? (
        <p className="rounded-lg border p-6 text-center text-sm text-[var(--fg-muted)]">
          Nothing is waiting for review.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.map((c) => {
            const t = LABELS[c.type] ?? { label: c.type, unit: "" };
            return (
              <li key={c.id} className="rounded-xl border p-4">
                <p className="text-sm font-semibold">
                  {c.memberName} · {c.value} {t.unit} · {t.label}
                </p>
                <p className="text-xs text-[var(--fg-subtle)]">
                  {new Date(c.createdAt).toLocaleDateString("en-KE", {
                    timeZone: "Africa/Nairobi",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                {c.notes && <p className="mt-2 text-sm text-[var(--fg-muted)]">{c.notes}</p>}
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ id: c.id, decision: "APPROVED" })}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={review.isPending}
                    onClick={async () => {
                      const note = await promptDialog("Reason for rejecting (optional):", { title: "Reject this claim", confirmLabel: "Reject", danger: true });
                      if (note === null) return;
                      review.mutate({ id: c.id, decision: "REJECTED", note: note.trim() || undefined });
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
