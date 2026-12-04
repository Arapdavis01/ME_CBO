import { api } from "./client";
import type {
  BudgetLine,
  EntryList,
  FinanceConfig,
  FinanceEntry,
  FinanceSummary,
  MemberPayment,
  NewEntry,
  OnlinePaymentsStatus,
} from "@/types/finance";

export type EntryFilters = {
  kind?: "INCOME" | "EXPENSE";
  status?: string;
  category?: string;
  memberId?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  limit?: number;
};

const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const financeApi = {
  config: () => api.get<FinanceConfig>("/finance/config"),
  summary: () => api.get<{ summary: FinanceSummary }>("/finance/summary"),

  entries: (f: EntryFilters = {}) => api.get<EntryList>(`/finance/entries${qs(f)}`),
  create: (v: NewEntry) => api.post<FinanceEntry>("/finance/entries", v),
  approve: (id: string) => api.post<FinanceEntry>(`/finance/entries/${id}/approve`),
  reject: (id: string, reason: string) => api.post<FinanceEntry>(`/finance/entries/${id}/reject`, { reason }),
  voidEntry: (id: string, reason: string) => api.post<FinanceEntry>(`/finance/entries/${id}/void`, { reason }),

  members: (year?: number) => api.get<{ year: number; fees: FinanceConfig["fees"]; members: MemberPayment[] }>(`/finance/members${qs({ year })}`),

  budget: (year?: number) => api.get<{ year: number; income: BudgetLine[]; expenses: BudgetLine[] }>(`/finance/budget${qs({ year })}`),
  setBudget: (v: { year: number; kind: "INCOME" | "EXPENSE"; category: string; amountKes: number }) =>
    api.post<{ year: number; income: BudgetLine[]; expenses: BudgetLine[] }>("/finance/budget", v),

  online: () => api.get<OnlinePaymentsStatus>("/finance/online-payments"),
};
