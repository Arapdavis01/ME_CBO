"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ExternalLink, Mail, PenSquare, Plus, Star } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Skeleton } from "@/components/ui/Skeleton";
import { blogApi } from "@/lib/api/blog.api";
import type { BlogPost } from "@/lib/blog/types";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

function StatusPill({ p }: { p: BlogPost }) {
  const [text, cls] =
    p.status === "DRAFT"
      ? ["Draft", "bg-gray-100 text-gray-700"]
      : p.scheduled
        ? ["Scheduled", "bg-amber-100 text-amber-800"]
        : ["Published", "bg-green-100 text-green-800"];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{p.scheduled && <CalendarClock className="h-3 w-3" aria-hidden />}{text}</span>;
}

function Page() {
  const { data, isLoading, isError } = useQuery({ queryKey: ["blog-admin"], queryFn: blogApi.list });

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--fg)]">Blog stories</h1>
          <p className="text-sm text-[var(--fg-muted)]">Write, schedule and publish stories on the public website.</p>
        </div>
        <Link href="/admin/blog/new" className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--primary)] px-4 font-semibold text-[var(--primary-fg)]">
          <Plus className="h-4 w-4" aria-hidden /> New story
        </Link>
      </div>

      {data && (
        <p className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-muted)] px-4 py-2 text-sm text-[var(--fg)]">
          <Mail className="h-4 w-4" aria-hidden /> {data.subscribers} newsletter {data.subscribers === 1 ? "reader" : "readers"} get an email for every new story
        </p>
      )}

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : isError ? (
        <p className="rounded-xl border border-[var(--border)] p-6 text-center text-[var(--fg-muted)]">Could not load stories. Check that the blog SQL has been run.</p>
      ) : data!.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-10 text-center">
          <PenSquare className="mx-auto h-8 w-8 text-[var(--fg-subtle)]" aria-hidden />
          <p className="mt-2 font-semibold text-[var(--fg)]">No stories yet</p>
          <p className="text-sm text-[var(--fg-muted)]">Press “New story” to write the first one.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {data!.items.map((p) => (
            <li key={p.id}>
              <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 sm:p-4">
                {p.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverUrl} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover sm:h-20 sm:w-28" />
                ) : (
                  <div className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-[var(--bg-muted)] text-2xl sm:h-20 sm:w-28">🌱</div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/blog/${p.id}`} className="line-clamp-2 font-semibold text-[var(--fg)] hover:underline">
                    {p.featured && <Star className="mr-1 inline h-4 w-4 fill-amber-400 text-amber-500" aria-label="Featured" />}
                    {p.title}
                  </Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--fg-muted)]">
                    <StatusPill p={p} />
                    <span>{p.category}</span>
                    <span>{p.status === "DRAFT" ? `Edited ${when(p.updatedAt)}` : when(p.publishedAt)}</span>
                    <span>{p.authorName}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <Link href={`/admin/blog/${p.id}`} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--fg)] hover:bg-[var(--bg-muted)]">Edit</Link>
                  {p.status === "PUBLISHED" && !p.scheduled && (
                    <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer" aria-label="View on website" className="grid place-items-center rounded-lg border border-[var(--border)] px-3 py-2 hover:bg-[var(--bg-muted)]">
                      <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminBlogPage() {
  return (
    <AuthGuard permission="blog:write">
      <Page />
    </AuthGuard>
  );
}
