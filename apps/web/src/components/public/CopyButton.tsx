"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      /* clipboard blocked: the number is still on screen to type */
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--fg)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] focus-ring"
    >
      {done ? <Check className="h-4 w-4 text-[var(--primary)]" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}
