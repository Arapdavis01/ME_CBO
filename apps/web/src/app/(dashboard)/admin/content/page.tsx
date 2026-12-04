"use client";

import { confirmDialog } from "@/components/ui/dialogs";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ExternalLink, Plus, RotateCcw, Save, ShieldAlert, Trash2 } from "lucide-react";
import { contentApi } from "@/lib/api/content.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { defaultAbout, defaultDonate, type AboutContent, type DonateContent } from "@/config/content";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-[16px] text-[var(--fg)] focus-ring";

const errMsg = (e: unknown, fb: string) => (e instanceof ApiError ? e.message : fb);

/** Move an item up or down in a list. */
function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const copy = [...arr];
  [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  return copy;
}

function RowTools({
  i,
  last,
  onMove,
  onRemove,
  label,
}: {
  i: number;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  label: string;
}) {
  const btn = "grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] disabled:opacity-40";
  return (
    <div className="flex gap-1">
      <button type="button" className={btn} disabled={i === 0} onClick={() => onMove(-1)} aria-label={`Move ${label} up`}>
        <ArrowUp className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={btn} disabled={last} onClick={() => onMove(1)} aria-label={`Move ${label} down`}>
        <ArrowDown className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={cn(btn, "text-red-600")} onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

/* ───────────────────────── About ───────────────────────── */
function AboutEditor() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["content", "about"], queryFn: contentApi.about });
  const [v, setV] = useState<AboutContent>(defaultAbout);

  useEffect(() => {
    if (data) setV({ ...defaultAbout, ...(data.value ?? {}) });
  }, [data]);

  const save = useMutation({
    mutationFn: () => contentApi.saveAbout(v),
    onSuccess: async () => {
      toast.success("Saved. The About page updates within a minute.");
      await qc.invalidateQueries({ queryKey: ["content", "about"] });
    },
    onError: (e) => toast.error(errMsg(e, "Could not save.")),
  });
  const reset = useMutation({
    mutationFn: () => contentApi.reset("about"),
    onSuccess: async () => {
      toast.success("Back to the built-in text.");
      setV(defaultAbout);
      await qc.invalidateQueries({ queryKey: ["content", "about"] });
    },
    onError: (e) => toast.error(errMsg(e, "Could not reset.")),
  });

  if (isLoading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="mission" className="mb-1 block text-sm font-medium">Mission</label>
        <textarea id="mission" rows={3} className={fieldClass} value={v.mission} onChange={(e) => setV({ ...v, mission: e.target.value })} />
      </div>
      <div>
        <label htmlFor="vision" className="mb-1 block text-sm font-medium">Vision</label>
        <textarea id="vision" rows={2} className={fieldClass} value={v.vision} onChange={(e) => setV({ ...v, vision: e.target.value })} />
      </div>

      <div>
        <label htmlFor="overall" className="mb-1 block text-sm font-medium">Overall objective</label>
        <textarea id="overall" rows={3} className={fieldClass} value={v.overall} onChange={(e) => setV({ ...v, overall: e.target.value })} />
      </div>

      <section>
        <h2 className="text-lg font-semibold">Specific objectives</h2>
        <p className="text-sm text-[var(--fg-muted)]">What the organisation aims to achieve. They show as a numbered list.</p>
        <ul className="mt-3 space-y-3">
          {v.objectives.map((o, i) => (
            <li key={i} className="rounded-xl border border-[var(--border)] p-3">
              <textarea
                rows={2}
                className={fieldClass}
                aria-label={`Objective ${i + 1}`}
                value={o}
                onChange={(e) => setV({ ...v, objectives: v.objectives.map((x, j) => (j === i ? e.target.value : x)) })}
              />
              <div className="mt-2 flex justify-end">
                <RowTools
                  i={i}
                  last={i === v.objectives.length - 1}
                  label={`objective ${i + 1}`}
                  onMove={(d) => setV({ ...v, objectives: move(v.objectives, i, d) })}
                  onRemove={() => setV({ ...v, objectives: v.objectives.filter((_, j) => j !== i) })}
                />
              </div>
            </li>
          ))}
        </ul>
        {v.objectives.length < 12 && (
          <Button type="button" variant="outline" className="mt-3" onClick={() => setV({ ...v, objectives: [...v.objectives, ""] })}>
            <Plus className="h-4 w-4" /> Add objective
          </Button>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Core values</h2>
        <p className="text-sm text-[var(--fg-muted)]">A short title and one sentence for each value.</p>
        <ul className="mt-3 space-y-3">
          {v.values.map((x, i) => (
            <li key={i} className="rounded-xl border border-[var(--border)] p-3">
              <Input
                label="Value"
                value={x.title}
                onChange={(e) => setV({ ...v, values: v.values.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })}
              />
              <label className="mb-1 mt-3 block text-sm font-medium">What it means</label>
              <textarea
                rows={2}
                className={fieldClass}
                value={x.text}
                onChange={(e) => setV({ ...v, values: v.values.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })}
              />
              <div className="mt-2 flex justify-end">
                <RowTools
                  i={i}
                  last={i === v.values.length - 1}
                  label={`value ${i + 1}`}
                  onMove={(d) => setV({ ...v, values: move(v.values, i, d) })}
                  onRemove={() => setV({ ...v, values: v.values.filter((_, j) => j !== i) })}
                />
              </div>
            </li>
          ))}
        </ul>
        {v.values.length < 14 && (
          <Button type="button" variant="outline" className="mt-3" onClick={() => setV({ ...v, values: [...v.values, { title: "", text: "" }] })}>
            <Plus className="h-4 w-4" /> Add value
          </Button>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Programme areas and activities</h2>
        <p className="text-sm text-[var(--fg-muted)]">Shown under “What we do” on the About page.</p>
        <ul className="mt-3 space-y-3">
          {v.activities.map((x, i) => (
            <li key={i} className="rounded-xl border border-[var(--border)] p-3">
              <Input
                label="Programme area"
                value={x.title}
                onChange={(e) => setV({ ...v, activities: v.activities.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })}
              />
              <label className="mb-1 mt-3 block text-sm font-medium">Activities</label>
              <textarea
                rows={3}
                className={fieldClass}
                value={x.text}
                onChange={(e) => setV({ ...v, activities: v.activities.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })}
              />
              <div className="mt-2 flex justify-end">
                <RowTools
                  i={i}
                  last={i === v.activities.length - 1}
                  label={`programme ${i + 1}`}
                  onMove={(d) => setV({ ...v, activities: move(v.activities, i, d) })}
                  onRemove={() => setV({ ...v, activities: v.activities.filter((_, j) => j !== i) })}
                />
              </div>
            </li>
          ))}
        </ul>
        {v.activities.length < 12 && (
          <Button type="button" variant="outline" className="mt-3" onClick={() => setV({ ...v, activities: [...v.activities, { title: "", text: "" }] })}>
            <Plus className="h-4 w-4" /> Add programme area
          </Button>
        )}
      </section>

      <Actions
        saving={save.isPending}
        resetting={reset.isPending}
        onSave={() => save.mutate()}
        onReset={async () => { if (await confirmDialog("Go back to the built-in About text? Your edits will be removed.", { confirmLabel: "Reset" })) reset.mutate(); }}
        canReset={!!data?.value}
        viewHref="/about"
      />
    </div>
  );
}

/* ───────────────────────── Donation ───────────────────────── */
function DonateEditor() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["content", "donate"], queryFn: contentApi.donate });
  const [v, setV] = useState<DonateContent>(defaultDonate);

  useEffect(() => {
    if (data) setV({ ...defaultDonate, ...(data.value ?? {}) });
  }, [data]);

  const save = useMutation({
    mutationFn: () => contentApi.saveDonate(v),
    onSuccess: async () => {
      toast.success("Saved. The Donate page updates within a minute.");
      await qc.invalidateQueries({ queryKey: ["content", "donate"] });
    },
    onError: (e) => toast.error(errMsg(e, "Could not save.")),
  });
  const reset = useMutation({
    mutationFn: () => contentApi.reset("donate"),
    onSuccess: async () => {
      toast.success("Back to the built-in details.");
      setV(defaultDonate);
      await qc.invalidateQueries({ queryKey: ["content", "donate"] });
    },
    onError: (e) => toast.error(errMsg(e, "Could not reset.")),
  });

  if (isLoading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-900">
        <strong>Check these carefully.</strong> They are the numbers the public pays to. The payment poster image on the
        Donate page is a separate picture, so if you change a number here, the poster must be updated too.
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Paybill / business number" inputMode="numeric" value={v.paybill} onChange={(e) => setV({ ...v, paybill: e.target.value })} />
        <Input label="Account number" value={v.account} onChange={(e) => setV({ ...v, account: e.target.value })} />
        <Input label="Account name" value={v.accountName} onChange={(e) => setV({ ...v, accountName: e.target.value })} />
        <Input label="Bank (optional)" value={v.bank} onChange={(e) => setV({ ...v, bank: e.target.value })} />
      </div>
      <Input label="Headline" value={v.headline} onChange={(e) => setV({ ...v, headline: e.target.value })} />
      <div>
        <label htmlFor="note" className="mb-1 block text-sm font-medium">Short message under the headline</label>
        <textarea id="note" rows={2} className={fieldClass} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
      </div>

      <section>
        <h2 className="text-lg font-semibold">What a gift can do</h2>
        <p className="text-sm text-[var(--fg-muted)]">Examples only. Do not promise exact results.</p>
        <ul className="mt-3 space-y-3">
          {v.impact.map((x, i) => (
            <li key={i} className="rounded-xl border border-[var(--border)] p-3">
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <Input
                  label="Amount (KES)"
                  inputMode="numeric"
                  value={String(x.amount || "")}
                  onChange={(e) =>
                    setV({ ...v, impact: v.impact.map((y, j) => (j === i ? { ...y, amount: Number(e.target.value.replace(/\D/g, "")) } : y)) })
                  }
                />
                <Input
                  label="What it helps with"
                  value={x.label}
                  onChange={(e) => setV({ ...v, impact: v.impact.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) })}
                />
              </div>
              <div className="mt-2 flex justify-end">
                <RowTools
                  i={i}
                  last={i === v.impact.length - 1}
                  label={`example ${i + 1}`}
                  onMove={(d) => setV({ ...v, impact: move(v.impact, i, d) })}
                  onRemove={() => setV({ ...v, impact: v.impact.filter((_, j) => j !== i) })}
                />
              </div>
            </li>
          ))}
        </ul>
        {v.impact.length < 6 && (
          <Button type="button" variant="outline" className="mt-3" onClick={() => setV({ ...v, impact: [...v.impact, { amount: 0, label: "" }] })}>
            <Plus className="h-4 w-4" /> Add example
          </Button>
        )}
      </section>

      <Actions
        saving={save.isPending}
        resetting={reset.isPending}
        onSave={() => save.mutate()}
        onReset={async () => { if (await confirmDialog("Go back to the built-in donation details?", { confirmLabel: "Reset" })) reset.mutate(); }}
        canReset={!!data?.value}
        viewHref="/donate"
      />
    </div>
  );
}

