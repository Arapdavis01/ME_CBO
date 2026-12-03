export type BlogStat = { label: string; value: string };

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  coverUrl: string | null;
  gallery: string[];
  category: string;
  tags: string[];
  stats: BlogStat[];
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  language: "en" | "sw" | string;
  relatedLabel: string | null;
  authorName: string;
  publishedAt: string | null;
  scheduled: boolean;
  readingMinutes: number;
  createdAt: string;
  updatedAt: string;
};

export type BlogList = {
  items: BlogPost[];
  total: number;
  page: number;
  pages: number;
  featured: BlogPost | null;
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
};

export const BLOG_CATEGORIES = ["News", "Tree planting", "Clean-ups", "Education", "Announcements", "Member stories", "Impact"];
