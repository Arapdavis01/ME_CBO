import Link from "next/link";
import { Clock } from "lucide-react";
import type { BlogPost } from "@/lib/blog/types";

export const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" })
    : "";

export function StoryCard({ post, large = false }: { post: BlogPost; large?: boolean }) {
  return (
    <article
      className={`group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] transition hover:shadow-lg ${
        large ? "md:grid md:grid-cols-2" : "flex flex-col"
      }`}
    >
      <Link href={`/blog/${post.slug}`} className={`block overflow-hidden bg-[var(--bg-muted)] ${large ? "md:h-full" : ""}`} tabIndex={-1} aria-hidden>
        {post.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverUrl}
            alt=""
            loading="lazy"
            className={`w-full object-cover transition duration-500 group-hover:scale-105 ${large ? "aspect-[16/10] md:h-full md:aspect-auto" : "aspect-[16/10]"}`}
          />
        ) : (
          <div className={`grid w-full place-items-center bg-gradient-to-br from-[#14532d] to-[#15803d] text-5xl ${large ? "aspect-[16/10] md:h-full md:aspect-auto" : "aspect-[16/10]"}`}>
            🌱
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[var(--primary)]/10 px-2.5 py-1 font-semibold text-[var(--primary)]">{post.category}</span>
          {post.language === "sw" && <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800">Kiswahili</span>}
          <time dateTime={post.publishedAt ?? ""} className="text-[var(--fg-muted)]">{fmtDate(post.publishedAt)}</time>
        </div>
        <h2 className={`mt-3 font-bold leading-snug text-[var(--fg)] ${large ? "text-2xl sm:text-3xl" : "text-xl"}`}>
          <Link href={`/blog/${post.slug}`} className="hover:underline">{post.title}</Link>
        </h2>
        {post.summary && <p className="mt-2 line-clamp-3 text-[var(--fg-muted)]">{post.summary}</p>}
        <div className="mt-auto flex items-center justify-between pt-4 text-sm">
          <span className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
            <Clock className="h-4 w-4" aria-hidden /> {post.readingMinutes} min read
          </span>
          <Link href={`/blog/${post.slug}`} className="font-semibold text-[var(--primary)] hover:underline">
            Read story →
          </Link>
        </div>
      </div>
    </article>
  );
}
