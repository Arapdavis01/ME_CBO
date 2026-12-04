"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/finance", label: "Overview" },
  { href: "/finance/income", label: "Income" },
  { href: "/finance/expenses", label: "Expenses" },
  { href: "/finance/members", label: "Member fees" },
  { href: "/finance/budget", label: "Budget" },
  { href: "/finance/reports", label: "Reports" },
  { href: "/finance/online", label: "Online payments" },
];

export function FinanceTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Finance sections" className="no-print -mx-4 mb-5 overflow-x-auto px-4 scrollbar-none">
      <ul className="flex gap-2">
        {tabs.map((t) => {
          const active = t.href === "/finance" ? path === "/finance" : path.startsWith(t.href);
          return (
            <li key={t.href} className="shrink-0">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-medium transition-colors focus-ring",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
