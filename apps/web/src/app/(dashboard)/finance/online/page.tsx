"use client";

import { CheckCircle2, Circle, Clock, Smartphone } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { useOnlinePayments } from "@/hooks/useFinance";
import { defaultDonate } from "@/config/content";

const KEY_LABELS: Record<string, string> = {
  MPESA_CONSUMER_KEY: "Consumer key (from Safaricom Daraja)",
  MPESA_CONSUMER_SECRET: "Consumer secret (from Safaricom Daraja)",
  MPESA_SHORTCODE: "Paybill / shortcode",
  MPESA_PASSKEY: "STK push passkey",
  MPESA_CALLBACK_URL: "Callback address (where M-Pesa reports payments)",
};

function Page() {
  const { data, isLoading } = useOnlinePayments();
  const field = "min-h-[48px] w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-muted)] px-3.5 text-[16px] text-[var(--fg-muted)]";

  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Online payments</h1>
      <p className="text-sm text-[var(--fg-muted)]">Ask a member or donor to pay straight from their phone (M-Pesa STK push).</p>
      <div className="mt-4"><FinanceTabs /></div>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div className="text-sm">
          <p className="font-bold">Not active yet</p>
          <p>{data?.message ?? "Waiting for the official Safaricom / KCB keys."} Until then, record Paybill payments by hand under Income. Nothing on this page sends money or messages.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-label="Payment request preview" className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--fg)]"><Smartphone className="h-5 w-5" aria-hidden /> Send a payment request</h2>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">This is how it will look when it is switched on.</p>
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="o-phone" className="mb-1.5 block text-sm font-medium text-[var(--fg)]">Phone number (M-Pesa)</label>
              <input id="o-phone" disabled placeholder="0712 345 678" className={field} />
            </div>
            <div>
              <label htmlFor="o-amt" className="mb-1.5 block text-sm font-medium text-[var(--fg)]">Amount (KSh)</label>
              <input id="o-amt" disabled placeholder="1500" className={field} />
            </div>
            <div>
              <label htmlFor="o-acc" className="mb-1.5 block text-sm font-medium text-[var(--fg)]">Paybill and account</label>
              <input id="o-acc" disabled value={`${defaultDonate.paybill} · ${defaultDonate.account}`} readOnly className={field} />
            </div>
            <button type="button" disabled className="min-h-[48px] w-full cursor-not-allowed rounded-xl bg-[var(--bg-muted)] font-bold text-[var(--fg-muted)]">
              Send request (coming soon)
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-[var(--fg)]">What is needed to switch it on</h2>
          {isLoading || !data ? (
            <Skeleton className="mt-3 h-40" />
          ) : (
            <>
              <ul className="mt-3 space-y-2">
                {Object.entries(data.keys).map(([k, ok]) => (
                  <li key={k} className="flex items-start gap-2 text-sm">
                    {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-subtle)]" aria-hidden />}
                    <span className="text-[var(--fg)]">{KEY_LABELS[k] ?? k} <code className="ml-1 rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-xs">{k}</code> <span className="text-[var(--fg-muted)]">{ok ? "set" : "not set"}</span></span>
                  </li>
                ))}
              </ul>
              <ol className="mt-5 list-decimal space-y-1.5 pl-5 text-sm text-[var(--fg-muted)]">
                <li>Get the official Daraja keys for the CBO's Paybill from Safaricom (through KCB).</li>
                <li>Add them in Render as the variables listed above.</li>
                <li>Ask the developer to switch on the payment code and test it with a small amount.</li>
                <li>Payments will then be recorded in Income automatically, with the M-Pesa code.</li>
              </ol>
              <p className="mt-4 text-xs text-[var(--fg-subtle)]">Never share these keys in chat or email. Keep them only in Render.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function OnlinePaymentsPage() {
  return (
    <AuthGuard permission="finance:read">
      <Page />
    </AuthGuard>
  );
}
