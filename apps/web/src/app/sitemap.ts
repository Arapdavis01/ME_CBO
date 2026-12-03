// apps/web/src/app/sitemap.ts
import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";
import { getBlogList } from "@/lib/public/blog";
import { getPublicEvents, getPublicProjects } from "@/lib/public/public.api";

// Rebuilt at most once an hour, so new projects and events appear for Google soon after they are published.
export const revalidate = 3600;

const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/projects", priority: 0.9, changeFrequency: "weekly" },
  { path: "/community-events", priority: 0.9, changeFrequency: "daily" },
  { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
  { path: "/donate", priority: 0.7, changeFrequency: "monthly" },
  { path: "/apply", priority: 0.8, changeFrequency: "monthly" },
  { path: "/petitions", priority: 0.5, changeFrequency: "weekly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const fixed: MetadataRoute.Sitemap = PAGES.map((p) => ({
    url: `${siteUrl}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));

  const blogList = await getBlogList({});
  const blog: MetadataRoute.Sitemap = blogList.items.map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // If the API is asleep these come back empty, and the fixed pages are still listed.
  const [projects, events] = await Promise.all([getPublicProjects(), getPublicEvents()]);

  const projectUrls: MetadataRoute.Sitemap = projects.map((p) => ({
    url: `${siteUrl}/projects/${p.slug}`,
    lastModified: p.publishedAt ? new Date(p.publishedAt) : now,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const eventUrls: MetadataRoute.Sitemap = [...events.upcoming, ...events.past].map((e) => ({
    url: `${siteUrl}/community-events/${e.id}`,
    lastModified: new Date(e.startsAt),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...fixed, ...blog, ...projectUrls, ...eventUrls];
}
