"use client";

import { confirmDialog } from "@/components/ui/dialogs";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, Mail, X } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Button } from "@/components/ui/Button";
import { ApiError } from "@/lib/api/client";
import { notificationsApi, type Recipient } from "@/lib/api/notifications.api";
import { roleLabel, type Role } from "@/lib/auth/permissions";

const ROLE_CHOICES: Role[] = [
  "SUPER_ADMIN", "VICE_CHAIRPERSON", "OPERATIONS_ADMIN", "ASSISTANT_SECRETARY",
  "FINANCE_ADMIN", "ICT_MANAGER", "COMMITTEE_MEMBER", "MEMBER",
];

const field = "mt-1 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2.5 text-base";

function Compose() {
  const [audience, setAudience] = useState<"ALL" | "ROLES" | "USERS">("ALL");
  const [roles, setRoles] = useState<string[]>([]);
  const [picked, setPicked] = useState<Recipient[]>([]);
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [href, setHref] = useState("");
  const [inApp, setInApp] = useState(true);
  const [email, setEmail] = useState(false);

  const search = useQuery({
    queryKey: ["notify", "recipients", q],
    queryFn: () => notificationsApi.recipients(q),
    enabled: audience === "USERS" && q.trim().length >= 2,
    retry: false,
  });

  const send = useMutation({
    mutationFn: notificationsApi.send,
    onSuccess: (r) => {
      toast.success(`Sent to ${r.recipients} ${r.recipients === 1 ? "person" : "people"}.`);
      setTitle(""); setMessage(""); setHref(""); setPicked([]); setQ("");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not send."),
  });

  const who =
    audience === "ALL" ? "every active member and official"
    : audience === "ROLES" ? (roles.length ? `${roles.map((r) => roleLabel[r as Role]).join(", ")}` : "no role chosen")
    : `${picked.length} chosen ${picked.length === 1 ? "person" : "people"}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inApp && !email) return toast.error("Choose notification, email, or both.");
    if (audience === "ROLES" && !roles.length) return toast.error("Pick at least one role.");
    if (audience === "USERS" && !picked.length) return toast.error("Pick at least one person.");
    if (!(await confirmDialog(`Send “${title}” to ${who}${email ? ", by notification and email" : ""}?`, { title: "Send this message?", confirmLabel: "Send now", danger: false }))) return;
    send.mutate({
      audience,
      roles: audience === "ROLES" ? roles : undefined,
      userIds: audience === "USERS" ? picked.map((p) => p.id) : undefined,
      title: title.trim(),
      message: message.trim(),
      href: href.trim() || undefined,
      inApp,
      email,
    });
  };

  const toggleRole = (r: string) => setRoles((v) => (v.includes(r) ? v.filter((x) => x !== r) : [...v, r]));
  const chip = (on: boolean) =>
    `min-h-[40px] rounded-full border px-3 text-sm font-medium ${on ? "border-[var(--primary)] bg-[var(--primary)] text-white" : "border-[var(--border)] text-[var(--fg)]"}`;

  return (
    <div className="container-mobile max-w-2xl py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Send a notification</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">
        Message every member, some roles, or chosen people. A notification appears on their bell within
        seconds; email goes to their inbox too if you tick it.
      </p>

      <form onSubmit={submit} className="mt-5 space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-[var(--fg)]">Who should get it?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={chip(audience === "ALL")} onClick={() => setAudience("ALL")}>Everyone</button>
            <button type="button" className={chip(audience === "ROLES")} onClick={() => setAudience("ROLES")}>By role</button>
            <button type="button" className={chip(audience === "USERS")} onClick={() => setAudience("USERS")}>Chosen people</button>
          </div>

          {audience === "ROLES" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {ROLE_CHOICES.map((r) => (
                <button key={r} type="button" className={chip(roles.includes(r))} onClick={() => toggleRole(r)}>
                  {roleLabel[r]}
                </button>
              ))}
            </div>
          )}

          {audience === "USERS" && (
            <div className="mt-3">
              {picked.length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-2">
                  {picked.map((p) => (
                    <li key={p.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] py-1 pl-3 pr-1 text-sm">
                      {p.fullName}
                      <button type="button" aria-label={`Remove ${p.fullName}`} className="grid h-7 w-7 place-items-center rounded-full"
                        onClick={() => setPicked((v) => v.filter((x) => x.id !== p.id))}>
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name or email (2+ letters)" />
              {q.trim().length >= 2 && (
                <ul className="mt-2 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)]">
                  {search.isLoading && <li className="px-3 py-2 text-sm text-[var(--fg-muted)]">Searching…</li>}
                  {search.data?.items.length === 0 && <li className="px-3 py-2 text-sm text-[var(--fg-muted)]">No one found.</li>}
                  {search.data?.items.map((p) => {
                    const on = picked.some((x) => x.id === p.id);
                    return (
                      <li key={p.id}>
                        <button type="button" disabled={on} className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-[var(--bg-muted)] disabled:opacity-50"
                          onClick={() => setPicked((v) => [...v, p])}>
                          <span className="font-medium text-[var(--fg)]">{p.fullName}</span>
                          <span className="text-xs text-[var(--fg-muted)]">{p.email} · {roleLabel[p.role as Role] ?? p.role}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-[var(--fg)]">How?</legend>
          <label className="mt-2 flex min-h-[40px] items-center gap-2 text-sm">
            <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="h-5 w-5" />
            <Bell className="h-4 w-4" aria-hidden /> Notification on the bell
          </label>
          <label className="flex min-h-[40px] items-center gap-2 text-sm">
            <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="h-5 w-5" />
            <Mail className="h-4 w-4" aria-hidden /> Email (sent one by one in the background)
          </label>
        </fieldset>

        <label className="block text-sm font-medium text-[var(--fg)]">
          Title
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required minLength={3} placeholder="e.g. Cleanup moved to Saturday" />
        </label>
        <label className="block text-sm font-medium text-[var(--fg)]">
          Message
          <textarea className={field} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required minLength={3} />
          <span className="text-xs font-normal text-[var(--fg-subtle)]">The bell shows the first 300 characters; email carries the full text.</span>
        </label>
        <label className="block text-sm font-medium text-[var(--fg)]">
          Link (optional)
          <input className={field} value={href} onChange={(e) => setHref(e.target.value)} placeholder="/events" />
        </label>

        <p className="text-sm text-[var(--fg-muted)]">Will go to: <strong className="text-[var(--fg)]">{who}</strong></p>
        <Button type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send"}</Button>
      </form>
    </div>
  );
}

export default function Page() {
  return (
    <AuthGuard permission="notifications:send">
      <Compose />
    </AuthGuard>
  );
}
