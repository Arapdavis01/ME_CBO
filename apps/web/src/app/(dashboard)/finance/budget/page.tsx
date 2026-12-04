"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useBudget, useSetBudget } from "@/hooks/useFinance";
import { usePermissions } from "@/hooks/usePermissions";
import { categoryLabel } from "@/lib/finance/labels";
import { formatKes } from "@/lib/format";
import type { BudgetLine } from "@/types/finance";

function Section({ title, lines, year, kind }: { title: string; lines: BudgetLine[]; year: number; kind: "INCOME" | "EXPENSE" }) {
  const { can } = usePermissions();
  const set = useSetBudget();
  const [vals, setVals] = useState<Record<string, string>>({});

  useEffect(() => {
    setVals(Object.fromEntries(lines.map((l) => [l.category, l.budgetKes ? String(l.budgetKes) : ""])));
  }, [lines]);

  const totalBudget = lines.reduce((a, l) => a + l.budgetKes, 0);
  const totalActual = lines.reduce((a, l) => a + l.actualKes, 0);

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-[var(--fg)]">{title}</h2>
        <p className="text-sm text-[var(--fg-muted)]">Plan {formatKes(totalBudget)} · Actual {formatKes(totalActual)}</p>
      </div>
      <ul className="mt-4 space-y-4">
        {lines.map((l) => {
          const pct = l.budgetKes > 0 ? Math.round((l.actualKes / l.budgetKes) * 100) : null;
          const over = kind === "EXPENSE" && pct !== null && pct > 100;
          const dirty = (vals[l.category] ?? "") !== (l.budgetKes ? String(l.budgetKes) : "");
          return (
            <li key={l.category}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={`b-${kind}-${l.category}`} className="text-sm font-medium text-[var(--fg)]">{categoryLabel(l.category)}</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`b-${kind}-${l.category}`}
                    inputMode="numeric"
                    disabled={!can("finance:manage")}
                    placeholder="Budget"
                    value={vals[l.category] ?? ""}
                    onChange={(e) => setVals({ ...vals, [l.category]: e.target.value.replace(/[^\d]/g, "") })}
                    className="min-h-[40px] w-32 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-right text-[16px] text-[var(--fg)] focus-ring"
                  />
                  {can("finance:manage") && (
                    <Button size="sm" variant="secondary" disabled={!dirty} loading={set.isPending} onClick={() => set.mutate({ year, kind, category: l.category, amountKes: Number(vals[l.category] || 0) })}>
                      Save
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[var(--bg-muted)]" aria-hidden>
                <div className={`h-2 rounded-full ${over ? "bg-red-600" : kind === "INCOME" ? "bg-green-600" : "bg-amber-500"}`} style={{ width: `${Math.min(100, pct ?? (l.actualKes ? 100 : 0))}%` }} />
              </div>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {kind === "INCOME" ? "Received" : "Spent"} {formatKes(l.actualKes)}{pct !== null ? ` · ${pct}% of plan` : l.actualKes ? " · no plan set" : ""}{over ? " · over budget" : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Page() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, isLoading, isError } = useBudget(year);
  return (
    <div className="container-mobile py-5 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[var(--fg)]">Budget</h1>
          <p className="text-sm text-[var(--fg-muted)]">The yearly plan against what really happened. The General Assembly approves the annual budget.</p>
        </div>
        <select aria-label="Year" className="min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-[16px] text-[var(--fg)]" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {[-1, 0, 1, 2].map((i) => { const y = new Date().getFullYear() + i; return <option key={y} value={y}>{y}</option>; })}
        </select>
      </div>
      <div className="mt-4"><FinanceTabs /></div>
      {isLoading ? (
        <Skeleton className="h-80" />
      ) : isError || !data ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load the budget.</p>
      ) : (
        <div className="space-y-5">
          <Section title="Expected income" lines={data.income} year={year} kind="INCOME" />
          <Section title="Planned spending" lines={data.expenses} year={year} kind="EXPENSE" />
        </div>
      )}
    </div>
  );
}

export default function BudgetPage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
