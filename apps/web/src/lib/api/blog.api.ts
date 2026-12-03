import { api, ApiError } from "./client";
import type { BlogPost } from "@/lib/blog/types";

export type BlogInput = {
  title: string;
  summary: string;
  body: string;
  coverUrl: string;
  gallery: string[];
  category: string;
  tags: string[];
  stats: { label: string; value: string }[];
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  language: string;
  relatedLabel: string;
  publishedAt: string | null;
};

async function postImage(blob: Blob, name: string): Promise<Response> {
  return fetch(`/api/admin/blog-upload?name=${encodeURIComponent(name)}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": blob.type },
    body: blob,
  });
}

/** Shrinks big phone photos before upload (max 1600px wide, JPEG) so they load fast on mobile data. */
export async function shrinkImage(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Please choose a JPG, PNG or WebP photo.");
  if (file.size < 350 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / bmp.width);
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

export const blogApi = {
  list: () => api.get<{ items: BlogPost[]; subscribers: number }>("/admin/blog"),
  get: (id: string) => api.get<BlogPost>(`/admin/blog/${id}`),
  create: (v: BlogInput) => api.post<BlogPost>("/admin/blog", v),
  update: (id: string, v: BlogInput) => api.patch<BlogPost>(`/admin/blog/${id}`, v),
  remove: (id: string) => api.delete<{ ok: true }>(`/admin/blog/${id}`),

  async upload(file: File): Promise<string> {
    const blob = await shrinkImage(file);
    let res = await postImage(blob, file.name);
    if (res.status === 401) {
      const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
      if (r.ok) res = await postImage(blob, file.name);
    }
    if (!res.ok) {
      let msg = "Could not upload the photo.";
      try {
        msg = ((await res.json()) as { message?: string }).message ?? msg;
      } catch {
        /* ignore */
      }
      throw new ApiError(res.status, msg);
    }
    return ((await res.json()) as { url: string }).url;
  },

  subscribe: (email: string, name?: string) => api.post<{ ok: true }>("/public/newsletter/subscribe", { email, name }),
  unsubscribe: (token: string) => api.post<{ ok: true; changed: number }>("/public/newsletter/unsubscribe", { token }),
};
