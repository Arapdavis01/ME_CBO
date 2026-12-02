import { Suspense } from "react";
import { QrCheckinScanner } from "@/components/events/QrCheckinScanner";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";

export default function CheckinPage({ params }: { params: { id: string } }) {
  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="mb-4 text-[var(--fg)]">Event check-in</h1>
      <Card>
        <CardHeader><CardTitle>Scan the QR or enter the code</CardTitle></CardHeader>
        <CardBody>
          <Suspense fallback={null}>
            <QrCheckinScanner eventId={params.id} />
          </Suspense>
          <p className="mt-3 text-xs text-[var(--fg-subtle)]">
            The code and QR are on the event poster or with the field officer. Check-in opens 2 hours before the
            event starts.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
