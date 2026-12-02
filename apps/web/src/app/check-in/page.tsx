"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Logo } from "@/components/ui/Logo";
import { QrScanner } from "@/components/events/QrScanner";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

/** Public "Scan to check in" hub: members and guests both start here. */
export default function CheckInHubPage() {
  const router = useRouter();
  const [link, setLink] = useState("");

  // The QR holds a link to /check-in/<event>?code=…; follow it inside this site only.
  const open = (text: string) => {
    try {
      const u = new URL(text.trim(), window.location.origin);
      if (u.origin === window.location.origin && u.pathname.startsWith("/check-in/")) {
        router.push(u.pathname + u.search);
        return;
      }
    } catch {
      /* fall through */
    }
    toast.error("That is not an ME_CBO check-in code.");
  };

  return (
    <main className="flex min-h-screen flex-col items-center bg-[var(--bg)] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center"><Logo height={72} href="/" priority /></div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-[var(--fg)]">Event check-in</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Scan the QR code on the event poster. Members and visitors can both check in.
          </p>
          <div className="mt-4"><QrScanner onDetected={open} /></div>

          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => { e.preventDefault(); if (link.trim()) open(link); }}
          >
            <Input
              label="Or paste the check-in link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://…/check-in/…"
            />
            <Button type="submit" variant="outline" fullWidth disabled={!link.trim()}>Open</Button>
          </form>
        </div>
        <p className="text-center text-sm">
          <Link href="/dashboard" className="font-medium text-[var(--primary)] hover:underline">Back to the app</Link>
        </p>
      </div>
    </main>
  );
}
