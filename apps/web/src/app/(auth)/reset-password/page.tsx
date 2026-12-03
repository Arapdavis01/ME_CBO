// apps/web/src/app/(auth)/reset-password/page.tsx
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, XCircle } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { authApi } from "@/lib/api/auth.api";
import { ApiError } from "@/lib/api/client";

function strength(pw: string): { score: number; label: string } {
  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, label: ["Too weak", "Weak", "Fair", "Good", "Strong", "Very strong"][s]! };
}

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const st = strength(pw);
  const problem =
    pw && pw.length < 12 ? "Use at least 12 characters."
    : again && again !== pw ? "The two passwords do not match." : undefined;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || problem || !pw || !again) return;
    setBusy(true);
    setError(null);
    try {
      await authApi.confirmPasswordReset(token, pw);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : err instanceof ApiError
            ? err.message
            : "Could not set the password. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div role="alert" className="space-y-4 text-center">
        <XCircle className="mx-auto h-10 w-10 text-red-600" aria-hidden />
        <h1 className="text-xl font-semibold text-[var(--fg)]">This link is not complete</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          Open the link from your email again, or request a new one.
        </p>
        <Link href="/forgot-password">
          <Button fullWidth>Request a new link</Button>
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div role="status" className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--primary)]" aria-hidden />
        <h1 className="text-xl font-semibold text-[var(--fg)]">Password saved</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          You can now sign in with your new password. Other devices were signed out.
        </p>
        <Link href="/login">
          <Button fullWidth>Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold text-[var(--fg)]">Set your password</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">
        Choose a password of at least 12 characters. A few random words is a good idea.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <Input
            label="New password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {pw && (
            <div aria-live="polite" className="mt-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full bg-[var(--primary)] transition-all"
                  style={{ width: `${(st.score / 5) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[var(--fg-subtle)]">{st.label}</p>
            </div>
          )}
        </div>
        <Input
          label="Repeat new password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          error={problem}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {show ? "Hide passwords" : "Show passwords"}
        </button>

        {error && (
          <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-700">
            {error}{" "}
            <Link href="/forgot-password" className="font-medium underline">
              Request a new link
            </Link>
          </p>
        )}

        <Button type="submit" fullWidth loading={busy} disabled={busy || !pw || !again || !!problem}>
          Save password
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo height={72} href="/" priority />
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:p-8">
          <Suspense fallback={null}>
            <ResetForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
