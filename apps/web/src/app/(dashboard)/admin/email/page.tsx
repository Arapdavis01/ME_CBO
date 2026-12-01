"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, ShieldAlert } from "lucide-react";
import { adminApi } from "@/lib/api/admin.api";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

export default function EmailPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const allowed = can("admin:settings:manage");
  const [to, setTo] = useState("");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "email-status"],
    queryFn: adminApi.emailStatus,
    enabled: allowed,
  });

  const test = useMutation({
    mutationFn: () => adminApi.emailTest((to || user?.email || "").trim()),
    onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not send the test."),
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
      </div>
    );
  }

  const state = !data ? null : !data.configured ? "off" : data.verified ? "ok" : "bad";

  return (
    <div className="container-mobile max-w-3xl space-y-4 py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Email</h1>
      <p className="text-sm text-[var(--fg-muted)]">
        The system sends invitations, password resets and security notices by email. Check here that it is connected.
      </p>

      <Card>
        <CardHeader><CardTitle>Connection</CardTitle></CardHeader>
        <CardBody className="space-y-3 text-sm">
          {isLoading || !data ? <Skeleton className="h-24" /> : (
            <>
              <p className="flex items-center gap-2 font-medium text-[var(--fg)]">
                {state === "ok" && <><CheckCircle2 className="h-5 w-5 text-[var(--primary)]" aria-hidden /> Connected and ready</>}
                {state === "bad" && <><XCircle className="h-5 w-5 text-red-600" aria-hidden /> Settings found, but the mail server refused the connection</>}
                {state === "off" && <><AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> Not set up yet. No emails are being sent</>}
              </p>
              {data.error && <p className="rounded bg-red-500/10 p-2 text-xs text-red-700">{data.error}</p>}
              <dl className="grid gap-2 sm:grid-cols-2">
                <div><dt className="text-xs text-[var(--fg-subtle)]">Mail server</dt><dd className="text-[var(--fg)]">{data.host ?? "—"}{data.host ? `:${data.port}` : ""}</dd></div>
                <div><dt className="text-xs text-[var(--fg-subtle)]">Sends as</dt><dd className="break-all text-[var(--fg)]">{data.from}</dd></div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[var(--fg-subtle)]">Website address used in links</dt>
                  <dd className="break-all text-[var(--fg)]">{data.appOrigin ?? "Not set (links will point to localhost)"}</dd>
                </div>
              </dl>
              <Button variant="outline" size="sm" onClick={() => refetch()} loading={isFetching}>Check again</Button>
            </>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader><CardTitle>Send a test email</CardTitle></CardHeader>
        <CardBody>
          <form
            className="max-w-md space-y-3"
            onSubmit={(e) => { e.preventDefault(); test.mutate(); }}
          >
            <Input
              label="Send to"
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder={user?.email ?? "name@example.com"}
              hint="Leave empty to send to your own address."
            />
            <Button type="submit" loading={test.isPending} disabled={state !== "ok" || test.isPending}>
              Send test
            </Button>
            {state !== "ok" && <p className="text-xs text-[var(--fg-subtle)]">Connect the mail server first.</p>}
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader><CardTitle>What members are emailed</CardTitle></CardHeader>
        <CardBody>
          <ul className="list-inside list-disc space-y-1 text-sm text-[var(--fg-muted)]">
            <li>Welcome and set-your-password link when added or approved</li>
            <li>Password reset links</li>
            <li>Notice when a password is changed or two-factor is turned off or reset</li>
            <li>Notice when signed out of all devices by an administrator</li>
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
