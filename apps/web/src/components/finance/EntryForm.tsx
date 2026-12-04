"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCreateEntry, useFinanceConfig, useMemberPayments } from "@/hooks/useFinance";
import { categoryLabel, methodLabel, todayKe } from "@/lib/finance/labels";
import type { FinanceKind } from "@/types/finance";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[16px] text-[var(--fg)] focus-ring";
const label = "mb-1.5 block text-sm font-medium text-[var(--fg)]";

export function EntryForm({
  kind,
  onClose,
  presetMemberId,
  presetCategory,
}: {
  kind: FinanceKind;
  onClose: () => void;
  presetMemberId?: string;
  presetCategory?: string;
}) {
  const { data: cfg } = useFinanceConfig();
  const create = useCreateEntry();
  const isIncome = kind === "INCOME";

  const categories = (isIncome ? cfg?.incomeCategories : cfg?.expenseCategories) ?? [];
  const memberCats = cfg?.memberCategories ?? [];

  const [category, setCategory] = useState(presetCategory ?? (isIncome ? "DONATION" : "SEEDLINGS"));
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKe());
  const [method, setMethod] = useState("MPESA");
  const [reference, setReference] = useState("");
  const [party, setParty] = useState("");
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState(presetMemberId ?? "");
  const [memberQ, setMemberQ] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [error, setError] = useState("");
  const sending = useRef(false); // stops a double tap from saving twice

  const needsMember = isIncome && memberCats.includes(category);
  const { data: mdata } = useMemberPayments();
  const members = useMemo(() => {
    const all = mdata?.members ?? [];
    const q = memberQ.trim().toLowerCase();
    return q ? all.filter((m) => m.fullName.toLowerCase().includes(q)) : all;
  }, [mdata, memberQ]);

  // suggest the fee set in the Constitution
  useEffect(() => {
    if (!cfg || amount) return;
    if (category === "REGISTRATION_FEE") setAmount(String(cfg.fees.registrationKes));
    if (category === "ANNUAL_SUBSCRIPTION") setAmount(String(cfg.fees.annualKes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, cfg]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const n = Number(amount);
    if (!Number.isInteger(n) || n < 1) return setError("Enter the amount in whole shillings.");
    if (needsMember && !memberId) return setError("Choose the member who paid.");
    if (!isIncome && !party.trim()) return setError("Say who was paid.");
    if (sending.current) return;
    sending.current = true;
    create.mutate(
      {
        kind,
        category,
        amountKes: n,
        entryDate: date,
        method,
        reference: reference.trim() || undefined,
        party: party.trim() || undefined,
        memberId: needsMember ? memberId : undefined,
        periodYear: category === "ANNUAL_SUBSCRIPTION" ? Number(year) : undefined,
        note: note.trim() || undefined,
      },
      {
        onSuccess: onClose,
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[var(--fg)]">{isIncome ? "Record income" : "Record an expense"}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--bg-muted)]">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="f-cat" className={label}>Category</label>
          <select id="f-cat" className={field} value={category} onChange={(e) => { setCategory(e.target.value); setAmount(""); }}>
            {categories.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="f-amt" className={label}>Amount (KSh)</label>
          <input id="f-amt" inputMode="numeric" className={field} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} placeholder="0" />
        </div>
        <div>
          <label htmlFor="f-date" className={label}>{isIncome ? "Date received" : "Date paid"}</label>
          <input id="f-date" type="date" max={todayKe()} className={field} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="f-method" className={label}>How was it paid?</label>
          <select id="f-method" className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
            {(cfg?.methods ?? ["CASH", "MPESA", "BANK", "OTHER"]).map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}
          </select>
        </div>

        {needsMember ? (
          <div className="sm:col-span-2">
            <label htmlFor="f-mem-q" className={label}>Member</label>
            <input id="f-mem-q" className={cn(field, "mb-2")} value={memberQ} onChange={(e) => setMemberQ(e.target.value)} placeholder="Type a name to search…" />
            <select aria-label="Choose member" className={field} value={memberId} onChange={(e) => setMemberId(e.target.value)} size={Math.min(5, Math.max(2, members.length))}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
            </select>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <label htmlFor="f-party" className={label}>{isIncome ? "Received from (leave empty for anonymous)" : "Paid to"}</label>
            <input id="f-party" className={field} maxLength={120} value={party} onChange={(e) => setParty(e.target.value)} />
          </div>
        )}

        {category === "ANNUAL_SUBSCRIPTION" && (
          <div>
            <label htmlFor="f-year" className={label}>Subscription year</label>
            <input id="f-year" inputMode="numeric" className={field} value={year} onChange={(e) => setYear(e.target.value.replace(/[^\d]/g, "").slice(0, 4))} />
          </div>
        )}

        <div>
          <label htmlFor="f-ref" className={label}>M-Pesa code / receipt no. <span className="font-normal text-[var(--fg-muted)]">(optional)</span></label>
          <input id="f-ref" className={cn(field, "uppercase")} maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="f-note" className={label}>Note <span className="font-normal text-[var(--fg-muted)]">(optional)</span></label>
          <textarea id="f-note" rows={2} maxLength={500} className={field} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>

      {!isIncome && (
        <p className="mt-3 rounded-xl bg-[var(--bg-muted)] px-3 py-2 text-sm text-[var(--fg-muted)]">
          Another officer must approve this expense before it is counted. Nobody approves their own entry.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.isPending}>{isIncome ? "Save income" : "Save expense"}</Button>
      </div>
    </form>
  );
}
