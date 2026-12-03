// apps/web/src/app/(public)/blog/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { StoryCard } from "@/components/blog/StoryCard";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { getBlogList } from "@/lib/public/blog";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Blog and stories",
  description:
    "News and stories from Mosoriot Environmental CBO: tree planting, clean-ups, education and community impact in Mosoriot, Nandi County.",
  alternates: { canonical: "/blog" },
};

type SP = { q?: string; category?: string; tag?: string; lang?: string; page?: string };

const href = (sp: SP, over: Partial<SP>) => {
  const merged = { ...sp, ...over };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `/blog?${s}` : "/blog";
};

export default async function BlogPage({ searchParams }: { searchParams: SP }) {
  const sp: SP = {
    q: searchParams.q?.slice(0, 80),
    category: searchParams.category,
    tag: searchParams.tag,
    lang: searchParams.lang,
    page: searchParams.page,
  };
  const data = await getBlogList(sp);
  const filtering = !!(sp.q || sp.category || sp.tag || sp.lang);
  const featured = data.featured;
  const items = featured ? data.items.filter((p) => p.id !== featured.id) : data.items;

  const chip = (active: boolean) =>
    `inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-medium transition ${
      active
        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
        : "border-[var(--border)] text-[var(--fg)] hover:bg-[var(--bg-muted)]"
    }`;

  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-gradient-to-br from-[#14532d] via-[#166534] to-[#15803d] text-white">
          <div className="container-mobile mx-auto max-w-5xl px-4 py-12 sm:py-16">
            <h1 className="text-4xl font-extrabold text-white sm:text-5xl">Stories from Mosoriot</h1>
            <p className="mt-3 max-w-2xl text-lg text-white/85">
              News, field reports and community voices from our tree planting, clean-ups and education work.
            </p>
            <form action="/blog" method="get" role="search" className="mt-6 flex max-w-xl gap-2">
              <label htmlFor="blog-q" className="sr-only">Search stories</label>
              <input
                id="blog-q"
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="Search stories…"
                className="min-h-[48px] flex-1 rounded-xl border-0 bg-white px-4 text-[16px] text-gray-900 placeholder:text-gray-500 focus-ring"
              />
              <button type="submit" className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-amber-500 px-5 font-bold text-white hover:bg-amber-600">
                <Search className="h-4 w-4" aria-hidden /> Search
              </button>
            </form>
          </div>
        </section>

        <section className="container-mobile mx-auto max-w-5xl px-4 py-10">
          {(data.categories.length > 0 || data.tags.length > 0) && (
            <div className="space-y-4">
              <nav aria-label="Categories" className="flex flex-wrap gap-2">
                <Link href="/blog" className={chip(!filtering)}>All</Link>
                {data.categories.map((c) => (
                  <Link key={c.name} href={href({}, { category: c.name })} className={chip(sp.category === c.name)}>
                    {c.name} <span className="ml-1.5 text-xs opacity-70">{c.count}</span>
                  </Link>
                ))}
                <Link href={href(sp, { lang: sp.lang === "sw" ? undefined : "sw", page: undefined })} className={chip(sp.lang === "sw")}>
                  Kiswahili
                </Link>
              </nav>
              {data.tags.length > 0 && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--fg-muted)]">
                  <span className="font-semibold">Topics:</span>
                  {data.tags.map((t) => (
                    <Link key={t.name} href={href({}, { tag: t.name })} className={`hover:underline ${sp.tag === t.name ? "font-bold text-[var(--primary)]" : ""}`}>
                      #{t.name}
                    </Link>
                  ))}
                </p>
              )}
            </div>
          )}

          {filtering && (
            <p className="mt-6 text-sm text-[var(--fg-muted)]" role="status">
              {data.total} {data.total === 1 ? "story" : "stories"} found
              {sp.q ? <> for “{sp.q}”</> : null}
              {sp.category ? <> in {sp.category}</> : null}
              {sp.tag ? <> tagged #{sp.tag}</> : null}.{" "}
              <Link href="/blog" className="font-semibold text-[var(--primary)] underline">Clear</Link>
            </p>
          )}

          {data.items.length === 0 && !featured ? (
            <div className="mt-10 rounded-2xl border border-dashed border-[var(--border)] p-10 text-center">
              <p className="text-lg font-semibold text-[var(--fg)]">{filtering ? "No stories match your search." : "No stories yet."}</p>
              <p className="mt-1 text-[var(--fg-muted)]">{filtering ? "Try a different word or clear the filters." : "Please check back soon."}</p>
            </div>
          ) : (
            <div className="mt-8 space-y-8">
              {featured && (
                <div>
                  <p className="mb-3 text-sm font-bold uppercase tracking-wide text-amber-600">Featured story</p>
                  <StoryCard post={featured} large />
                </div>
              )}
              {items.length > 0 && (
                <div>
                  {featured && <p className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--fg-muted)]">Latest</p>}
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((p) => (
                      <StoryCard key={p.id} post={p} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {data.pages > 1 && (
            <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3">
              {data.page > 1 && (
                <Link href={href(sp, { page: String(data.page - 1) })} className={chip(false)}>← Newer</Link>
              )}
              <span className="text-sm text-[var(--fg-muted)]">Page {data.page} of {data.pages}</span>
              {data.page < data.pages && (
                <Link href={href(sp, { page: String(data.page + 1) })} className={chip(false)}>Older →</Link>
              )}
            </nav>
          )}

          <div className="mt-14">
            <NewsletterForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
