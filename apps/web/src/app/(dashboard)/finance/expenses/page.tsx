"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { EntryForm } from "@/components/finance/EntryForm";
import { EntryListView } from "@/components/finance/EntryListView";
import { Button } from "@/components/ui/Button";
import { usePermissions } from "@/hooks/usePermissions";

function Page() {
  const { can } = usePermissions();
  const [open, setOpen] = useState(false);
  return (
    <div className="container-mobile py-5 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[var(--fg)]">Expenses</h1>
          <p className="text-sm text-[var(--fg-muted)]">Money spent by the CBO. Another officer must approve each expense before it counts.</p>
        </div>
        {can("finance:manage") && !open && (
          <Button onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" aria-hidden /> Record expense</Button>
        )}
      </div>
      <div className="mt-4"><FinanceTabs /></div>
      {open && <div className="mb-5"><EntryForm kind="EXPENSE" onClose={() => setOpen(false)} /></div>}
      <EntryListView kind="EXPENSE" />
    </div>
  );
}

export default function ExpensesPage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