function Actions({
  saving,
  resetting,
  onSave,
  onReset,
  canReset,
  viewHref,
}: {
  saving: boolean;
  resetting: boolean;
  onSave: () => void;
  onReset: () => void;
  canReset: boolean;
  viewHref: string;
}) {
  return (
    <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)] py-3">
      <Button onClick={onSave} loading={saving} disabled={saving}>
        <Save className="h-4 w-4" /> Save changes
      </Button>
      <Link href={viewHref} target="_blank">
        <Button variant="outline" type="button">
          <ExternalLink className="h-4 w-4" /> View page
        </Button>
      </Link>
      <Button variant="outline" onClick={onReset} loading={resetting} disabled={!canReset || resetting}>
        <RotateCcw className="h-4 w-4" /> Use built-in text
      </Button>
    </div>
  );
}

export default function WebsiteContentPage() {
  const { can } = usePermissions();
  const [tab, setTab] = useState<"about" | "donate">("about");

  if (!can("announcements:manage")) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">Only people who manage the website can edit this.</p>
      </div>
    );
  }

  return (
    <div className="container-mobile max-w-3xl py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Website content</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">
        Edit the objectives, core values and donation details shown on the public website.
      </p>

      <div role="tablist" className="mt-4 flex gap-2">
        {(
          [
            ["about", "About: mission, objectives, values"],
            ["donate", "Donation details"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "min-h-[40px] rounded-full border px-4 text-sm font-medium focus-ring",
              tab === k
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                : "border-[var(--border)] text-[var(--fg-muted)]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5">{tab === "about" ? <AboutEditor /> : <DonateEditor />}</div>
    </div>
  );
}
