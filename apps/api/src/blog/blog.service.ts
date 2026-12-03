import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { BlogPost, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { StorageService } from "../storage/storage.service";
import { NotificationsService } from "../notifications/notifications.service";
import { EmailService } from "../email/email.service";

const PAGE_SIZE = 9;
const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const siteOrigin = () =>
  (process.env.APP_ORIGIN?.split(",")[0]?.trim() || "http://localhost:3000").replace(/\/+$/, "");

const str = (v: unknown, max: number, field: string, required = false): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new BadRequestException(`${field} is required`);
  if (s.length > max) throw new BadRequestException(`${field} is too long (max ${max} characters)`);
  return s;
};

const strList = (v: unknown, maxItems: number, maxLen: number, field: string): string[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new BadRequestException(`${field} must be a list`);
  if (v.length > maxItems) throw new BadRequestException(`${field} can have at most ${maxItems} items`);
  return v.map((x) => str(x, maxLen, field)).filter(Boolean);
};

const isUrl = (u: string) => /^https:\/\/[^\s]+$/i.test(u);

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70) || "story"
  );
}

type Stat = { label: string; value: string };

export type PostView = ReturnType<BlogService["view"]>;

@Injectable()
export class BlogService {
  private readonly logger = new Logger(BlogService.name);
  private lastDueCheck = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
    private readonly email: EmailService,
  ) {}

  /* ───────────── shape ───────────── */

  view(p: BlogPost) {
    const words = p.body.trim().split(/\s+/).filter(Boolean).length;
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      body: p.body,
      coverUrl: p.coverUrl,
      gallery: p.gallery,
      category: p.category,
      tags: p.tags,
      stats: (Array.isArray(p.stats) ? p.stats : []) as Stat[],
      status: p.status as "DRAFT" | "PUBLISHED",
      featured: p.featured,
      language: p.language,
      relatedLabel: p.relatedLabel,
      authorName: p.authorName,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      scheduled: p.status === "PUBLISHED" && !!p.publishedAt && p.publishedAt > new Date(),
      readingMinutes: Math.max(1, Math.round(words / 200)),
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  private live(): Prisma.BlogPostWhereInput {
    return { status: "PUBLISHED", publishedAt: { lte: new Date() } };
  }

  /* ───────────── public ───────────── */

  async publicList(q: { q?: string; category?: string; tag?: string; lang?: string; page?: string }) {
    void this.announceDue();

    const where: Prisma.BlogPostWhereInput = { ...this.live() };
    const search = (q.q ?? "").trim().slice(0, 80);
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { summary: { contains: search, mode: "insensitive" } },
        { body: { contains: search, mode: "insensitive" } },
      ];
    }
    if (q.category) where.category = q.category;
    if (q.tag) where.tags = { has: q.tag };
    if (q.lang === "en" || q.lang === "sw") where.language = q.lang;

    const page = Math.max(1, Number(q.page) || 1);
    const [total, rows, allLive] = await Promise.all([
      this.prisma.blogPost.count({ where }),
      this.prisma.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.blogPost.findMany({ where: this.live(), select: { category: true, tags: true } }),
    ]);

    const cat = new Map<string, number>();
    const tag = new Map<string, number>();
    for (const p of allLive) {
      cat.set(p.category, (cat.get(p.category) ?? 0) + 1);
      for (const t of p.tags) tag.set(t, (tag.get(t) ?? 0) + 1);
    }

    const filtering = !!(search || q.category || q.tag || q.lang);
    let featured: PostView | null = null;
    if (!filtering && page === 1) {
      const f = await this.prisma.blogPost.findFirst({
        where: { ...this.live(), featured: true },
        orderBy: { publishedAt: "desc" },
      });
      featured = f ? this.view(f) : null;
    }

    return {
      items: rows.map((r) => this.view(r)),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      featured,
      categories: [...cat].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      tags: [...tag].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 20),
    };
  }

  async publicGet(slug: string) {
    const post = await this.prisma.blogPost.findFirst({ where: { slug, ...this.live() } });
    if (!post) throw new NotFoundException("Story not found");

    const related = await this.prisma.blogPost.findMany({
      where: {
        ...this.live(),
        id: { not: post.id },
        OR: [{ category: post.category }, ...(post.tags.length ? [{ tags: { hasSome: post.tags } }] : [])],
      },
      orderBy: { publishedAt: "desc" },
      take: 3,
    });
    return { post: this.view(post), related: related.map((r) => this.view(r)) };
  }

  /* ───────────── admin ───────────── */

  async adminList() {
    void this.announceDue();
    const [rows, subscribers] = await Promise.all([
      this.prisma.blogPost.findMany({ orderBy: { updatedAt: "desc" }, take: 300 }),
      this.prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    ]);
    return { items: rows.map((r) => this.view(r)), subscribers };
  }

  async adminGet(id: string) {
    const row = await this.prisma.blogPost.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("Story not found");
    return this.view(row);
  }

  private clean(body: unknown) {
    const b = (body ?? {}) as Record<string, unknown>;
    const title = str(b.title, 140, "Title", true);
    const coverUrl = str(b.coverUrl, 600, "Cover photo");
    if (coverUrl && !isUrl(coverUrl)) throw new BadRequestException("Cover photo must be an uploaded image");
    const gallery = strList(b.gallery, 24, 600, "Gallery").filter(isUrl);
    const stats = (Array.isArray(b.stats) ? b.stats : [])
      .slice(0, 6)
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        return { label: str(o.label, 40, "Figure label"), value: str(o.value, 20, "Figure value") };
      })
      .filter((x) => x.label && x.value);
    const status = b.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
    let publishedAt: Date | null = null;
    if (typeof b.publishedAt === "string" && b.publishedAt) {
      const d = new Date(b.publishedAt);
      if (Number.isNaN(d.getTime())) throw new BadRequestException("The publish date is not valid");
      publishedAt = d;
    }
    return {
      title,
      summary: str(b.summary, 300, "Summary"),
      body: str(b.body, 40_000, "Story text"),
      coverUrl: coverUrl || null,
      gallery,
      category: str(b.category, 40, "Category") || "News",
      tags: strList(b.tags, 8, 30, "Tags").map((t) => t.toLowerCase()),
      stats,
      status: status as "DRAFT" | "PUBLISHED",
      featured: b.featured === true,
      language: b.language === "sw" ? "sw" : "en",
      relatedLabel: str(b.relatedLabel, 120, "Linked event or project") || null,
      publishedAt,
    };
  }

  private async uniqueSlug(title: string, ignoreId?: string): Promise<string> {
    const base = slugify(title);
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? base : `${base}-${i + 1}`;
      const hit = await this.prisma.blogPost.findUnique({ where: { slug }, select: { id: true } });
      if (!hit || hit.id === ignoreId) return slug;
    }
    return `${base}-${Date.now()}`;
  }

  async create(body: unknown, actor: { id: string }) {
    const d = this.clean(body);
    if (d.status === "PUBLISHED" && !d.body) throw new BadRequestException("Write the story before publishing");
    const author = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { fullName: true } });

    const row = await this.prisma.blogPost.create({
      data: {
        ...d,
        stats: d.stats as unknown as Prisma.InputJsonValue,
        slug: await this.uniqueSlug(d.title),
        publishedAt: d.status === "PUBLISHED" ? d.publishedAt ?? new Date() : d.publishedAt,
        authorId: actor.id,
        authorName: author?.fullName ?? "ME_CBO Team",
      },
    });
    void this.audit.record({ actorId: actor.id, action: "blog.create", target: row.id, metadata: { title: row.title } });
    void this.announceDue(true);
    return this.view(row);
  }

  async update(id: string, body: unknown, actor: { id: string }) {
    const current = await this.prisma.blogPost.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Story not found");
    const d = this.clean(body);
    if (d.status === "PUBLISHED" && !d.body) throw new BadRequestException("Write the story before publishing");

    let publishedAt = d.publishedAt;
    if (d.status === "PUBLISHED" && !publishedAt) {
      // "Publish now": keep the original date only if the story was already live.
      // A scheduled story (future date) or a draft goes live at this moment.
      const wasLive = current.status === "PUBLISHED" && !!current.publishedAt && current.publishedAt <= new Date();
      publishedAt = wasLive ? current.publishedAt : new Date();
    }

    const row = await this.prisma.blogPost.update({
      where: { id },
      data: {
        ...d,
        stats: d.stats as unknown as Prisma.InputJsonValue,
        // the address of a published story never changes, so shared links keep working
        slug: current.status === "PUBLISHED" ? current.slug : await this.uniqueSlug(d.title, id),
        publishedAt,
      },
    });
    void this.audit.record({ actorId: actor.id, action: "blog.update", target: row.id, metadata: { status: row.status } });
    void this.announceDue(true);
    return this.view(row);
  }

  async remove(id: string, actor: { id: string }) {
    const current = await this.prisma.blogPost.findUnique({ where: { id }, select: { id: true, title: true } });
    if (!current) throw new NotFoundException("Story not found");
    await this.prisma.blogPost.delete({ where: { id } });
    void this.audit.record({ actorId: actor.id, action: "blog.delete", target: id, metadata: { title: current.title } });
    return { ok: true };
  }

  async upload(buffer: Buffer, mimeType: string, filename: string) {
    if (!IMAGE_TYPES.has(mimeType)) throw new BadRequestException("Only JPG, PNG or WebP photos are allowed");
    if (!buffer.length) throw new BadRequestException("The photo is empty");
    if (buffer.length > MAX_IMAGE) throw new BadRequestException("The photo is too big (max 5 MB)");
    try {
      const r = await this.storage.upload({ buffer, mimeType, filename, folder: "blog" });
      return { url: r.url };
    } catch (err) {
      throw new BadRequestException((err as Error).message || "Could not store the photo");
    }
  }

  /* ───────────── announcing (bell + newsletter) ───────────── */

  /**
   * Finds stories that are live but not yet announced (including scheduled ones whose time has come)
   * and tells members, officials and newsletter readers. Runs when someone saves or opens the blog, at most once a minute.
   */
  async announceDue(force = false): Promise<void> {
    const now = Date.now();
    if (!force && now - this.lastDueCheck < 60_000) return;
    this.lastDueCheck = now;
    try {
      const due = await this.prisma.blogPost.findMany({
        where: { status: "PUBLISHED", publishedAt: { lte: new Date() }, announcedAt: null },
        take: 5,
      });
      for (const post of due) {
        // claim it first so two requests can never announce the same story twice
        const claim = await this.prisma.blogPost.updateMany({
          where: { id: post.id, announcedAt: null },
          data: { announcedAt: new Date() },
        });
        if (claim.count === 1) await this.announce(post);
      }
    } catch (err) {
      this.logger.warn(`announceDue failed: ${(err as Error).message}`);
    }
  }

  private async announce(post: BlogPost): Promise<void> {
    await this.notifications.notifyAll(
      {
        kind: "BLOG",
        title: `New story: ${post.title}`,
        body: post.summary || undefined,
        href: `/blog/${post.slug}`,
      },
      post.authorId ?? undefined,
    );
    void this.sendNewsletter(post);
  }

  private async sendNewsletter(post: BlogPost): Promise<void> {
    try {
      const subs = await this.prisma.newsletterSubscriber.findMany({
        where: { unsubscribedAt: null },
        take: 100,
        orderBy: { createdAt: "asc" },
      });
      const origin = siteOrigin();
      for (const s of subs) {
        await this.email.sendNotice(s.email, `New story: ${post.title}`, {
          heading: post.title,
          lines: [
            post.summary || "We have published a new story.",
            `To stop these emails: ${origin}/newsletter/unsubscribe?token=${s.token}`,
          ],
          ctaUrl: `${origin}/blog/${post.slug}`,
          ctaLabel: "Read the story",
        });
        await new Promise((r) => setTimeout(r, 650)); // stay under the mail service's rate limit
      }
    } catch (err) {
      this.logger.warn(`Newsletter send failed: ${(err as Error).message}`);
    }
  }
}
