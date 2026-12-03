// apps/web/src/lib/api/content.api.ts
import { api } from "./client";
import type { AboutContent, DonateContent } from "@/config/content";

type Wrapped<T> = { key: string; value: T | null; updatedAt: string | null };

export const contentApi = {
  about: () => api.get<Wrapped<AboutContent>>("/admin/content/about"),
  donate: () => api.get<Wrapped<DonateContent>>("/admin/content/donate"),
  saveAbout: (v: AboutContent) => api.patch<Wrapped<AboutContent>>("/admin/content/about", v),
  saveDonate: (v: DonateContent) => api.patch<Wrapped<DonateContent>>("/admin/content/donate", v),
  reset: (key: "about" | "donate") => api.delete<Wrapped<unknown>>(`/admin/content/${key}`),
};
