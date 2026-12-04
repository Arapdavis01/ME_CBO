"use client";

import { promptDialog } from "@/components/ui/dialogs";
import { useState } from "react";
import { Ban, Check, Download, Search, X } from "lucide-react";
import { useApproveEntry, useEntries, useFinanceConfig, useRejectEntry, useVoidEntry } from "@/hooks/useFinance";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import { financeApi } from "@/lib/api/finance.api";
import { categoryLabel, dayLabel, methodLabel } from "@/lib/finance/labels";
import { downloadCsv } from "@/lib/finance/csv";
import { formatKes } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import type { FinanceEntry, FinanceKind } from "@/types/finance";

const field =
  "min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-[16px] text-[var(--fg)] focus-ring";

export function EntryListView({ kind }: { kind: FinanceKind }) {
  const { can } = usePermissions();
  const { user } = useAuth();
  const { data: cfg } = useFinanceConfig();
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const filters = { kind, status: status || undefined, category: category || undefined, q: q || undefined, from: from || undefined, to: to || undefined, page, limit: 25 };
  const { data, isLoading, isError } = useEntries(filters);

  const approve = useApproveEntry();
  const reject = useRejectEntry();
  const voidIt = useVoidEntry();
  const busy = approve.isPending || reject.isPending || voidIt.isPending;

  const ask = async (text: string, title: string, confirmLabel: string): Promise<string | null> => {
    const r = await promptDialog(text, { title, confirmLabel, danger: true, required: true, minLength: 3 });
    return r && r.length >= 3 ? r : null;
  };

  const exportCsv = async () => {
    const all = await financeApi.entries({ ...filters, page: 1, limit: 2000 });
    downloadCsv(`${kind.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`, all.items);
  };

  const cats = (kind === "INCOME" ? cfg?.incomeCategories : cfg?.expenseCategories) ?? [];
  const statuses = kind === "INCOME" ? ["RECORDED", "VOIDED"] : ["PENDING", "APPROVED", "REJECTED", "VOIDED"];

  const actions = (e: FinanceEntry) => {
    const out: React.ReactNode[] = [];
    if (can("finance:approve")) {
      if (e.kind === "EXPENSE" && e.status === "PENDING") {
        const mine = e.createdByName && user?.fullName === e.createdByName;
        out.push(
          <button key="a" type="button" disabled={busy || !!mine} title={mine ? "You recorded this, so another officer must approve it" : "Approve"} onClick={() => approve.mutate(e.id)} className="inline-flex items-center gap-1 rounded-lg border border-green-600/40 px-2.5 py-1.5 text-xs font-semibold text-green-700 disabled:opacity-40">
            <Check className="h-3.5 w-3.5" aria-hidden /> Approve
          </button>,
          <button key="r" type="button" disabled={busy || !!mine} onClick={async () => { const r = await ask("Why is this expense rejected?", "Reject expense", "Reject"); if (r) reject.mutate({ id: e.id, reason: r }); }} className="inline-flex items-center gap-1 rounded-lg border border-red-600/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-40">
            <X className="h-3.5 w-3.5" aria-hidden /> Reject
          </button>,
        );
      }
      if (e.status !== "VOIDED" && e.status !== "REJECTED") {
        out.push(
          <button key="v" type="button" disabled={busy} onClick={async () => { const r = await ask("Why is this entry being voided? It stays on record as voided.", "Void entry", "Void"); if (r) voidIt.mutate({ id: e.id, reason: r }); }} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)]">
            <Ban className="h-3.5 w-3.5" aria-hidden /> Void
          </button>,
        );
      }
    }
    return out;
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative sm:col-span-2">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--fg-subtle)]" aria-hidden />
          <input className={`${field} w-full pl-9`} placeholder="Search name, code or note" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </label>
        <select aria-label="Category" className={field} value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
        </select>
        <select aria-label="Status" className={field} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
        </select>
        <input aria-label="From date" type="date" className={field} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <input aria-label="To date" type="date" className={field} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      </div>

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--fg-muted)]">
          <p>{data.total} {data.total === 1 ? "entry" : "entries"} · total (without voided and rejected) <strong className="text-[var(--fg)]">{formatKes(data.sumKes)}</strong></p>
          <Button type="button" size="sm" variant="secondary" onClick={() => void exportCsv()}>
            <Download className="mr-1.5 h-4 w-4" aria-hidden /> Download CSV
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : isError ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load. Check that the finance SQL has been run and the API is updated.</p>
      ) : data!.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-[var(--fg-muted)]">Nothing recorded yet.</p>
      ) : (
        <ul className="space-y-2">
          {data!.items.map((e) => (
            <li key={e.id} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`font-semibold text-[var(--fg)] ${e.status === "VOIDED" ? "line-through opacity-60" : ""}`}>{e.party || "—"}</p>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {categoryLabel(e.category)}{e.periodYear ? ` ${e.periodYear}` : ""} · {dayLabel(e.entryDate)} · {methodLabel(e.method)}{e.reference ? ` · ${e.reference}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-lg font-bold ${e.kind === "INCOME" ? "text-green-700" : "text-[var(--fg)]"} ${e.status === "VOIDED" ? "line-through opacity-60" : ""}`}>
                    {e.kind === "INCOME" ? "+" : "−"}{formatKes(e.amountKes)}
                  </p>
                  <StatusBadge status={e.status} />
                </div>
              </div>
              {e.note && <p className="mt-2 text-sm text-[var(--fg-muted)]">{e.note}</p>}
              <p className="mt-2 text-xs text-[var(--fg-subtle)]">
                Recorded by {e.createdByName || "—"}
                {e.reviewedByName ? ` · ${e.status === "REJECTED" ? "rejected" : "approved"} by ${e.reviewedByName}` : ""}
                {e.reviewNote ? ` (${e.reviewNote})` : ""}
                {e.voidReason ? ` · voided: ${e.voidReason}` : ""}
              </p>
              {actions(e).length > 0 && <div className="mt-3 flex flex-wrap gap-2">{actions(e)}</div>}
            </li>
          ))}
        </ul>
      )}

      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button type="button" size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Newer</Button>
          <span className="text-sm text-[var(--fg-muted)]">Page {data.page} of {data.pages}</span>
          <Button type="button" size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older →</Button>
        </div>
      )}
    </div>
  );
}
