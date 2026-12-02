"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Printer, RefreshCw, ShieldAlert } from "lucide-react";
import { eventsApi } from "@/lib/api/events.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });

export default function EventQrPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const allowed = can("events:update");
  const qc = useQueryClient();

  const code = useQuery({
    queryKey: ["event", id, "checkin-code"],
    queryFn: () => eventsApi.checkinCode(id),
    enabled: allowed,
  });
  const attendance = useQuery({
    queryKey: ["event", id, "attendance"],
    queryFn: () => eventsApi.attendance(id),
    enabled: allowed,
    refetchInterval: 15_000, // live count while people arrive
  });

  const regenerate = useMutation({
    mutationFn: () => eventsApi.regenerateCode(id),
    onSuccess: (r) => {
      qc.setQueryData(["event", id, "checkin-code"], r);
      toast.success("New code created. Reprint the poster.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not create a new code."),
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
      </div>
    );
  }

  const c = code.data;

  return (
    <div className="container-mobile max-w-3xl py-5 sm:py-8">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #poster, #poster * { visibility: visible !important; }
          #poster { position: absolute; inset: 0; margin: 0; border: 0 !important; box-shadow: none !important; }
        }
      `}</style>

      <Link href={`/events/${id}`} className="text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] print:hidden">
        ← Back to event
      </Link>
      <h1 className="mb-4 mt-2 text-[var(--fg)] print:hidden">Check-in code &amp; poster</h1>

      {code.isLoading || !c ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div id="poster" className="rounded-2xl border border-[var(--border)] bg-white p-6 text-center text-slate-900">
            <p className="text-sm font-semibold uppercase tracking-wide text-green-800">
              Mosoriot Environmental CBO
            </p>
            <h2 className="mt-2 text-2xl font-bold">{c.event.title}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {c.event.location} · {fmt(c.event.startsAt)}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.qrDataUrl} alt="Check-in QR code" className="mx-auto mt-4 h-72 w-72 max-w-full" />
            <p className="mt-2 text-sm text-slate-600">Scan with your phone camera to check in</p>
            <p className="mt-4 text-xs uppercase tracking-wide text-slate-500">Or enter this code in the app</p>
            <p className="select-all font-mono text-3xl font-bold tracking-widest">{c.code}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 print:hidden">
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print poster
            </Button>
            <Button
              variant="outline"
              onClick={() => navigator.clipboard?.writeText(c.code).then(() => toast.success("Code copied."))}
            >
              <Copy className="h-4 w-4" /> Copy code
            </Button>
            <Button
              variant="outline"
              onClick={() => navigator.clipboard?.writeText(c.url).then(() => toast.success("Link copied. Share it in WhatsApp."))}
            >
              <Copy className="h-4 w-4" /> Copy link
            </Button>
            <Button
              variant="outline"
              loading={regenerate.isPending}
              onClick={() => {
                if (confirm("Create a new code? The old poster and QR will stop working. People already checked in stay.")) {
                  regenerate.mutate();
                }
              }}
            >
              <RefreshCw className="h-4 w-4" /> New code
            </Button>
          </div>
          <p className="mt-2 text-xs text-[var(--fg-subtle)] print:hidden">
            Check-in opens 2 hours before the event starts and closes 6 hours after it ends. Drafts cannot be checked
            into: publish the event first.
          </p>
        </>
      )}

      <Card className="mt-6 print:hidden">
        <CardHeader>
          <CardTitle>Who has checked in{attendance.data ? ` (${attendance.data.total})` : ""}</CardTitle>
        </CardHeader>
        <CardBody>
          {attendance.isLoading ? (
            <Skeleton className="h-20" />
          ) : !attendance.data || attendance.data.items.length === 0 ? (
            <p className="text-sm text-[var(--fg-muted)]">No one yet. This list updates by itself.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {attendance.data.items.map((a) => (
                <li key={a.userId} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                  <span className="text-[var(--fg)]">
                    {a.fullName}
                    {a.location && <span className="text-xs text-[var(--fg-subtle)]"> · {a.location}</span>}
                  </span>
                  <span className="text-xs text-[var(--fg-subtle)]">{fmt(a.checkedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
