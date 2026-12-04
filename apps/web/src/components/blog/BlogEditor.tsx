"use client";

import { confirmDialog } from "@/components/ui/dialogs";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Bold, Eye, EyeOff, Heading2, ImagePlus, Link as LinkIcon, List, Plus, Quote, Save, Trash2, Upload, X,
} from "lucide-react";
import { blogApi, type BlogInput } from "@/lib/api/blog.api";
import { ApiError } from "@/lib/api/client";
import { BLOG_CATEGORIES, type BlogPost } from "@/lib/blog/types";
import { StoryBody } from "@/lib/blog/render";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[16px] text-[var(--fg)] focus-ring";
const label = "mb-1.5 block text-sm font-medium text-[var(--fg)]";

const errMsg = (e: unknown, fb: string) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : fb);

/** ISO -> value for <input type="datetime-local"> in the viewer's own time zone. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

type Mode = "DRAFT" | "NOW" | "SCHEDULE";

const EMPTY: BlogInput = {
  title: "", summary: "", body: "", coverUrl: "", gallery: [], category: "News", tags: [], stats: [],
  status: "DRAFT", featured: false, language: "en", relatedLabel: "", publishedAt: null,
};

export function BlogEditor({ post }: { post?: BlogPost }) {
  const router = useRouter();
  const qc = useQueryClient();
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const coverInput = useRef<HTMLInputElement | null>(null);
  const bodyImgInput = useRef<HTMLInputElement | null>(null);
  const galleryInput = useRef<HTMLInputElement | null>(null);

  const [v, setV] = useState<BlogInput>(EMPTY);
  const [tagText, setTagText] = useState("");
  const [mode, setMode] = useState<Mode>("DRAFT");
  const [when, setWhen] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    setV({
      title: post.title, summary: post.summary, body: post.body, coverUrl: post.coverUrl ?? "",
      gallery: post.gallery, category: post.category, tags: post.tags, stats: post.stats,
      status: post.status, featured: post.featured, language: post.language,
      relatedLabel: post.relatedLabel ?? "", publishedAt: post.publishedAt,
    });
    setTagText(post.tags.join(", "));
    if (post.status === "DRAFT") setMode("DRAFT");
    else if (post.scheduled) {
      setMode("SCHEDULE");
      setWhen(toLocalInput(post.publishedAt));
    } else setMode("NOW");
  }, [post]);

  const set = <K extends keyof BlogInput>(k: K, val: BlogInput[K]) => setV((s) => ({ ...s, [k]: val }));

  const categories = useMemo(
    () => Array.from(new Set([...BLOG_CATEGORIES, v.category].filter(Boolean))),
    [v.category],
  );

  /* ── body helpers ── */
  const wrap = (before: string, after = before, placeholder = "text") => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const chosen = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + chosen + after + value.slice(e);
    set("body", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + chosen.length);
    });
  };
  const linePrefix = (prefix: string) => {
    const el = bodyRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const start = el.value.lastIndexOf("\n", s - 1) + 1;
    set("body", el.value.slice(0, start) + prefix + el.value.slice(start));
    requestAnimationFrame(() => el.focus());
  };
  const insertAtCursor = (text: string) => {
    const el = bodyRef.current;
    const pos = el?.selectionStart ?? v.body.length;
    const before = v.body.slice(0, pos);
    const lead = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    set("body", before + lead + text + "\n\n" + v.body.slice(pos));
  };

  const upload = async (file: File, what: string): Promise<string | null> => {
    setBusy(what);
    try {
      return await blogApi.upload(file);
    } catch (e) {
      toast.error(errMsg(e, "Could not upload the photo."));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const onCover = async (f?: File) => {
    if (!f) return;
    const url = await upload(f, "cover");
    if (url) set("coverUrl", url);
  };
  const onBodyImage = async (f?: File) => {
    if (!f) return;
    const url = await upload(f, "body");
    if (url) insertAtCursor(`![${f.name.replace(/\.[^.]+$/, "")}](${url})`);
  };
  const onGallery = async (files?: FileList | null) => {
    if (!files?.length) return;
    const added: string[] = [];
    for (const f of Array.from(files).slice(0, 12)) {
      const url = await upload(f, "gallery");
      if (url) added.push(url);
    }
    if (added.length) setV((s) => ({ ...s, gallery: [...s.gallery, ...added].slice(0, 24) }));
  };

  /* ── save ── */
  const buildPayload = (m: Mode): BlogInput => {
    const tags = tagText.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean).slice(0, 8);
    const base = { ...v, tags, stats: v.stats.filter((s) => s.label.trim() && s.value.trim()) };
    if (m === "DRAFT") return { ...base, status: "DRAFT", publishedAt: null };
    if (m === "SCHEDULE") return { ...base, status: "PUBLISHED", publishedAt: new Date(when).toISOString() };
    // publish at once: keep the original date of an already-live story
    const keep = post && post.status === "PUBLISHED" && !post.scheduled ? post.publishedAt : null;
    return { ...base, status: "PUBLISHED", publishedAt: keep };
  };

  const save = useMutation({
    mutationFn: async (m: Mode) => {
      if (!v.title.trim()) throw new Error("Please write a title.");
      if (m !== "DRAFT" && !v.body.trim()) throw new Error("Write the story before publishing.");
      if (m === "SCHEDULE" && (!when || Number.isNaN(new Date(when).getTime()))) throw new Error("Choose the date and time to publish.");
      const payload = buildPayload(m);
      return post ? blogApi.update(post.id, payload) : blogApi.create(payload);
    },
    onSuccess: async (saved, m) => {
      await qc.invalidateQueries({ queryKey: ["blog-admin"] });
      toast.success(
        m === "DRAFT" ? "Draft saved." : m === "SCHEDULE" ? "Scheduled." : "Published. Members and officials have been notified.",
      );
      if (!post) router.replace(`/admin/blog/${saved.id}`);
    },
    onError: (e) => toast.error(errMsg(e, "Could not save.")),
  });

  const remove = useMutation({
    mutationFn: () => blogApi.remove(post!.id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["blog-admin"] });
      toast.success("Story deleted.");
      router.replace("/admin/blog");
    },
    onError: (e) => toast.error(errMsg(e, "Could not delete.")),
  });

  const primaryMode: Mode = mode;
  const live = post?.status === "PUBLISHED" && !post.scheduled;
  const tool = "grid h-10 min-w-10 place-items-center rounded-lg border border-[var(--border)] px-2 text-sm hover:bg-[var(--bg-muted)]";

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/admin/blog" className="text-sm text-[var(--primary)] hover:underline">← All stories</Link>
          <h1 className="mt-1 text-2xl font-bold text-[var(--fg)]">{post ? "Edit story" : "New story"}</h1>
        </div>
        {post && live && (
          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-[var(--primary)] underline">
            View live story
          </a>
        )}
      </div>

      {/* Basics */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <div>
          <label htmlFor="b-title" className={label}>Title</label>
          <input id="b-title" className={field} maxLength={140} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. 200 trees planted at Mosoriot Primary" />
        </div>
        <div>
          <label htmlFor="b-sum" className={label}>Short summary <span className="font-normal text-[var(--fg-muted)]">(shown in lists, Google and WhatsApp)</span></label>
          <textarea id="b-sum" rows={2} maxLength={300} className={field} value={v.summary} onChange={(e) => set("summary", e.target.value)} />
          <p className="mt-1 text-xs text-[var(--fg-muted)]">{v.summary.length}/300</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="b-cat" className={label}>Category</label>
            <input id="b-cat" list="b-cats" className={field} maxLength={40} value={v.category} onChange={(e) => set("category", e.target.value)} />
            <datalist id="b-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label htmlFor="b-tags" className={label}>Tags <span className="font-normal text-[var(--fg-muted)]">(comma separated)</span></label>
            <input id="b-tags" className={field} value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="trees, school, youth" />
          </div>
          <div>
            <label htmlFor="b-lang" className={label}>Language</label>
            <select id="b-lang" className={field} value={v.language} onChange={(e) => set("language", e.target.value)}>
              <option value="en">English</option>
              <option value="sw">Kiswahili</option>
            </select>
          </div>
        </div>
      </section>

      {/* Cover */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <p className={label}>Cover photo</p>
        {v.coverUrl ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.coverUrl} alt="Cover" className="max-h-64 w-full rounded-xl border border-[var(--border)] object-cover" />
            <button type="button" onClick={() => set("coverUrl", "")} aria-label="Remove cover photo" className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => coverInput.current?.click()} disabled={busy === "cover"} className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]">
            <Upload className="h-6 w-6" aria-hidden />
            {busy === "cover" ? "Uploading…" : "Tap to add a cover photo (JPG, PNG or WebP)"}
          </button>
        )}
        <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onCover(e.target.files?.[0]); e.target.value = ""; }} />
      </section>

      {/* Body */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-[var(--fg)]">Story</p>
          <button type="button" onClick={() => setPreview((p) => !p)} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
            {preview ? <><EyeOff className="h-4 w-4" aria-hidden /> Back to writing</> : <><Eye className="h-4 w-4" aria-hidden /> Preview</>}
          </button>
        </div>

        {preview ? (
          <div className="min-h-[300px] rounded-xl border border-[var(--border)] p-4">
            {v.title && <h2 className="mb-4 text-3xl font-extrabold text-[var(--fg)]">{v.title}</h2>}
            {v.coverUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={v.coverUrl} alt="" className="mb-5 w-full rounded-xl" />}
            {v.stats.some((s) => s.label && s.value) && (
              <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {v.stats.filter((s) => s.label && s.value).map((s, i) => (
                  <li key={i} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-muted)] p-4 text-center">
                    <p className="text-3xl font-extrabold text-[var(--primary)]">{s.value}</p>
                    <p className="text-sm text-[var(--fg-muted)]">{s.label}</p>
                  </li>
                ))}
              </ul>
            )}
            {v.body.trim() ? <StoryBody text={v.body} /> : <p className="text-[var(--fg-muted)]">Nothing written yet.</p>}
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-1.5" role="toolbar" aria-label="Formatting">
              <button type="button" className={tool} onClick={() => linePrefix("## ")} aria-label="Heading"><Heading2 className="h-4 w-4" aria-hidden /></button>
              <button type="button" className={tool} onClick={() => wrap("**")} aria-label="Bold"><Bold className="h-4 w-4" aria-hidden /></button>
              <button type="button" className={tool} onClick={() => linePrefix("- ")} aria-label="List"><List className="h-4 w-4" aria-hidden /></button>
              <button type="button" className={tool} onClick={() => linePrefix("> ")} aria-label="Quote"><Quote className="h-4 w-4" aria-hidden /></button>
              <button type="button" className={tool} onClick={() => wrap("[", "](https://)", "link text")} aria-label="Link"><LinkIcon className="h-4 w-4" aria-hidden /></button>
              <button type="button" className={cn(tool, "gap-1.5")} onClick={() => bodyImgInput.current?.click()} disabled={busy === "body"}>
                <ImagePlus className="h-4 w-4" aria-hidden /> {busy === "body" ? "Uploading…" : "Photo"}
              </button>
            </div>
            <input ref={bodyImgInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onBodyImage(e.target.files?.[0]); e.target.value = ""; }} />
            <textarea
              ref={bodyRef}
              rows={16}
              className={cn(field, "leading-7")}
              value={v.body}
              onChange={(e) => set("body", e.target.value)}
              placeholder={"Write your story here. Leave an empty line between paragraphs.\n\nUse the buttons above for headings, bold, lists and photos."}
            />
            <p className="mt-1 text-xs text-[var(--fg-muted)]">Tip: select words and press a button. “Preview” shows how it will look.</p>
          </>
        )}
      </section>

      {/* Figures */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <p className={label}>Impact figures <span className="font-normal text-[var(--fg-muted)]">(optional, shown as big numbers, e.g. 120 · Trees planted)</span></p>
        <div className="space-y-2">
          {v.stats.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label="Figure value" className={cn(field, "w-28")} maxLength={20} placeholder="120" value={s.value} onChange={(e) => set("stats", v.stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
              <input aria-label="Figure label" className={field} maxLength={40} placeholder="Trees planted" value={s.label} onChange={(e) => set("stats", v.stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <button type="button" aria-label="Remove figure" onClick={() => set("stats", v.stats.filter((_, j) => j !== i))} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-[var(--border)] text-red-600"><Trash2 className="h-4 w-4" aria-hidden /></button>
            </div>
          ))}
        </div>
        {v.stats.length < 6 && (
          <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => set("stats", [...v.stats, { label: "", value: "" }])}>
            <Plus className="mr-1 h-4 w-4" aria-hidden /> Add figure
          </Button>
        )}
      </section>

      {/* Gallery */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <p className={label}>Photo gallery <span className="font-normal text-[var(--fg-muted)]">(shown under the story)</span></p>
        {v.gallery.length > 0 && (
          <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {v.gallery.map((g, i) => (
              <li key={g} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g} alt={`Gallery photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => set("gallery", v.gallery.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white"><X className="h-3.5 w-3.5" aria-hidden /></button>
              </li>
            ))}
          </ul>
        )}
        <Button type="button" variant="secondary" size="sm" loading={busy === "gallery"} onClick={() => galleryInput.current?.click()}>
          <ImagePlus className="mr-1 h-4 w-4" aria-hidden /> Add photos
        </Button>
        <input ref={galleryInput} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onGallery(e.target.files); e.target.value = ""; }} />
      </section>

      {/* Extras */}
      <section className="grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-2 sm:p-5">
        <div>
          <label htmlFor="b-rel" className={label}>Linked event or project <span className="font-normal text-[var(--fg-muted)]">(optional)</span></label>
          <input id="b-rel" className={field} maxLength={120} value={v.relatedLabel} onChange={(e) => set("relatedLabel", e.target.value)} placeholder="e.g. Mosoriot Tree Planting Day" />
        </div>
        <label className="flex items-start gap-3 sm:pt-7">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={v.featured} onChange={(e) => set("featured", e.target.checked)} />
          <span className="text-sm text-[var(--fg)]"><strong>Featured story</strong><br /><span className="text-[var(--fg-muted)]">Shown big at the top of the blog.</span></span>
        </label>
      </section>

      {/* Publish */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
        <p className={label}>When should it go live?</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            ["DRAFT", "Save as draft", "Only you and other writers can see it."],
            ["NOW", live ? "Keep published" : "Publish now", "Appears on the website at once. Members are notified."],
            ["SCHEDULE", "Schedule", "Goes live by itself at the time you choose."],
          ] as [Mode, string, string][]).map(([m, t, d]) => (
            <label key={m} className={cn("cursor-pointer rounded-xl border p-3", mode === m ? "border-[var(--primary)] bg-[var(--primary)]/5" : "border-[var(--border)]")}>
              <input type="radio" name="mode" className="sr-only" checked={mode === m} onChange={() => setMode(m)} />
              <span className="block text-sm font-semibold text-[var(--fg)]">{t}</span>
              <span className="block text-xs text-[var(--fg-muted)]">{d}</span>
            </label>
          ))}
        </div>
        {mode === "SCHEDULE" && (
          <div className="mt-3 max-w-xs">
            <label htmlFor="b-when" className={label}>Publish on</label>
            <input id="b-when" type="datetime-local" className={field} value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
        )}
      </section>

      {/* Sticky actions */}
      <div className="sticky bottom-0 z-30 -mx-1 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          {post ? (
            <Button type="button" variant="ghost" className="text-red-600" onClick={async () => { if (await confirmDialog("Delete this story for good?", { confirmLabel: "Delete story" })) remove.mutate(); }} loading={remove.isPending}>
              <Trash2 className="mr-1 h-4 w-4" aria-hidden /> Delete
            </Button>
          ) : <span />}
          <Button type="button" loading={save.isPending} onClick={() => save.mutate(primaryMode)}>
            <Save className="mr-1.5 h-4 w-4" aria-hidden />
            {mode === "DRAFT" ? "Save draft" : mode === "SCHEDULE" ? "Schedule story" : live ? "Save changes" : "Publish now"}
          </Button>
        </div>
      </div>
    </div>
  );
}
