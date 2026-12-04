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
          <h1 className="text-[var(--fg)]">Income</h1>
          <p className="text-sm text-[var(--fg-muted)]">Donations, member fees, grants and other money received.</p>
        </div>
        {can("finance:manage") && !open && (
          <Button onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" aria-hidden /> Record income</Button>
        )}
      </div>
      <div className="mt-4"><FinanceTabs /></div>
      {open && <div className="mb-5"><EntryForm kind="INCOME" onClose={() => setOpen(false)} /></div>}
      <EntryListView kind="INCOME" />
    </div>
  );
}

export default function IncomePage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
