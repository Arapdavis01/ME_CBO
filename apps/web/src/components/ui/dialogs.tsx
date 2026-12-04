"use client";

/**
 * Styled replacements for the browser's confirm() and prompt() pop-ups
 * (the ones headed with the website address).
 *
 *   if (await confirmDialog("Delete this notice?")) ...
 *   const note = await promptDialog("Reason for rejection?");   // null when cancelled
 *
 * <DialogHost /> is mounted once in AppProviders.
 */
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, HelpCircle, MessageSquareText } from "lucide-react";

type ConfirmOpts = { title?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type PromptOpts = ConfirmOpts & { placeholder?: string; defaultValue?: string; multiline?: boolean; required?: boolean; minLength?: number };

type Request =
  | { kind: "confirm"; message: string; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { kind: "prompt"; message: string; opts: PromptOpts; resolve: (v: string | null) => void };

let push: ((r: Request) => void) | null = null;

const DANGER = /\b(delete|remove|reject|reset|void|cancel|stop working|permanent)/i;

export function confirmDialog(message: string, opts: ConfirmOpts = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!push) return resolve(typeof window !== "undefined" ? window.confirm(message) : false);
    push({ kind: "confirm", message, opts, resolve });
  });
}

export function promptDialog(message: string, opts: PromptOpts = {}): Promise<string | null> {
  return new Promise((resolve) => {
    if (!push) return resolve(typeof window !== "undefined" ? window.prompt(message, opts.defaultValue) : null);
    push({ kind: "prompt", message, opts, resolve });
  });
}

export function DialogHost() {
  const [queue, setQueue] = useState<Request[]>([]);
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const field = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const okBtn = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    push = (r) => setQueue((q) => [...q, r]);
    return () => {
      push = null;
    };
  }, []);

  const current = queue[0];

  useEffect(() => {
    if (!current) {
      setShown(false);
      return;
    }
    setText(current.kind === "prompt" ? (current.opts.defaultValue ?? "") : "");
    const t = requestAnimationFrame(() => {
      setShown(true);
      (current.kind === "prompt" ? field.current : okBtn.current)?.focus();
    });
    return () => cancelAnimationFrame(t);
  }, [current]);

  const finish = (ok: boolean) => {
    if (!current) return;
    if (current.kind === "confirm") current.resolve(ok);
    else current.resolve(ok ? text.trim() : null);
    setQueue((q) => q.slice(1));
  };

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  if (!current) return null;

  const danger = current.opts.danger ?? DANGER.test(current.message);
  const isPrompt = current.kind === "prompt";
  const min = isPrompt ? (current.opts.minLength ?? (current.opts.required ? 1 : 0)) : 0;
  const tooShort = isPrompt && text.trim().length < min;
  const Icon = isPrompt ? MessageSquareText : danger ? AlertTriangle : HelpCircle;
  const title = current.opts.title ?? (isPrompt ? "Please add a note" : danger ? "Are you sure?" : "Please confirm");
  const confirmLabel = current.opts.confirmLabel ?? (isPrompt ? "Submit" : danger ? "Yes, continue" : "Confirm");

  return (
    <div
      className={`fixed inset-0 z-[100] grid place-items-center p-4 transition-opacity duration-150 ${shown ? "opacity-100" : "opacity-0"}`}
      onMouseDown={(e) => e.target === e.currentTarget && finish(false)}
      style={{ background: "rgba(15,23,42,0.55)", backdropFilter: "blur(3px)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        className={`w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-2xl transition-transform duration-150 sm:p-6 ${shown ? "translate-y-0 scale-100" : "translate-y-2 scale-95"}`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${danger ? "bg-red-100 text-red-600" : "bg-[var(--primary)]/10 text-[var(--primary)]"}`}
          >
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="dlg-title" className="text-base font-semibold text-[var(--fg)]">{title}</h2>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[var(--fg-muted)]">{current.message}</p>
          </div>
        </div>

        {isPrompt && (
          <div className="mt-4">
            {current.opts.multiline === false ? (
              <input
                ref={(el) => { field.current = el; }}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={current.opts.placeholder}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2.5 text-base"
                onKeyDown={(e) => e.key === "Enter" && !tooShort && finish(true)}
              />
            ) : (
              <textarea
                ref={(el) => { field.current = el; }}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={current.opts.placeholder}
                rows={3}
                className="w-full resize-none rounded-lg border border-[var(--border)] bg-transparent px-3 py-2.5 text-base"
              />
            )}
            {min > 0 && <p className="mt-1 text-xs text-[var(--fg-subtle)]">Required{min > 1 ? ` (at least ${min} characters)` : ""}.</p>}
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => finish(false)}
            className="min-h-[44px] rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--fg)] hover:bg-[var(--bg-muted)]"
          >
            {current.opts.cancelLabel ?? "Cancel"}
          </button>
          <button
            ref={okBtn}
            type="button"
            disabled={tooShort}
            onClick={() => finish(true)}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-[var(--primary)] hover:opacity-90"}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
