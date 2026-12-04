"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { EntryForm } from "@/components/finance/EntryForm";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMemberPayments } from "@/hooks/useFinance";
import { usePermissions } from "@/hooks/usePermissions";
import { formatKes } from "@/lib/format";

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
      {ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />} {label}
    </span>
  );
}

function Page() {
  const { can } = usePermissions();
  const [year, setYear] = useState(new Date().getFullYear());
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "owing">("all");
  const [form, setForm] = useState<{ memberId: string; category: string } | null>(null);
  const { data, isLoading, isError } = useMemberPayments(year);

  const rows = useMemo(() => {
    let r = data?.members ?? [];
    if (q.trim()) r = r.filter((m) => m.fullName.toLowerCase().includes(q.trim().toLowerCase()));
    if (filter === "owing") r = r.filter((m) => !m.registrationOk || !m.subscriptionOk);
    return r;
  }, [data, q, filter]);

  const paidAll = (data?.members ?? []).filter((m) => m.registrationOk && m.subscriptionOk).length;
  const field = "min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-[16px] text-[var(--fg)] focus-ring";

  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Member fees</h1>
      <p className="text-sm text-[var(--fg-muted)]">
        {data ? <>Registration {formatKes(data.fees.registrationKes)} (once) and annual subscription {formatKes(data.fees.annualKes)}, as set in the Constitution.</> : "Who has paid their registration and yearly subscription."}
      </p>
      <div className="mt-4"><FinanceTabs /></div>

      {form && (
        <div className="mb-5">
          <EntryForm kind="INCOME" presetMemberId={form.memberId} presetCategory={form.category} onClose={() => setForm(null)} />
        </div>
      )}

      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <label className="relative sm:col-span-2">
          <span className="sr-only">Search member</span>
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--fg-subtle)]" aria-hidden />
          <input className={`${field} w-full pl-9`} placeholder="Search a member" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select aria-label="Year" className={field} value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {[0, 1, 2, 3].map((i) => { const y = new Date().getFullYear() - i; return <option key={y} value={y}>Subscription {y}</option>; })}
        </select>
        <select aria-label="Show" className={field} value={filter} onChange={(e) => setFilter(e.target.value as "all" | "owing")}>
          <option value="all">All members</option>
          <option value="owing">Not fully paid</option>
        </select>
      </div>

      {data && <p className="mb-3 text-sm text-[var(--fg-muted)]">{paidAll} of {data.members.length} members are fully paid for {year}.</p>}

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : isError ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load members.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-[var(--fg-muted)]">No members to show.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((m) => (
            <li key={m.id} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[var(--fg)]">{m.fullName}</p>
                  <p className="text-xs text-[var(--fg-muted)]">{m.phone ?? "No phone"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Chip ok={m.registrationOk} label={`Registration ${m.registrationOk ? "paid" : m.registrationPaidKes ? formatKes(m.registrationPaidKes) : "due"}`} />
                  <Chip ok={m.subscriptionOk} label={`${year} subscription ${m.subscriptionOk ? "paid" : m.subscriptionPaidKes ? formatKes(m.subscriptionPaidKes) : "due"}`} />
                </div>
              </div>
              {can("finance:manage") && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {!m.registrationOk && (
                    <button type="button" onClick={() => setForm({ memberId: m.id, category: "REGISTRATION_FEE" })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--bg-muted)]">
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Registration fee
                    </button>
                  )}
                  {!m.subscriptionOk && (
                    <button type="button" onClick={() => setForm({ memberId: m.id, category: "ANNUAL_SUBSCRIPTION" })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--bg-muted)]">
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Subscription
                    </button>
                  )}
                  <button type="button" onClick={() => setForm({ memberId: m.id, category: "MEMBER_CONTRIBUTION" })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]">
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Other contribution
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function MemberFeesPage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
