import { BadRequestException, Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { EmailService } from "../email/email.service";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async subscribe(emailRaw: unknown, nameRaw: unknown) {
    const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email) || email.length > 160) throw new BadRequestException("Please enter a valid email address");
    const name = typeof nameRaw === "string" ? nameRaw.trim().slice(0, 80) : "";

    const existing = await this.prisma.newsletterSubscriber.findUnique({ where: { email } });
    if (existing && !existing.unsubscribedAt) return { ok: true }; // already in, say nothing different

    const row = existing
      ? await this.prisma.newsletterSubscriber.update({ where: { email }, data: { unsubscribedAt: null } })
      : await this.prisma.newsletterSubscriber.create({
          data: { email, name: name || null, token: randomBytes(16).toString("hex") },
        });

    const origin = (process.env.APP_ORIGIN?.split(",")[0]?.trim() || "http://localhost:3000").replace(/\/+$/, "");
    void this.email.sendNotice(email, "You are subscribed to ME_CBO stories", {
      heading: "Thank you for subscribing",
      lines: [
        "You will get an email when Mosoriot Environmental CBO publishes a new story.",
        `If this was not you, or you change your mind: ${origin}/newsletter/unsubscribe?token=${row.token}`,
      ],
      ctaUrl: `${origin}/blog`,
      ctaLabel: "Read our stories",
    });
    return { ok: true };
  }

  async unsubscribe(token: unknown) {
    if (typeof token !== "string" || token.length < 16 || token.length > 64) {
      throw new BadRequestException("This link is not valid");
    }
    const r = await this.prisma.newsletterSubscriber.updateMany({
      where: { token, unsubscribedAt: null },
      data: { unsubscribedAt: new Date() },
    });
    return { ok: true, changed: r.count };
  }
}
