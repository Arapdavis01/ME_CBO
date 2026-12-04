"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { financeApi, type EntryFilters } from "@/lib/api/finance.api";
import { ApiError } from "@/lib/api/client";
import type { NewEntry } from "@/types/finance";

const errMsg = (e: unknown, fb: string) => (e instanceof ApiError ? e.message : fb);

export function useFinanceConfig() {
  return useQuery({ queryKey: ["finance", "config"], queryFn: financeApi.config, staleTime: 5 * 60_000 });
}

export function useFinanceSummary() {
  return useQuery({
    queryKey: ["finance", "summary"],
    queryFn: async () => (await financeApi.summary()).summary,
    staleTime: 30_000,
  });
}

export function useEntries(filters: EntryFilters) {
  return useQuery({
    queryKey: ["finance", "entries", filters],
    queryFn: () => financeApi.entries(filters),
  });
}

export function useMemberPayments(year?: number) {
  return useQuery({ queryKey: ["finance", "members", year], queryFn: () => financeApi.members(year) });
}

export function useBudget(year?: number) {
  return useQuery({ queryKey: ["finance", "budget", year], queryFn: () => financeApi.budget(year) });
}

export function useOnlinePayments() {
  return useQuery({ queryKey: ["finance", "online"], queryFn: financeApi.online, retry: false });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["finance"] });
}

export function useCreateEntry() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: NewEntry) => financeApi.create(v),
    onSuccess: (e) => {
      toast.success(e.kind === "INCOME" ? "Income recorded." : "Expense recorded. It now waits for approval by another officer.");
      void refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not save.")),
  });
}

export function useApproveEntry() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => financeApi.approve(id),
    onSuccess: () => {
      toast.success("Expense approved.");
      void refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not approve.")),
  });
}

export function useRejectEntry() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => financeApi.reject(id, reason),
    onSuccess: () => {
      toast.success("Expense rejected.");
      void refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not reject.")),
  });
}

export function useVoidEntry() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => financeApi.voidEntry(id, reason),
    onSuccess: () => {
      toast.success("Entry voided.");
      void refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not void.")),
  });
}

export function useSetBudget() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: financeApi.setBudget,
    onSuccess: () => {
      toast.success("Budget saved.");
      void refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not save the budget.")),
  });
}
