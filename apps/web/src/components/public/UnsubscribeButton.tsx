"use client";

import { useState } from "react";
import Link from "next/link";
import { blogApi } from "@/lib/api/blog.api";
import { ApiError } from "@/lib/api/client";

export function UnsubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  const go = async () => {
    setState("busy");
    setError("");
    try {
      await blogApi.unsubscribe(token);
      setState("done");
    } catch (e) {
      setState("idle");
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <div className="mt-6" role="status">
        <p className="text-lg font-medium text-[var(--fg)]">You have been unsubscribed.</p>
        <p className="mt-1 text-[var(--fg-muted)]">You will not receive story emails any more.</p>
        <Link href="/blog" className="mt-5 inline-block font-semibold text-[var(--primary)] underline">Back to the blog</Link>
      </div>
    );
  }
  return (
    <div className="mt-6">
      <p className="text-[var(--fg-muted)]">Press the button to stop getting emails when we publish a new story.</p>
      <button
        type="button"
        onClick={go}
        disabled={state === "busy"}
        className="mt-5 min-h-[48px] rounded-xl bg-[var(--primary)] px-6 font-bold text-[var(--primary-fg)] disabled:opacity-60"
      >
        {state === "busy" ? "Please wait…" : "Unsubscribe me"}
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
