"use client";

import { confirmDialog } from "@/components/ui/dialogs";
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
          <div
            id="poster"
            className="mx-auto max-w-md rounded-3xl border border-[var(--border)] bg-white px-6 py-8 text-center text-slate-900 shadow-sm"
            style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Mosoriot Environmental CBO" className="mx-auto h-24 w-24 object-contain" />
            <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-green-800">
              Mosoriot Environmental CBO
            </p>
            <div className="mx-auto mt-3 h-1 w-16 rounded-full bg-amber-500" />

            <h2 className="mt-4 text-2xl font-extrabold leading-tight">{c.event.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{c.event.location}</p>
            <p className="text-sm font-medium text-slate-700">{fmt(c.event.startsAt)}</p>

            <div className="relative mx-auto mt-6 w-72 max-w-full rounded-2xl border-4 border-green-800 bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.qrDataUrl} alt="Check-in QR code" className="block w-full" />
              {/* small logo in the middle (the QR has high error correction, so it still scans) */}
              <span className="absolute left-1/2 top-1/2 grid h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl bg-white p-1 shadow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="" className="h-full w-full object-contain" />
              </span>
            </div>

            <p className="mt-4 text-base font-semibold text-green-800">Scan to check in</p>
            <p className="text-xs text-slate-500">Open your phone camera and point it at the code</p>

            <div className="mt-5 border-t border-dashed border-slate-300 pt-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Or enter this code in the app</p>
              <p className="select-all font-mono text-2xl font-bold tracking-widest">{c.code}</p>
            </div>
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
              onClick={async () => {
                if (await confirmDialog("Create a new code? The old poster and QR will stop working. People already checked in stay.", { title: "Create a new check-in code?", confirmLabel: "Create new code", danger: true })) {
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
          <CardTitle>
            Who has checked in{attendance.data ? ` (${attendance.data.total})` : ""}
            {attendance.data && attendance.data.guests > 0 && (
              <span className="ml-2 text-xs font-normal text-[var(--fg-subtle)]">
                {attendance.data.members} members · {attendance.data.guests} guests
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardBody>
          {attendance.isLoading ? (
            <Skeleton className="h-20" />
          ) : !attendance.data || attendance.data.items.length === 0 ? (
            <p className="text-sm text-[var(--fg-muted)]">No one yet. This list updates by itself.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {attendance.data.items.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                  <span className="text-[var(--fg)]">
                    {a.fullName}
                    {a.kind === "guest" && (
                      <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700">guest</span>
                    )}
                    {a.location && <span className="text-xs text-[var(--fg-subtle)]"> · {a.location}</span>}
                    {a.phone && <span className="text-xs text-[var(--fg-subtle)]"> · +{a.phone}</span>}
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
