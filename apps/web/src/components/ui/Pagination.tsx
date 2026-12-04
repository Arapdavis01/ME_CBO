"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Previous / Next control for long lists. Shows nothing when there is only one page.
 * `total` is optional and only used for the "Showing x–y of z" line.
 */
export function Pagination({
  page,
  pages,
  total,
  pageSize,
  onChange,
  className,
}: {
  page: number;
  pages: number;
  total?: number;
  pageSize?: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  if (pages <= 1) return null;

  const go = (p: number) => {
    onChange(Math.min(Math.max(1, p), pages));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // a short row of page numbers: 1 … 4 5 [6] 7 8 … 20
  const nums: (number | "gap")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "gap") nums.push("gap");
  }

  const btn =
    "inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-md)] border px-3 text-sm font-medium focus-ring disabled:pointer-events-none disabled:opacity-40";

  const from = total && pageSize ? (page - 1) * pageSize + 1 : null;
  const to = total && pageSize ? Math.min(page * pageSize, total) : null;

  return (
    <nav aria-label="Pages" className={cn("no-print mt-5 flex flex-col items-center gap-2", className)}>
      {from !== null && to !== null && total !== undefined && (
        <p className="text-xs text-[var(--fg-muted)]">
          Showing {from}–{to} of {total}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" className={cn(btn, "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]")} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" aria-hidden /> <span className="ml-1 hidden sm:inline">Previous</span>
        </button>
        <span className="sm:hidden px-2 text-sm text-[var(--fg-muted)]">Page {page} of {pages}</span>
        <span className="hidden items-center gap-1.5 sm:flex">
          {nums.map((n, i) =>
            n === "gap" ? (
              <span key={`g${i}`} className="px-1 text-[var(--fg-muted)]" aria-hidden>…</span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => go(n)}
                aria-current={n === page ? "page" : undefined}
                className={cn(btn, n === page ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]" : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]")}
              >
                {n}
              </button>
            ),
          )}
        </span>
        <button type="button" className={cn(btn, "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]")} disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Next page">
          <span className="mr-1 hidden sm:inline">Next</span> <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </nav>
  );
}

/** For lists that are already fully loaded in the browser: cut one page out of them. */
export function slicePage<T>(items: T[], page: number, pageSize: number) {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  return { items: items.slice((p - 1) * pageSize, p * pageSize), page: p, pages, total: items.length };
}
