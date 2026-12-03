// apps/web/src/app/(public)/blog/[slug]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, HeartHandshake, Link2, UserPlus } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ShareButtons } from "@/components/public/ShareButtons";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { StoryCard, fmtDate } from "@/components/blog/StoryCard";
import { StoryBody } from "@/lib/blog/render";
import { getBlogPost } from "@/lib/public/blog";
import { siteUrl, siteConfig } from "@/config/site";

export const revalidate = 60;

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getBlogPost(params.slug);
  if (!data) return { title: "Story not found" };
  const { post } = data;
  const url = `${siteUrl}/blog/${post.slug}`;
  const image = post.coverUrl ?? `${siteUrl}/logo.png`;
  return {
    title: post.title,
    description: post.summary || undefined,
    alternates: { canonical: url },
    keywords: post.tags,
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description: post.summary || undefined,
      images: [{ url: image }],
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.updatedAt,
      authors: [post.authorName],
      tags: post.tags,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.summary || undefined, images: [image] },
  };
}

export default async function PostPage({ params }: Props) {
  const data = await getBlogPost(params.slug);
  if (!data) notFound();
  const { post, related } = data;
  const url = `${siteUrl}/blog/${post.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    image: post.coverUrl ? [post.coverUrl] : [`${siteUrl}/logo.png`],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: post.language,
    author: { "@type": "Person", name: post.authorName },
    publisher: { "@type": "Organization", name: siteConfig.name, logo: { "@type": "ImageObject", url: `${siteUrl}/logo.png` } },
    mainEntityOfPage: url,
  };

  return (
    <>
      <SiteHeader />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <article>
          <header className="container-mobile mx-auto max-w-3xl px-4 pt-10">
            <Link href="/blog" className="text-sm font-medium text-[var(--primary)] hover:underline">← All stories</Link>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <Link href={`/blog?category=${encodeURIComponent(post.category)}`} className="rounded-full bg-[var(--primary)]/10 px-3 py-1 font-semibold text-[var(--primary)]">
                {post.category}
              </Link>
              {post.language === "sw" && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Kiswahili</span>}
            </div>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight text-[var(--fg)] sm:text-4xl">{post.title}</h1>
            {post.summary && <p className="mt-3 text-lg text-[var(--fg-muted)]">{post.summary}</p>}
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--fg-muted)]">
              <span>By <strong className="text-[var(--fg)]">{post.authorName}</strong></span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden />
                <time dateTime={post.publishedAt ?? ""}>{fmtDate(post.publishedAt)}</time>
              </span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> {post.readingMinutes} min read</span>
            </p>
            <div className="mt-5"><ShareButtons url={url} title={post.title} /></div>
          </header>

          {post.coverUrl && (
            <div className="container-mobile mx-auto mt-8 max-w-4xl px-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.coverUrl} alt={post.title} className="max-h-[520px] w-full rounded-2xl border border-[var(--border)] object-cover" />
            </div>
          )}

          <div className="container-mobile mx-auto max-w-3xl px-4 py-8">
            {post.stats.length > 0 && (
              <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Impact figures">
                {post.stats.map((s, i) => (
                  <li key={i} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-muted)] p-4 text-center">
                    <p className="text-3xl font-extrabold text-[var(--primary)]">{s.value}</p>
                    <p className="mt-1 text-sm text-[var(--fg-muted)]">{s.label}</p>
                  </li>
                ))}
              </ul>
            )}

            <StoryBody text={post.body} />

            {post.gallery.length > 0 && (
              <section className="mt-10" aria-label="Photo gallery">
                <h2 className="mb-3 text-xl font-bold text-[var(--fg)]">Photo gallery</h2>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {post.gallery.map((g, i) => (
                    <li key={g + i}>
                      <a href={g} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g} alt={`${post.title} — photo ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-xl border border-[var(--border)] object-cover transition hover:opacity-90" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {post.relatedLabel && (
              <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-[var(--bg-muted)] px-4 py-2 text-sm text-[var(--fg)]">
                <Link2 className="h-4 w-4" aria-hidden /> Related: <strong>{post.relatedLabel}</strong>
                <Link href="/community-events" className="font-semibold text-[var(--primary)] underline">Events</Link>
                <span aria-hidden>·</span>
                <Link href="/projects" className="font-semibold text-[var(--primary)] underline">Projects</Link>
              </p>
            )}

            {post.tags.length > 0 && (
              <p className="mt-6 flex flex-wrap gap-2 text-sm">
                {post.tags.map((t) => (
                  <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]">
                    #{t}
                  </Link>
                ))}
              </p>
            )}

            <div className="mt-10 border-t border-[var(--border)] pt-6"><ShareButtons url={url} title={post.title} /></div>

            {/* Join / donate */}
            <aside className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Get involved">
              <Link href="/donate" className="group rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 p-6 text-white transition hover:shadow-lg">
                <HeartHandshake className="h-7 w-7" aria-hidden />
                <p className="mt-3 text-xl font-bold text-white">Support this work</p>
                <p className="mt-1 text-sm text-white/90">Give by M-Pesa Paybill and help us plant and clean more of Mosoriot.</p>
                <span className="mt-3 inline-block font-semibold">Donate →</span>
              </Link>
              <Link href="/apply" className="group rounded-2xl bg-gradient-to-br from-[#14532d] to-[#15803d] p-6 text-white transition hover:shadow-lg">
                <UserPlus className="h-7 w-7" aria-hidden />
                <p className="mt-3 text-xl font-bold text-white">Join us</p>
                <p className="mt-1 text-sm text-white/90">Become a member and take part in our next tree planting or clean-up.</p>
                <span className="mt-3 inline-block font-semibold">Apply to join →</span>
              </Link>
            </aside>
          </div>
        </article>

        {related.length > 0 && (
          <section className="border-t border-[var(--border)] bg-[var(--bg-muted)]">
            <div className="container-mobile mx-auto max-w-5xl px-4 py-10">
              <h2 className="text-2xl font-bold text-[var(--fg)]">More stories</h2>
              <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((r) => (
                  <StoryCard key={r.id} post={r} />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="container-mobile mx-auto max-w-3xl px-4 py-10">
          <NewsletterForm />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
