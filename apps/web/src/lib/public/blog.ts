// apps/web/src/lib/public/blog.ts
/** Server-side reads of the published blog. Returns empty results if the API is asleep. */
import type { BlogList, BlogPost } from "@/lib/blog/types";

const API = process.env.API_URL ?? "http://localhost:4000/api/v1";

export const emptyBlogList: BlogList = {
  items: [],
  total: 0,
  page: 1,
  pages: 1,
  featured: null,
  categories: [],
  tags: [],
};

export async function getBlogList(params: {
  q?: string;
  category?: string;
  tag?: string;
  lang?: string;
  page?: string;
}): Promise<BlogList> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  try {
    const res = await fetch(`${API}/public/blog?${qs.toString()}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return emptyBlogList;
    return (await res.json()) as BlogList;
  } catch {
    return emptyBlogList;
  }
}

export async function getBlogPost(slug: string): Promise<{ post: BlogPost; related: BlogPost[] } | null> {
  try {
    const res = await fetch(`${API}/public/blog/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as { post: BlogPost; related: BlogPost[] };
  } catch {
    return null;
  }
}
