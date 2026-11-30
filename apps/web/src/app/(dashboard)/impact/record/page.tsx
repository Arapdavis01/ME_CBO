"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Check, Search, ShieldAlert } from "lucide-react";
import { impactApi, type MemberOption, type RecordableType } from "@/lib/api/impact.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const TYPES: { value: RecordableType; label: string; unit: string }[] = [
  { value: "TREES_PLANTED", label: "Trees planted", unit: "trees" },
  { value: "WASTE_COLLECTED", label: "Waste collected", unit: "kg" },
  { value: "HOURS_VOLUNTEERED", label: "Volunteer hours", unit: "hours" },
  { value: "EVENT_ATTENDED", label: "Event attended", unit: "events" },
];

export default function RecordImpactPage() {
  const { can } = usePermissions();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [member, setMember] = useState<MemberOption | null>(null);
  const [type, setType] = useState<RecordableType>("TREES_PLANTED");
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const allowed = can("impact:record");
  const { data: options, isFetching } = useQuery({
    queryKey: ["impact", "members", search],
    queryFn: async () => (await impactApi.members(search.trim())).items,
    enabled: allowed && !member,
    staleTime: 30_000,
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Only administrators and field officers can record impact for members.
        </p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm font-medium underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const unit = TYPES.find((t) => t.value === type)?.unit ?? "";
  const amount = Number(value);
  const valid = member && Number.isFinite(amount) && amount > 0 && amount <= 100000;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member || !valid) return;
    setBusy(true);
    try {
      const res = await impactApi.record({
        userId: member.id,
        type,
        value: amount,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success(
        `Recorded ${amount} ${unit} for ${res.memberName}.` +
          (res.newBadges.length ? " They earned a new badge!" : ""),
      );
      setValue("");
      setNotes("");
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      await qc.invalidateQueries({ queryKey: ["impact"] });
    } catch (err) {
      console.error("Record impact error:", err);
      toast.error(err instanceof ApiError ? err.message : "Could not record the impact.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Dashboard
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Record impact</h1>
      <p className="mb-6 mt-1 text-sm text-[var(--fg-muted)]">
        Add trees planted, waste collected, volunteer hours or events attended for a member. It
        appears on their dashboard straight away.
      </p>

      <form onSubmit={submit} className="space-y-4">
        {/* ---- Member ---- */}
        <div>
          <p className="text-sm font-medium">Member</p>
          {member ? (
            <div className="mt-1 flex items-center justify-between rounded-lg border p-3">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Check className="h-4 w-4 text-[var(--primary)]" aria-hidden />
                {member.fullName}
              </span>
              <Button type="button" size="sm" variant="outline" onClick={() => setMember(null)}>
                Change
              </Button>
            </div>
          ) : (
            <>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]"
                  aria-hidden
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name…"
                  className="w-full min-h-[44px] rounded-lg border bg-transparent py-2.5 pl-10 pr-3 text-base"
                />
              </div>
              <ul className="mt-2 max-h-56 divide-y overflow-y-auto rounded-lg border">
                {isFetching && !options ? (
                  <li className="p-3 text-sm text-[var(--fg-muted)]">Searching…</li>
                ) : options && options.length > 0 ? (
                  options.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => setMember(m)}
                        className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-[var(--bg-muted)]"
                      >
                        <span className="font-medium">{m.fullName}</span>
                        <span className="text-xs text-[var(--fg-subtle)]">{m.location ?? ""}</span>
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="p-3 text-sm text-[var(--fg-muted)]">No members found.</li>
                )}
              </ul>
            </>
          )}
        </div>

        {/* ---- What ---- */}
        <label className="block text-sm font-medium">
          What was done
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
          label={`Amount (${unit})`}
          type="number"
          inputMode="decimal"
          min={0.1}
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />

        <label className="block text-sm font-medium">
          Notes (optional)
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2.5 text-base"
          />
        </label>

        <Button type="submit" size="lg" fullWidth loading={busy} disabled={!valid || busy}>
          Record impact
        </Button>
      </form>
    </div>
  );
}
