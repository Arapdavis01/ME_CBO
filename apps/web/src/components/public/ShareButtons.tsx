"use client";

import { promptDialog } from "@/components/ui/dialogs";
import { useEffect, useState } from "react";
import { Check, Facebook, Link2, MessageCircle, Share2 } from "lucide-react";

/** Share a story: WhatsApp first (the main channel in Mosoriot), then Facebook, X and copy link. */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  useEffect(() => {
    setCanNative(typeof navigator !== "undefined" && "share" in navigator);
  }, []);
  const text = encodeURIComponent(`${title}\n`);
  const u = encodeURIComponent(url);

  const btn =
    "inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-medium text-[var(--fg)] transition hover:bg-[var(--bg-muted)] focus-ring";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      void promptDialog("Press and hold or select the link, then copy it.", { title: "Copy this link", defaultValue: url, confirmLabel: "Done", cancelLabel: "Close", danger: false, multiline: false }); 
    }
  };

  const native = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Share this story">
      <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fg)]">
        <Share2 className="h-4 w-4" aria-hidden /> Share
      </span>
      <a
        className={`${btn} border-green-600/40 text-green-700 dark:text-green-400`}
        href={`https://wa.me/?text=${text}${u}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
      </a>
      <a
        className={btn}
        href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Facebook className="h-4 w-4" aria-hidden /> Facebook
      </a>
      <a
        className={btn}
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${u}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span aria-hidden className="text-sm font-bold">𝕏</span> Post
      </a>
      <button type="button" onClick={copy} className={btn}>
        {copied ? <Check className="h-4 w-4 text-green-600" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </button>
      {canNative && (
        <button type="button" onClick={native} className={`${btn} sm:hidden`}>
          More…
        </button>
      )}
    </div>
  );
}
