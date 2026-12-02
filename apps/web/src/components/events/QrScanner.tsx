"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/**
 * Camera QR scanner that works on every phone: it uses the browser's built-in
 * detector when there is one, and otherwise decodes frames with jsQR.
 */
export function QrScanner({ onDetected, label = "Scan QR with camera" }: { onDetected: (text: string) => void; label?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scanning, setScanning] = useState(false);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);
  useEffect(() => stop, [stop]);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("This browser cannot open the camera. Scan with your phone's normal camera app instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setScanning(true);
      // wait for the <video> element to exist
      await new Promise((r) => setTimeout(r, 50));
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();

      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      const detector = BD ? new BD({ formats: ["qr_code"] }) : null;
      const jsQR = detector ? null : (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      const tick = async () => {
        if (!streamRef.current) return;
        let text: string | null = null;
        try {
          if (detector) {
            text = (await detector.detect(video))[0]?.rawValue ?? null;
          } else if (jsQR && ctx && video.videoWidth) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            text = jsQR(img.data, img.width, img.height)?.data ?? null;
          }
        } catch {
          /* keep scanning */
        }
        if (text) {
          stop();
          onDetected(text);
          return;
        }
        timer.current = setTimeout(tick, 250);
      };
      void tick();
    } catch {
      stop();
      toast.error("Could not open the camera. Allow camera access, or type the code instead.");
    }
  };

  return scanning ? (
    <div className="space-y-2">
      <video ref={videoRef} playsInline muted className="aspect-square w-full max-w-sm rounded-xl bg-black object-cover" />
      <p className="text-xs text-[var(--fg-subtle)]">Point the camera at the QR code on the poster.</p>
      <Button type="button" variant="outline" onClick={stop}>Stop camera</Button>
    </div>
  ) : (
    <Button type="button" variant="secondary" size="lg" fullWidth onClick={start}>
      <Camera className="h-4 w-4" /> {label}
    </Button>
  );
}
