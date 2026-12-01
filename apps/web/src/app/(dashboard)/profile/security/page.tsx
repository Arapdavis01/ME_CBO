"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Download, Laptop, ShieldCheck, ShieldAlert } from "lucide-react";
import { accountApi } from "@/lib/api/account.api";
import { ApiError } from "@/lib/api/client";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });

const ACTIONS: Record<string, string> = {
  "auth.login.success": "Signed in",
  "auth.login.fail": "Failed sign-in attempt",
  "account.profile.update": "Updated profile",
  "account.password.change": "Changed password",
  "account.session.revoke": "Signed out a device",
  "account.session.revoke_others": "Signed out other devices",
  "account.mfa.backup_regenerate": "Created new backup codes",
  "account.mfa.disable": "Turned off two-factor",
};
const actionLabel = (a: string) => ACTIONS[a] ?? a.replace(/[._]/g, " ");

/* ───────────── password strength ───────────── */
function strength(pw: string): { score: number; label: string } {
  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, label: ["Too weak", "Weak", "Fair", "Good", "Strong", "Very strong"][s]! };
}

/* ───────────── backup codes box ───────────── */
function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const text = codes.join("\n");
  const download = () => {
    const url = URL.createObjectURL(new Blob([`ME CBO backup codes\n\n${text}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "me-cbo-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--fg)]">
        Save these backup codes somewhere safe. Each works once if you lose your phone.{" "}
        <strong>They are shown only now.</strong>
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-lg bg-[var(--bg-muted)] p-3 font-mono text-sm text-[var(--fg)]">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigator.clipboard?.writeText(text).then(() => toast.success("Copied."))}
        >
          <Copy className="h-4 w-4" /> Copy
        </Button>
        <Button type="button" variant="outline" onClick={download}>
          <Download className="h-4 w-4" /> Download
        </Button>
        <Button type="button" onClick={onDone}>I have saved them</Button>
      </div>
    </div>
  );
}

/* ───────────── change password ───────────── */
function PasswordCard() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const st = strength(next);

  const save = useMutation({
    mutationFn: () => accountApi.changePassword(cur, next),
    onSuccess: () => {
      toast.success("Password changed. Other devices were signed out.");
      setCur(""); setNext(""); setAgain("");
    },
    onError: (e) => toast.error(errMsg(e, "Could not change the password.")),
  });

  const problem =
    next && next.length < 12 ? "Use at least 12 characters."
    : again && again !== next ? "The two passwords do not match." : undefined;

  return (
    <Card>
      <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
      <CardBody>
        <form
          className="max-w-md space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (problem || !cur || !next || !again) return;
            save.mutate();
          }}
        >
          <Input label="Current password" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
          <Input label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          {next && (
            <div aria-live="polite">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div className="h-full bg-[var(--primary)] transition-all" style={{ width: `${(st.score / 5) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-[var(--fg-subtle)]">{st.label}</p>
            </div>
          )}
          <Input label="Repeat new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} error={problem} />
          <Button type="submit" loading={save.isPending} disabled={!cur || !next || !again || !!problem || save.isPending}>
            Change password
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

/* ───────────── two-factor ───────────── */
function MfaCard({ enabled, required, codesLeft }: { enabled: boolean; required: boolean; codesLeft: number }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<"idle" | "scan" | "codes" | "manage">("idle");
  const [qr, setQr] = useState<{ qrDataUrl: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [action, setAction] = useState<"codes" | "disable" | null>(null);
  const [pw, setPw] = useState("");

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["account", "profile"] });
    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  const start = useMutation({
    mutationFn: accountApi.mfaStart,
    onSuccess: (r) => { setQr(r); setStep("scan"); },
    onError: (e) => toast.error(errMsg(e, "Could not start the setup.")),
  });
  const confirm = useMutation({
    mutationFn: () => accountApi.mfaConfirm(code.trim()),
    onSuccess: async (r) => {
      setCodes(r.backupCodes); setStep("codes"); setCode(""); setQr(null);
      await refresh();
    },
    onError: (e) => toast.error(errMsg(e, "That code did not work.")),
  });
  const newCodes = useMutation({
    mutationFn: () => accountApi.newBackupCodes(pw, code.trim()),
    onSuccess: async (r) => {
      setCodes(r.backupCodes); setStep("codes"); setAction(null); setPw(""); setCode("");
      await refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not create new codes.")),
  });
  const disable = useMutation({
    mutationFn: () => accountApi.mfaDisable(pw, code.trim()),
    onSuccess: async () => {
      toast.success("Two-factor authentication is off.");
      setAction(null); setPw(""); setCode(""); setStep("idle");
      await refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not turn it off.")),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {enabled ? <ShieldCheck className="h-5 w-5 text-[var(--primary)]" aria-hidden /> : <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden />}
          Two-factor authentication
        </CardTitle>
      </CardHeader>
      <CardBody className="space-y-4 text-sm">
        {step === "codes" ? (
          <BackupCodes codes={codes} onDone={() => setStep("idle")} />
        ) : step === "scan" && qr ? (
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); if (code.trim().length === 6) confirm.mutate(); }}
          >
            <p className="text-[var(--fg)]">
              1. Open an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) and scan this code.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.qrDataUrl} alt="QR code to scan with your authenticator app" className="h-44 w-44 rounded-lg border bg-white p-2" />
            <p className="text-xs text-[var(--fg-subtle)]">
              Cannot scan? Type this key in the app: <span className="select-all font-mono">{qr.secret}</span>
            </p>
            <p className="text-[var(--fg)]">2. Enter the 6-digit code the app shows.</p>
            <Input label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <div className="flex gap-2">
              <Button type="submit" loading={confirm.isPending} disabled={code.length !== 6 || confirm.isPending}>Turn on</Button>
              <Button type="button" variant="outline" onClick={() => { setStep("idle"); setQr(null); setCode(""); }}>Cancel</Button>
            </div>
          </form>
        ) : !enabled ? (
          <>
            <p className="text-[var(--fg-muted)]">
              {required
                ? "Your role requires two-factor authentication. Turn it on to keep access to admin tools."
                : "Add a second step when you sign in, so a stolen password alone cannot open your account."}
            </p>
            <Button onClick={() => start.mutate()} loading={start.isPending}>Set up two-factor</Button>
          </>
        ) : (
          <>
            <p className="text-[var(--fg-muted)]">
              Two-factor is <strong className="text-[var(--fg)]">on</strong>. You have {codesLeft} backup code{codesLeft === 1 ? "" : "s"} left
              {codesLeft <= 2 ? " — create new ones soon." : "."}
            </p>

            {action ? (
              <form
                className="max-w-sm space-y-3 rounded-lg border border-[var(--border)] p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!pw || code.trim().length < 6) return;
                  if (action === "codes") newCodes.mutate();
                  else disable.mutate();
                }}
              >
                <p className="text-[var(--fg)]">
                  {action === "codes" ? "Confirm to create new backup codes (the old ones stop working)." : "Confirm to turn two-factor off."}
                </p>
                <Input label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
                <Input label="Authenticator or backup code" inputMode="text" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    variant={action === "disable" ? "danger" : "primary"}
                    loading={newCodes.isPending || disable.isPending}
                    disabled={!pw || code.trim().length < 6}
                  >
                    {action === "codes" ? "Create new codes" : "Turn off"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => { setAction(null); setPw(""); setCode(""); }}>Cancel</Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setAction("codes")}>New backup codes</Button>
                {required ? (
                  <p className="self-center text-xs text-[var(--fg-subtle)]">Your role cannot turn two-factor off.</p>
                ) : (
                  <Button variant="outline" onClick={() => setAction("disable")}>Turn off</Button>
                )}
              </div>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

/* ───────────── devices ───────────── */
function SessionsCard() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["account", "sessions"],
    queryFn: async () => (await accountApi.sessions()).items,
  });
  const done = () => qc.invalidateQueries({ queryKey: ["account", "sessions"] });
  const revoke = useMutation({
    mutationFn: (id: string) => accountApi.revokeSession(id),
    onSuccess: async () => { toast.success("Device signed out."); await done(); },
    onError: (e) => toast.error(errMsg(e, "Could not sign it out.")),
  });
  const others = useMutation({
    mutationFn: accountApi.revokeOthers,
    onSuccess: async (r) => { toast.success(r.revoked ? "Other devices signed out." : "No other devices."); await done(); },
    onError: (e) => toast.error(errMsg(e, "Could not sign out the other devices.")),
  });
  const hasOthers = (data ?? []).some((s) => !s.current);

  return (
    <Card>
      <CardHeader><CardTitle>Where you are signed in</CardTitle></CardHeader>
      <CardBody className="space-y-3">
        {isLoading ? <Skeleton className="h-20" /> : (
          <ul className="space-y-2">
            {(data ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] p-3">
                <Laptop className="h-5 w-5 shrink-0 text-[var(--fg-subtle)]" aria-hidden />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium text-[var(--fg)]">
                    {s.device}
                    {s.current && <span className="ml-2 rounded-full bg-[var(--primary)]/10 px-2 py-0.5 text-xs text-[var(--primary)]">This device</span>}
                  </p>
                  <p className="text-xs text-[var(--fg-subtle)]">
                    {s.ip ? `${s.ip} · ` : ""}signed in {when(s.signedInAt)} · active {when(s.lastActiveAt)}
                  </p>
                </div>
                {!s.current && (
                  <Button variant="outline" size="sm" loading={revoke.isPending && revoke.variables === s.id} onClick={() => revoke.mutate(s.id)}>
                    Sign out
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {hasOthers && (
          <Button variant="outline" onClick={() => others.mutate()} loading={others.isPending}>
            Sign out all other devices
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

/* ───────────── recent activity ───────────── */
function ActivityCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["account", "activity"],
    queryFn: async () => (await accountApi.activity()).items,
  });
  return (
    <Card>
      <CardHeader><CardTitle>Recent account activity</CardTitle></CardHeader>
      <CardBody>
        {isLoading ? <Skeleton className="h-24" /> : !data || data.length === 0 ? (
          <p className="text-sm text-[var(--fg-muted)]">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {data.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                <span className="text-[var(--fg)]">{actionLabel(a.action)}</span>
                <span className="text-xs text-[var(--fg-subtle)]">
                  {a.device}{a.ip ? ` · ${a.ip}` : ""} · {when(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-[var(--fg-subtle)]">
          Do not recognise something? Change your password and sign out other devices.
        </p>
      </CardBody>
    </Card>
  );
}

export default function SecurityPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["account", "profile"],
    queryFn: async () => (await accountApi.profile()).profile,
  });

  return (
    <div className="container-mobile max-w-3xl space-y-4 py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Security &amp; two-factor</h1>
      {isLoading || !data ? (
        <Skeleton className="h-48" />
      ) : (
        <MfaCard enabled={data.mfaEnabled} required={data.mfaRequired} codesLeft={data.backupCodesLeft} />
      )}
      <PasswordCard />
      <SessionsCard />
      <ActivityCard />
    </div>
  );
}
