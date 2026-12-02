"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { QrScanner } from "@/components/events/QrScanner";
import { eventsApi } from "@/lib/api/events.api";
import { ApiError } from "@/lib/api/client";

/** A scanned QR holds a link like .../check-in/ID?code=MECBO-2026-AB12; accept that or a bare code. */
function extractCode(text: string): string {
  const t = text.trim();
  try {
    const c = new URL(t).searchParams.get("code");
    if (c) return c.toUpperCase();
  } catch {
    /* not a URL */
  }
  return t.toUpperCase();
}

export function QrCheckinScanner({ eventId }: { eventId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const autoTried = useRef(false);

  const submit = useCallback(
    async (raw: string) => {
      const value = extractCode(raw);
      if (!value) return;
      setLoading(true);
      try {
        const res = await eventsApi.checkin(eventId, value);
        setDone(res.alreadyCheckedIn ? "You were already checked in." : "You are checked in. Thank you for coming!");
        toast.success(res.alreadyCheckedIn ? "Already checked in earlier." : "Checked in — welcome!");
        setTimeout(() => router.replace(`/events/${eventId}`), 2500);
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Check-in failed");
      } finally {
        setLoading(false);
      }
    },
    [eventId, router],
  );

  useEffect(() => {
    const c = params.get("code");
    if (c && !autoTried.current) {
      autoTried.current = true;
      setCode(c.toUpperCase());
      void submit(c);
    }
  }, [params, submit]);

  if (done) {
    return (
      <div role="status" className="py-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--primary)]" aria-hidden />
        <p className="mt-3 font-medium text-[var(--fg)]">{done}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <QrScanner
        onDetected={(text) => {
          setCode(extractCode(text));
          void submit(text);
        }}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(code);
        }}
        className="space-y-4"
      >
        <Input
          label="Or type the event check-in code"
          placeholder="MECBO-2026-AB12"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
        <Button type="submit" size="lg" fullWidth loading={loading} disabled={!code.trim() || loading}>
          Check in
        </Button>
      </form>
    </div>
  );
}
