"use client";

import { promptDialog } from "@/components/ui/dialogs";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Plus, Smartphone, Wallet } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { EntryForm } from "@/components/finance/EntryForm";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { ImpactStatCard } from "@/components/impact/ImpactStatCard";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useApproveEntry, useEntries, useFinanceSummary, useRejectEntry } from "@/hooks/useFinance";
import { usePermissions } from "@/hooks/usePermissions";
import { categoryLabel, dayLabel } from "@/lib/finance/labels";
import { formatKes, formatKesShort } from "@/lib/format";
import type { FinanceKind } from "@/types/finance";

const monthName = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-KE", { month: "short", timeZone: "UTC" });

function Breakdown({ title, rows, tone }: { title: string; rows: { category: string; amountKes: number }[]; tone: string }) {
  const max = Math.max(1, ...rows.map((r) => r.amountKes));
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardBody className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--fg-muted)]">Nothing recorded this year yet.</p>
        ) : (
          rows.map((r) => (
            <div key={r.category}>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--fg)]">{categoryLabel(r.category)}</span>
                <span className="font-semibold text-[var(--fg)]">{formatKes(r.amountKes)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-[var(--bg-muted)]">
                <div className={`h-2 rounded-full ${tone}`} style={{ width: `${Math.max(3, (r.amountKes / max) * 100)}%` }} />
              </div>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}

function Overview() {
  const { can } = usePermissions();
  const { data: s, isLoading, isError } = useFinanceSummary();
  const { data: pending } = useEntries({ kind: "EXPENSE", status: "PENDING", limit: 5 });
  const approve = useApproveEntry();
  const reject = useRejectEntry();
  const [form, setForm] = useState<FinanceKind | null>(null);

  const maxMonth = Math.max(1, ...(s?.months.flatMap((m) => [m.income, m.expenses]) ?? [1]));

  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Finance</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">The CBO's money: what came in, what was spent, and what is left. Visible to authorised officers only.</p>

      <div className="mt-4"><FinanceTabs /></div>

      {can("finance:manage") && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button onClick={() => setForm("INCOME")}><Plus className="mr-1 h-4 w-4" aria-hidden /> Record income</Button>
          <Button variant="secondary" onClick={() => setForm("EXPENSE")}><Plus className="mr-1 h-4 w-4" aria-hidden /> Record expense</Button>
        </div>
      )}
      {form && <div className="mb-5"><EntryForm kind={form} onClose={() => setForm(null)} /></div>}

      {isError ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load the finance summary. Run the finance SQL in Supabase and update the API, then refresh.</p>
      ) : isLoading || !s ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ImpactStatCard label="Balance" value={formatKesShort(s.balanceKes)} icon={Wallet} />
            <ImpactStatCard label="Total income" value={formatKesShort(s.totalIncomeKes)} icon={ArrowUpRight} tone="leaf" />
            <ImpactStatCard label="Total spent" value={formatKesShort(s.totalExpensesKes)} icon={ArrowDownRight} tone="earth" />
            <ImpactStatCard label="This month (net)" value={formatKesShort(s.monthIncomeKes - s.monthExpensesKes)} icon={Wallet} tone="sky" hint={`In ${formatKesShort(s.monthIncomeKes)} · Out ${formatKesShort(s.monthExpensesKes)}`} />
          </div>

          {s.pendingExpenseCount > 0 && can("finance:approve") && (
            <Card className="mt-5 border-[var(--warning)]/40">
              <CardHeader className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[var(--warning)]" aria-hidden />
                  {s.pendingExpenseCount} {s.pendingExpenseCount === 1 ? "expense waits" : "expenses wait"} for approval ({formatKes(s.pendingExpensesKes)})
                </CardTitle>
                <Link href="/finance/expenses" className="text-sm font-semibold text-[var(--primary)]">Open</Link>
              </CardHeader>
              <CardBody className="space-y-2">
                {(pending?.items ?? []).map((e) => (
                  <div key={e.id} className="rounded-[var(--radius-md)] border border-[var(--border)] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--fg)]">{e.party}</p>
                        <p className="text-xs text-[var(--fg-subtle)]">{categoryLabel(e.category)} · {dayLabel(e.entryDate)} · by {e.createdByName}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-[var(--fg)]">{formatKes(e.amountKes)}</p>
                        <StatusBadge status={e.status} />
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" loading={approve.isPending} onClick={() => approve.mutate(e.id)}>Approve</Button>
                      <Button size="sm" variant="secondary" onClick={async () => { const r = await promptDialog("Why is this expense rejected?", { title: "Reject expense", confirmLabel: "Reject", danger: true, required: true, minLength: 3 }); if (r && r.length >= 3) reject.mutate({ id: e.id, reason: r }); }}>Reject</Button>
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          <Card className="mt-5">
            <CardHeader><CardTitle>Last 6 months</CardTitle></CardHeader>
            <CardBody>
              <div className="flex items-end gap-2 sm:gap-4" role="img" aria-label="Income and expenses for the last six months">
                {s.months.map((m) => (
                  <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-36 w-full items-end justify-center gap-1">
                      <div className="w-1/2 max-w-[28px] rounded-t bg-green-600" style={{ height: `${(m.income / maxMonth) * 100}%`, minHeight: m.income ? 3 : 0 }} title={`Income ${formatKes(m.income)}`} />
                      <div className="w-1/2 max-w-[28px] rounded-t bg-amber-500" style={{ height: `${(m.expenses / maxMonth) * 100}%`, minHeight: m.expenses ? 3 : 0 }} title={`Spent ${formatKes(m.expenses)}`} />
                    </div>
                    <span className="text-xs text-[var(--fg-muted)]">{monthName(m.month)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex gap-4 text-xs text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-green-600" /> Income</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Spent</span>
              </p>
            </CardBody>
          </Card>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Breakdown title={`Income by type, ${s.year}`} rows={s.incomeByCategory} tone="bg-green-600" />
            <Breakdown title={`Spending by type, ${s.year}`} rows={s.expenseByCategory} tone="bg-amber-500" />
          </div>

          <Link href="/finance/online" className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] p-4 hover:bg-[var(--bg-muted)]">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--bg-muted)]"><Smartphone className="h-5 w-5" aria-hidden /></span>
            <span className="text-sm">
              <strong className="text-[var(--fg)]">Online M-Pesa payments: coming soon.</strong>
              <span className="block text-[var(--fg-muted)]">For now, record Paybill payments by hand. Ready to switch on once the official keys arrive.</span>
            </span>
          </Link>
        </>
      )}
    </div>
  );
}

export default function FinancePage() {
  return (
    <AuthGuard permission="finance:read">
      <Overview />
    </AuthGuard>
  );
}
