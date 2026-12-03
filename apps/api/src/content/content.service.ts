import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

export const CONTENT_KEYS = ["about", "donate"] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];

const str = (v: unknown, max: number, field: string, required = false): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new BadRequestException(`${field} is required`);
  if (s.length > max) throw new BadRequestException(`${field} is too long (max ${max} characters)`);
  return s;
};

const list = (v: unknown, max: number, field: string): unknown[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new BadRequestException(`${field} must be a list`);
  if (v.length > max) throw new BadRequestException(`${field} can have at most ${max} items`);
  return v;
};

function cleanAbout(v: Record<string, unknown>) {
  return {
    mission: str(v.mission, 800, "Mission"),
    vision: str(v.vision, 800, "Vision"),
    overall: str(v.overall, 800, "Overall objective"),
    objectives: list(v.objectives, 12, "Objectives")
      .map((o) => str(o, 400, "Objective"))
      .filter(Boolean),
    values: list(v.values, 14, "Core values")
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        return { title: str(o.title, 60, "Value title"), text: str(o.text, 400, "Value description") };
      })
      .filter((x) => x.title),
    activities: list(v.activities, 12, "Programme areas")
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        return { title: str(o.title, 80, "Programme title"), text: str(o.text, 700, "Programme description") };
      })
      .filter((x) => x.title),
  };
}

function cleanDonate(v: Record<string, unknown>) {
  const paybill = str(v.paybill, 12, "Paybill number", true).replace(/\s+/g, "");
  if (!/^\d{4,8}$/.test(paybill)) throw new BadRequestException("Paybill number must be 4 to 8 digits");
  const account = str(v.account, 30, "Account number", true).replace(/\s+/g, "");
  return {
    paybill,
    account,
    accountName: str(v.accountName, 80, "Account name", true),
    bank: str(v.bank, 60, "Bank"),
    headline: str(v.headline, 160, "Headline"),
    note: str(v.note, 400, "Note"),
    impact: list(v.impact, 6, "Impact examples")
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const amount = Number(o.amount);
        if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000) {
          throw new BadRequestException("Each impact amount must be a number of shillings");
        }
        return { amount: Math.round(amount), label: str(o.label, 120, "Impact description", true) };
      }),
  };
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private assertKey(key: string): ContentKey {
    if (!(CONTENT_KEYS as readonly string[]).includes(key)) throw new NotFoundException("Unknown content");
    return key as ContentKey;
  }

  /** Saved value, or null when nothing was saved yet (the website then shows its built-in text). */
  async get(key: string) {
    const k = this.assertKey(key);
    const row = await this.prisma.siteContent.findUnique({ where: { key: k } });
    return { key: k, value: row?.value ?? null, updatedAt: row?.updatedAt ?? null };
  }

  async set(key: string, body: unknown, actorId: string) {
    const k = this.assertKey(key);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new BadRequestException("Invalid content");
    }
    const raw = body as Record<string, unknown>;
    const value = k === "about" ? cleanAbout(raw) : cleanDonate(raw);
    const row = await this.prisma.siteContent.upsert({
      where: { key: k },
      create: { key: k, value, updatedById: actorId },
      update: { value, updatedById: actorId },
    });
    void this.audit.record({ actorId, action: `content.update.${k}`, target: k });
    return { key: k, value: row.value, updatedAt: row.updatedAt };
  }

  /** Back to the built-in text. */
  async reset(key: string, actorId: string) {
    const k = this.assertKey(key);
    await this.prisma.siteContent.deleteMany({ where: { key: k } });
    void this.audit.record({ actorId, action: `content.reset.${k}`, target: k });
    return { key: k, value: null, updatedAt: null };
  }
}
