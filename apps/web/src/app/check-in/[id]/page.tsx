"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Loader2, MapPin, XCircle } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { api, ApiError } from "@/lib/api/client";
import { eventsApi, type CheckinInfo } from "@/lib/api/events.api";

type Phase = "loading" | "ready" | "working" | "done" | "error";

function CheckInInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const code = (params.get("code") ?? "").toUpperCase();

  const [info, setInfo] = useState<CheckinInfo | null>(null);
  const [member, setMember] = useState<boolean | null>(null); // null = not known yet
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const tried = useRef(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [place, setPlace] = useState("");

  const here = `/check-in/${id}${code ? `?code=${encodeURIComponent(code)}` : ""}`;

  // 1. Event info + are we signed in?
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const i = await eventsApi.checkinInfo(id);
        if (!cancelled) setInfo(i);
      } catch {
        if (!cancelled) {
          setMessage("We could not find this event.");
          setPhase("error");
          return;
        }
      }
      try {
        await api.get("/auth/me");
        if (!cancelled) setMember(true);
      } catch {
        if (!cancelled) setMember(false);
      }
      if (!cancelled) setPhase("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const memberCheckin = useCallback(async () => {
    setPhase("working");
    try {
      const r = await eventsApi.checkin(id, code);
      setMessage(r.alreadyCheckedIn ? "You were already checked in." : "You are checked in. Thank you for coming!");
      setPhase("done");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Check-in failed.");
      setPhase("error");
    }
  }, [id, code]);

  // 2. Signed-in members are checked in straight away.
  useEffect(() => {
    if (phase === "ready" && member && code && !tried.current) {
      tried.current = true;
      void memberCheckin();
    }
  }, [phase, member, code, memberCheckin]);

  const guestCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhase("working");
    try {
      const r = await eventsApi.guestCheckin(id, {
        code,
        fullName: fullName.trim(),
        phone: phone.trim(),
        location: place.trim() || undefined,
      });
      setMessage(r.alreadyCheckedIn ? "This phone number is already checked in." : "You are checked in. Welcome and thank you for coming!");
      setPhase("done");
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Check-in failed.");
      setPhase("ready");
    }
  };

  const shell = (body: React.ReactNode) => (
    <main className="flex min-h-screen flex-col items-center bg-[var(--bg)] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center"><Logo height={72} href="/" priority /></div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm">{body}</div>
      </div>
    </main>
  );

  if (phase === "loading" || phase === "working") {
    return shell(
      <div className="flex items-center justify-center gap-2 py-6 text-[var(--fg-muted)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> <span className="text-sm">One moment…</span>
      </div>,
    );
  }

  if (phase === "done") {
    return shell(
      <div role="status" className="py-4 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-[var(--primary)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold text-[var(--fg)]">{message}</h1>
        {info && <p className="mt-1 text-sm text-[var(--fg-muted)]">{info.title}</p>}
        {member ? (
          <Link href="/dashboard" className="mt-5 inline-block font-medium text-[var(--primary)] hover:underline">
            Go to my dashboard
          </Link>
        ) : (
          <p className="mt-5 text-sm text-[var(--fg-muted)]">
            Want to join Mosoriot Environmental CBO?{" "}
            <Link href="/register" className="font-medium text-[var(--primary)] hover:underline">Become a member</Link>
          </p>
        )}
      </div>,
    );
  }

  if (phase === "error" && !info) {
    return shell(
      <div role="alert" className="py-4 text-center">
        <XCircle className="mx-auto h-12 w-12 text-red-600" aria-hidden />
        <p className="mt-3 text-[var(--fg)]">{message}</p>
      </div>,
    );
  }

  return shell(
    <>
      {info && (
        <div className="mb-4">
          <h1 className="text-xl font-semibold text-[var(--fg)]">{info.title}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-[var(--fg-muted)]">
            <MapPin className="h-4 w-4 text-[var(--primary)]" aria-hidden /> {info.location}
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm text-[var(--fg-muted)]">
            <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden />
            {new Date(info.startsAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
      )}

      {phase === "error" && (
        <p role="alert" className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-700">{message}</p>
      )}
      {info && !info.open && (
        <p className="mb-4 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-800">
          Check-in is not open right now. It opens 2 hours before the event starts.
        </p>
      )}

      {!code ? (
        <p className="text-sm text-[var(--fg-muted)]">
          This link has no code. Scan the QR on the poster again, or{" "}
          <Link href="/check-in" className="font-medium text-[var(--primary)] hover:underline">open the scanner</Link>.
        </p>
      ) : member ? (
        <Button size="lg" fullWidth onClick={memberCheckin}>Check in</Button>
      ) : (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">I am a member</h2>
            <p className="mb-2 text-sm text-[var(--fg-muted)]">Sign in and you will be checked in at once.</p>
            <Link href={`/login?next=${encodeURIComponent(here)}`}>
              <Button size="lg" fullWidth>Sign in to check in</Button>
            </Link>
          </div>

          <div className="border-t border-[var(--border)] pt-5">
            <h2 className="text-base font-semibold text-[var(--fg)]">I am a guest</h2>
            <p className="mb-3 text-sm text-[var(--fg-muted)]">No account needed. Just tell us who you are.</p>
            <form onSubmit={guestCheckin} className="space-y-3">
              <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
              <Input label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="07xx xxx xxx" required />
              <Input label="Where are you from? (optional)" value={place} onChange={(e) => setPlace(e.target.value)} />
              <Button type="submit" size="lg" variant="secondary" fullWidth disabled={fullName.trim().length < 2 || phone.replace(/\D/g, "").length < 9}>
                Check in as a guest
              </Button>
            </form>
          </div>
        </div>
      )}
    </>,
  );
}

export default function CheckInPage() {
  return (
    <Suspense fallback={null}>
      <CheckInInner />
    </Suspense>
  );
}
