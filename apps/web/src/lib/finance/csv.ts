import type { FinanceEntry } from "@/types/finance";
import { categoryLabel, methodLabel } from "./labels";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // stop spreadsheet formulas from running
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function downloadCsv(filename: string, rows: FinanceEntry[]) {
  const head = ["Date", "Type", "Category", "Amount (KSh)", "Party", "Method", "Reference", "Status", "Recorded by", "Reviewed by", "Note"];
  const lines = rows.map((e) =>
    [
      e.entryDate,
      e.kind === "INCOME" ? "Income" : "Expense",
      categoryLabel(e.category) + (e.periodYear ? ` ${e.periodYear}` : ""),
      e.amountKes,
      e.party,
      methodLabel(e.method),
      e.reference,
      e.status,
      e.createdByName,
      e.reviewedByName,
      e.note,
    ]
      .map(cell)
      .join(","),
  );
  const blob = new Blob(["﻿" + [head.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
