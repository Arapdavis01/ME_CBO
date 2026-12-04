"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { financeApi } from "@/lib/api/finance.api";
import { categoryLabel, dayLabel, todayKe } from "@/lib/finance/labels";
import { downloadCsv } from "@/lib/finance/csv";
import { formatKes } from "@/lib/format";
import { siteConfig } from "@/config/site";

type Preset = "month" | "lastmonth" | "year" | "custom";

function range(p: Preset, from: string, to: string): { from: string; to: string } {
  const now = new Date(Date.now() + 3 * 3600 * 1000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (p === "month") return { from: iso(new Date(Date.UTC(y, m, 1))), to: todayKe() };
  if (p === "lastmonth") return { from: iso(new Date(Date.UTC(y, m - 1, 1))), to: iso(new Date(Date.UTC(y, m, 0))) };
  if (p === "year") return { from: `${y}-01-01`, to: todayKe() };
  return { from, to };
}

function Page() {
  const [preset, setPreset] = useState<Preset>("month");
  const [cFrom, setCFrom] = useState("");
  const [cTo, setCTo] = useState("");
  const r = range(preset, cFrom, cTo);
  const ready = !!r.from && !!r.to;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["finance", "report", r.from, r.to],
    queryFn: () => financeApi.entries({ from: r.from, to: r.to, limit: 2000 }),
    enabled: ready,
  });

  const rep = useMemo(() => {
    const items = data?.items ?? [];
    const income = items.filter((e) => e.kind === "INCOME" && e.status === "RECORDED");
    const spent = items.filter((e) => e.kind === "EXPENSE" && e.status === "APPROVED");
    const pending = items.filter((e) => e.kind === "EXPENSE" && e.status === "PENDING");
    const group = (rows: typeof items) => {
      const m = new Map<string, number>();
      for (const e of rows) m.set(e.category, (m.get(e.category) ?? 0) + e.amountKes);
      return [...m].map(([category, amountKes]) => ({ category, amountKes })).sort((a, b) => b.amountKes - a.amountKes);
    };
    const sum = (rows: typeof items) => rows.reduce((a, e) => a + e.amountKes, 0);
    return {
      totalIn: sum(income),
      totalOut: sum(spent),
      pendingOut: sum(pending),
      pendingCount: pending.length,
      inRows: group(income),
      outRows: group(spent),
      counted: [...income, ...spent].sort((a, b) => a.entryDate.localeCompare(b.entryDate)),
      truncated: (data?.total ?? 0) > items.length,
    };
  }, [data]);

  const field = "min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-[16px] text-[var(--fg)] focus-ring";

  const Table = ({ title, rows, total }: { title: string; rows: { category: string; amountKes: number }[]; total: number }) => (
    <section>
      <h2 className="text-lg font-semibold text-[var(--fg)]">{title}</h2>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {rows.length === 0 && <tr><td className="py-2 text-[var(--fg-muted)]">None in this period.</td></tr>}
          {rows.map((x) => (
            <tr key={x.category} className="border-b border-[var(--border)]">
              <td className="py-2 text-[var(--fg)]">{categoryLabel(x.category)}</td>
              <td className="py-2 text-right font-medium text-[var(--fg)]">{formatKes(x.amountKes)}</td>
            </tr>
          ))}
          <tr>
            <td className="py-2 font-bold text-[var(--fg)]">Total</td>
            <td className="py-2 text-right font-bold text-[var(--fg)]">{formatKes(total)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );

  return (
    <div className="container-mobile py-5 sm:py-8">
      <div className="no-print">
        <h1 className="text-[var(--fg)]">Reports</h1>
        <p className="text-sm text-[var(--fg-muted)]">A statement of income and spending for any period. Print it or download it for the General Assembly or an audit.</p>
        <div className="mt-4"><FinanceTabs /></div>

        <div className="mb-5 flex flex-wrap items-center gap-2">
          <select aria-label="Period" className={field} value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
            <option value="month">This month</option>
            <option value="lastmonth">Last month</option>
            <option value="year">This year so far</option>
            <option value="custom">Choose dates…</option>
          </select>
          {preset === "custom" && (
            <>
              <input aria-label="From" type="date" className={field} value={cFrom} onChange={(e) => setCFrom(e.target.value)} />
              <input aria-label="To" type="date" className={field} value={cTo} max={todayKe()} onChange={(e) => setCTo(e.target.value)} />
            </>
          )}
          <Button variant="secondary" onClick={() => window.print()} disabled={!data}><Printer className="mr-1.5 h-4 w-4" aria-hidden /> Print</Button>
          <Button variant="secondary" onClick={() => downloadCsv(`statement-${r.from}-to-${r.to}.csv`, rep.counted)} disabled={!data}><Download className="mr-1.5 h-4 w-4" aria-hidden /> Download CSV</Button>
        </div>
      </div>

      {!ready ? (
        <p className="text-[var(--fg-muted)]">Choose the start and end dates.</p>
      ) : isLoading ? (
        <Skeleton className="h-80" />
      ) : isError ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load the report.</p>
      ) : (
        <article className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 print:border-0 print:p-0">
          <header>
            <p className="text-sm font-semibold uppercase tracking-wide text-[var(--fg-muted)]">{siteConfig.fullName}</p>
            <h2 className="text-2xl font-bold text-[var(--fg)]">Statement of income and spending</h2>
            <p className="text-sm text-[var(--fg-muted)]">{dayLabel(r.from)} to {dayLabel(r.to)}</p>
          </header>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-green-50 p-4"><p className="text-xs font-semibold uppercase text-green-800">Income</p><p className="text-2xl font-bold text-green-900">{formatKes(rep.totalIn)}</p></div>
            <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-semibold uppercase text-amber-800">Spent</p><p className="text-2xl font-bold text-amber-900">{formatKes(rep.totalOut)}</p></div>
            <div className="rounded-xl bg-[var(--bg-muted)] p-4"><p className="text-xs font-semibold uppercase text-[var(--fg-muted)]">Surplus / (deficit)</p><p className="text-2xl font-bold text-[var(--fg)]">{formatKes(rep.totalIn - rep.totalOut)}</p></div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Table title="Income" rows={rep.inRows} total={rep.totalIn} />
            <Table title="Spending" rows={rep.outRows} total={rep.totalOut} />
          </div>

          {rep.pendingCount > 0 && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {rep.pendingCount} {rep.pendingCount === 1 ? "expense" : "expenses"} ({formatKes(rep.pendingOut)}) still wait for approval and are not counted above.
            </p>
          )}
          {rep.truncated && <p className="text-sm text-red-700">This period has more than 2,000 entries. Choose a shorter period for a complete statement.</p>}

          <footer className="grid grid-cols-3 gap-6 pt-8 text-xs text-[var(--fg-muted)] print:pt-16">
            {["Treasurer", "Chairperson", "Secretary"].map((r2) => (
              <div key={r2} className="border-t border-[var(--fg-muted)] pt-1">{r2} (signature and date)</div>
            ))}
          </footer>
        </article>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
