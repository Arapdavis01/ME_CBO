"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { impactApi, type RecordableType, type ClaimStatus } from "@/lib/api/impact.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";

const TYPES: { value: RecordableType; label: string; unit: string }[] = [
  { value: "TREES_PLANTED", label: "Trees planted", unit: "trees" },
  { value: "WASTE_COLLECTED", label: "Waste collected", unit: "kg" },
  { value: "HOURS_VOLUNTEERED", label: "Volunteer hours", unit: "hours" },
  { value: "EVENT_ATTENDED", label: "Event attended", unit: "events" },
];

const label = (t: string) => TYPES.find((x) => x.value === t)?.label ?? t;
const unitOf = (t: string) => TYPES.find((x) => x.value === t)?.unit ?? "";
const tone = (s: ClaimStatus) =>
  s === "APPROVED" ? "success" : s === "PENDING" ? "primary" : "neutral";

export default function SubmitActivityPage() {
  const { can } = usePermissions();
  const qc = useQueryClient();
  const [type, setType] = useState<RecordableType>("TREES_PLANTED");
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const allowed = can("impact:log");
  const { data: mine } = useQuery({
    queryKey: ["impact", "claims", "mine"],
    queryFn: async () => (await impactApi.myClaims()).items,
    enabled: allowed,
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <Link href="/dashboard" className="mt-4 inline-block text-sm font-medium underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const amount = Number(value);
  const valid = Number.isFinite(amount) && amount > 0 && amount <= 10000;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      await impactApi.submitClaim({
        type,
        value: amount,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success("Submitted. It will count once an admin approves it.");
      setValue("");
      setNotes("");
      await qc.invalidateQueries({ queryKey: ["impact", "claims"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      console.error("Submit activity error:", err);
      toast.error(err instanceof ApiError ? err.message : "Could not submit your activity.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6">
      <Link
        href="/impact"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> My impact
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Submit my activity</h1>
      <p className="mb-6 mt-1 text-sm text-[var(--fg-muted)]">
        Tell us what you did. An admin checks it, and once approved it is added to your impact
        and the club totals.
      </p>

      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">
          What did you do?
          <select
            value={type}
            onChange={(e) => setType(e.target.value as RecordableType)}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2.5 text-base"
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <Input
          label={`How many (${unitOf(type)})?`}
          type="number"
          inputMode="decimal"
          min={0.1}
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />

        <label className="block text-sm font-medium">
          Details (where and when)
          <textarea
            rows={3}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Planted 20 seedlings along the river with the Saturday team"
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2.5 text-base"
          />
        </label>

        <Button type="submit" size="lg" fullWidth loading={busy} disabled={!valid || busy}>
          Submit for approval
        </Button>
      </form>

      {mine && mine.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-base font-semibold">My submissions</h2>
          <ul className="space-y-2">
            {mine.map((c) => (
              <li
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {c.value} {unitOf(c.type)} · {label(c.type)}
                  </p>
                  {c.status === "REJECTED" && c.reviewNote && (
                    <p className="text-xs text-[var(--fg-subtle)]">Reason: {c.reviewNote}</p>
                  )}
                </div>
                <Badge tone={tone(c.status)}>{c.status.toLowerCase()}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
