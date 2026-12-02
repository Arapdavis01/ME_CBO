"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { eventsApi } from "@/lib/api/events.api";
import { ApiError } from "@/lib/api/client";

/** A scanned QR holds a link like .../events/ID/checkin?code=MECBO-2026-AB12; accept that or a bare code. */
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

type BarcodeDetectorLike = {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};

export function QrCheckinScanner({ eventId }: { eventId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoTried = useRef(false);

  const canScan =
    typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;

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

  // Opening the QR link with a phone camera arrives here with ?code=… and checks in at once.
  useEffect(() => {
    const c = params.get("code");
    if (c && !autoTried.current) {
      autoTried.current = true;
      setCode(c.toUpperCase());
      void submit(c);
    }
  }, [params, submit]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);
  useEffect(() => stop, [stop]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setScanning(true);
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      const Detector = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => BarcodeDetectorLike })
        .BarcodeDetector;
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current) return;
        try {
          const found = await detector.detect(video);
          if (found[0]?.rawValue) {
            stop();
            setCode(extractCode(found[0].rawValue));
            void submit(found[0].rawValue);
            return;
          }
        } catch {
          /* keep scanning */
        }
        setTimeout(tick, 300);
      };
      void tick();
    } catch {
      stop();
      toast.error("Could not open the camera. Type the code instead.");
    }
  };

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
      {canScan && (
        <div>
          {scanning ? (
            <div className="space-y-2">
              <video ref={videoRef} playsInline muted className="aspect-square w-full max-w-sm rounded-xl bg-black object-cover" />
              <Button type="button" variant="outline" onClick={stop}>Stop camera</Button>
            </div>
          ) : (
            <Button type="button" variant="secondary" size="lg" fullWidth onClick={start}>
              <Camera className="h-4 w-4" /> Scan QR with camera
            </Button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(code);
        }}
        className="space-y-4"
      >
        <Input
          label="Event check-in code"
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
      {!canScan && (
        <p className="text-xs text-[var(--fg-subtle)]">
          Tip: scan the poster QR with your phone&apos;s normal camera. It opens this page and checks you in.
        </p>
      )}
    </div>
  );
}
