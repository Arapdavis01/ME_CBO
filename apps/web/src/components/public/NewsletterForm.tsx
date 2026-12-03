"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { blogApi } from "@/lib/api/blog.api";
import { ApiError } from "@/lib/api/client";

export function NewsletterForm({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setState("busy");
    try {
      await blogApi.subscribe(email.trim());
      setState("done");
    } catch (err) {
      setState("idle");
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  const dark = tone === "dark";
  return (
    <div
      className={
        dark
          ? "rounded-2xl bg-gradient-to-br from-[#14532d] to-[#15803d] p-6 text-white sm:p-8"
          : "rounded-2xl border border-[var(--border)] bg-[var(--bg-muted)] p-6 sm:p-8"
      }
    >
      <div className="flex items-start gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${dark ? "bg-white/15" : "bg-[var(--primary)]/10 text-[var(--primary)]"}`}>
          <Mail className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className={`text-xl font-bold ${dark ? "text-white" : "text-[var(--fg)]"}`}>Get new stories by email</h2>
          <p className={`mt-1 text-sm ${dark ? "text-white/85" : "text-[var(--fg-muted)]"}`}>
            One short email when we publish a new story. No spam, and you can leave at any time.
          </p>
        </div>
      </div>

      {state === "done" ? (
        <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${dark ? "bg-white/15" : "bg-green-50 text-green-800"}`}>
          Thank you! Please check your inbox for a confirmation.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="nl-email" className="sr-only">Email address</label>
          <input
            id="nl-email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[48px] flex-1 rounded-xl border border-[var(--border)] bg-white px-4 text-[16px] text-gray-900 placeholder:text-gray-400 focus-ring"
          />
          <button
            type="submit"
            disabled={state === "busy"}
            className="min-h-[48px] rounded-xl bg-amber-500 px-6 font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
          >
            {state === "busy" ? "Subscribing…" : "Subscribe"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className={`mt-2 text-sm ${dark ? "text-amber-200" : "text-red-600"}`}>
          {error}
        </p>
      )}
    </div>
  );
}
