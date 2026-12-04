"use client";

import { confirmDialog } from "@/components/ui/dialogs";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound, Search, ShieldAlert } from "lucide-react";
import { adminApi, type AdminUser, type RecoveryAction } from "@/lib/api/admin.api";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { roleLabel, type Role } from "@/lib/auth/permissions";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { Pagination } from "@/components/ui/Pagination";

const ASSIGNABLE: Role[] = [
  "MEMBER",
  "COMMITTEE_MEMBER",
  "ASSISTANT_SECRETARY",
  "VICE_CHAIRPERSON",
  "OPERATIONS_ADMIN",
  "FINANCE_ADMIN",
  "ICT_MANAGER",
  "SUPER_ADMIN",
];

const PAGE_SIZE = 7;

export default function UsersPage() {
  const { user: me } = useAuth();
  const { can } = usePermissions();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const allowed = can("admin:users:manage");
  const iAmChair = me?.role === "SUPER_ADMIN";

  const { data: result, isLoading } = useQuery({
    queryKey: ["admin", "users", q, page],
    queryFn: () => adminApi.users(q.trim(), page, PAGE_SIZE),
    enabled: allowed,
    placeholderData: (prev) => prev,
  });
  const data = result?.items;

  const update = useMutation({
    mutationFn: (v: { id: string; role?: string; status?: "ACTIVE" | "SUSPENDED" }) =>
      adminApi.updateUser(v.id, { role: v.role, status: v.status }),
    onSuccess: async () => {
      toast.success("Updated. The person was signed out so it applies at once.");
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not update."),
  });

  const recover = useMutation({
    mutationFn: (v: { id: string; action: RecoveryAction }) => adminApi.recover(v.id, v.action),
    onSuccess: async (r) => {
      if (r.emailSent === false) toast.error(r.message);
      else toast.success(r.message);
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not complete that."),
  });

  const [emailDraft, setEmailDraft] = useState("");
  const changeEmail = useMutation({
    mutationFn: (v: { id: string; email: string }) => adminApi.changeEmail(v.id, v.email),
    onSuccess: async (r) => {
      toast.success(r.message);
      setEmailDraft("");
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not change the email."),
  });

  const ACTIONS: { action: RecoveryAction; label: string; hint: string; confirm?: string }[] = [
    { action: "reset-link", label: "Send password reset link", hint: "Emails a link that expires in 30 minutes." },
    { action: "unlock", label: "Unlock sign-in", hint: "Clears the lockout after too many wrong passwords." },
    { action: "sign-out", label: "Sign out all devices", hint: "For a lost phone or a suspected hacked account." },
    {
      action: "reset-mfa",
      label: "Reset two-factor",
      hint: "For a lost phone and backup codes. They set it up again.",
      confirm: "Reset two-factor for this person? They will be signed out.",
    },
    { action: "resend-invite", label: "Resend invitation", hint: "Only for people who have never signed in." },
  ];

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">Only administrators can manage accounts.</p>
      </div>
    );
  }

  const row = (u: AdminUser) => {
    const isMe = u.id === me?.id;
    const protectedChair = u.role === "SUPER_ADMIN" && !iAmChair;
    const locked = isMe || protectedChair || update.isPending;
    const options = ASSIGNABLE.filter((r) => r !== "SUPER_ADMIN" || iAmChair);
    return (
      <li
        key={u.id}
        className="flex flex-wrap items-center gap-3 rounded-card border border-[var(--border)] bg-[var(--bg-elevated)] p-3"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--fg)]">
            {u.fullName} {isMe && <span className="text-xs font-normal text-[var(--fg-subtle)]">(you)</span>}
          </p>
          <p className="truncate text-xs text-[var(--fg-subtle)]">{u.email}</p>
        </div>

        <select
          aria-label={`Role for ${u.fullName}`}
          value={u.role}
          disabled={locked}
          onChange={(e) => update.mutate({ id: u.id, role: e.target.value })}
          className="min-h-[40px] rounded-lg border bg-transparent px-2 text-sm"
        >
          {!options.includes(u.role as Role) && <option value={u.role}>{roleLabel[u.role as Role] ?? u.role}</option>}
          {options.map((r) => (
            <option key={r} value={r}>
              {roleLabel[r]}
            </option>
          ))}
        </select>

        <Badge tone={u.status === "ACTIVE" ? "success" : "neutral"}>{u.status.toLowerCase()}</Badge>

        <button
          type="button"
          disabled={locked || u.status === "PENDING"}
          onClick={() =>
            update.mutate({ id: u.id, status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })
          }
          className="min-h-[40px] rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
        >
          {u.status === "ACTIVE" ? "Suspend" : "Activate"}
        </button>

        <button
          type="button"
          disabled={isMe || protectedChair}
          onClick={() => setOpen(open === u.id ? null : u.id)}
          aria-expanded={open === u.id}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" aria-hidden /> Recover login
        </button>

        {open === u.id && (
          <ul className="w-full space-y-1 border-t border-[var(--border)] pt-3">
            {ACTIONS.map((a) => (
              <li key={a.action} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-[var(--fg)]">{a.label}</p>
                  <p className="text-xs text-[var(--fg-subtle)]">{a.hint}</p>
                </div>
                <button
                  type="button"
                  disabled={recover.isPending}
                  onClick={async () => {
                    if (a.confirm && !(await confirmDialog(a.confirm))) return;
                    recover.mutate({ id: u.id, action: a.action });
                  }}
                  className="min-h-[40px] rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
                >
                  Do it
                </button>
              </li>
            ))}
            <li className="space-y-2 border-t border-[var(--border)] pt-3">
              <div className="text-sm">
                <p className="font-medium text-[var(--fg)]">Change sign-in email</p>
                <p className="text-xs text-[var(--fg-subtle)]">
                  Currently {u.email}. Only do this after confirming the request with the member.
                  They are signed out and both addresses get a notice.
                </p>
              </div>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const v = emailDraft.trim();
                  if (!v || !(await confirmDialog(`Change this person's email to ${v}? They will be signed out of every device.`, { title: "Change sign-in email?", confirmLabel: "Change email", danger: false }))) return;
                  changeEmail.mutate({ id: u.id, email: v });
                }}
              >
                <input
                  type="email"
                  required
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="new@email.com"
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border bg-transparent px-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={changeEmail.isPending}
                  className="min-h-[40px] rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
                >
                  {changeEmail.isPending ? "Saving…" : "Change email"}
                </button>
              </form>
            </li>
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Users &amp; access</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">
        Change someone&apos;s role or suspend their account. Changes sign the person out so they
        take effect immediately.
      </p>

      <div className="relative mt-4">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search name or email…"
          className="w-full min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-3 text-[16px] text-[var(--fg)] focus:border-[var(--accent)] focus-ring"
        />
      </div>

      {isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <p className="mt-6 text-center text-sm text-[var(--fg-muted)]">No users found.</p>
      ) : (
        <ul className="mt-4 space-y-2">{data.map(row)}</ul>
      )}
      {result && <Pagination page={result.page} pages={result.pages} total={result.total} pageSize={PAGE_SIZE} onChange={setPage} />}
    </div>
  );
}
