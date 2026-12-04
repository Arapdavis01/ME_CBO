import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../email/email.service";
import { AuditService } from "../audit/audit.service";
import type { SendNotificationDto } from "./dto/send-notification.dto";
import { PrismaService } from "../prisma/prisma.service";
import { ROLE_LIST, permissionsFor, type Permission } from "../auth/permissions";

export type NoticeInput = {
  kind: "BLOG" | "EVENT" | "NOTICE" | "MEMBER" | "INFO";
  title: string;
  body?: string;
  /** In-app path or full address the bell item opens. */
  href?: string;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  /** Search active people to pick as recipients. */
  async recipients(q: string) {
    const term = q.trim();
    const rows = await this.prisma.user.findMany({
      where: {
        status: "ACTIVE",
        ...(term
          ? {
              OR: [
                { fullName: { contains: term, mode: "insensitive" as const } },
                { email: { contains: term, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      select: { id: true, fullName: true, email: true, role: true },
      orderBy: { fullName: "asc" },
      take: 20,
    });
    return { items: rows };
  }

  /** An administrator writes a message to everyone, to some roles, or to chosen people. */
  async send(dto: SendNotificationDto, actorId: string) {
    if (!dto.inApp && !dto.email) throw new BadRequestException("Choose at least one way to send: notification or email");

    let where: Record<string, unknown> = { status: "ACTIVE" };
    if (dto.audience === "ROLES") {
      const roles = (dto.roles ?? []).filter((r) => (ROLE_LIST as string[]).includes(r));
      if (!roles.length) throw new BadRequestException("Pick at least one role");
      where = { ...where, role: { in: roles } };
    } else if (dto.audience === "USERS") {
      if (!dto.userIds?.length) throw new BadRequestException("Pick at least one person");
      where = { ...where, id: { in: dto.userIds } };
    }

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true, email: true, fullName: true },
      take: 2000,
    });
    if (!users.length) throw new BadRequestException("No active people match that selection");

    const title = dto.title.trim();
    const message = dto.message.trim();
    const sender = await this.prisma.user.findUnique({ where: { id: actorId }, select: { fullName: true } });

    if (dto.inApp) {
      await this.prisma.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          kind: "NOTICE",
          title: title.slice(0, 160),
          body: message.slice(0, 300),
          href: dto.href ?? null,
        })),
      });
      void this.cleanup();
    }

    if (dto.email) void this.emailAll(users, title, message, dto.href, sender?.fullName);

    void this.audit.record({
      actorId,
      action: "notification.send",
      target: dto.audience,
      metadata: { audience: dto.audience, recipients: users.length, inApp: dto.inApp, email: dto.email, title },
    });
    return { ok: true, recipients: users.length };
  }

  /** Emails go out one by one in the background so the mail service's rate limit is respected. */
  private async emailAll(
    users: { email: string; fullName: string }[],
    title: string,
    message: string,
    href: string | undefined,
    from?: string,
  ) {
    const site = process.env.APP_ORIGIN?.split(",")[0]?.trim() ?? "http://localhost:3000";
    const url = href ? (href.startsWith("/") ? `${site}${href}` : href) : undefined;
    const lines = message.split(/\n{1,}/).map((l) => l.trim()).filter(Boolean);
    if (from) lines.push(`Sent by ${from}, Mosoriot Environmental CBO.`);
    for (const u of users) {
      await this.email.sendNotice(u.email, title, {
        heading: title,
        lines: [`Hello ${u.fullName.split(" ")[0]},`, ...lines],
        ctaUrl: url,
        ctaLabel: url ? "Open" : undefined,
      });
      await new Promise((r) => setTimeout(r, 600));
    }
    this.logger.log(`Notice email finished for ${users.length} people`);
  }

  /** Tell specific people. Never throws: a notification problem must not break the action behind it. */
  async notifyUsers(userIds: string[], n: NoticeInput): Promise<void> {
    try {
      const ids = [...new Set(userIds)];
      if (!ids.length) return;
      await this.prisma.notification.createMany({
        data: ids.map((userId) => ({
          userId,
          kind: n.kind,
          title: n.title.slice(0, 160),
          body: n.body ? n.body.slice(0, 300) : null,
          href: n.href ?? null,
        })),
      });
    } catch (err) {
      this.logger.warn(`Could not save notifications: ${(err as Error).message}`);
    }
  }

  /** Every active member and official (except the person who did the action). */
  async notifyAll(n: NoticeInput, exceptUserId?: string): Promise<void> {
    try {
      const users = await this.prisma.user.findMany({
        where: { status: "ACTIVE", ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
        select: { id: true },
        take: 5000,
      });
      await this.notifyUsers(users.map((u) => u.id), n);
      void this.cleanup();
    } catch (err) {
      this.logger.warn(`notifyAll failed: ${(err as Error).message}`);
    }
  }

  /** Everyone whose role currently holds a permission (reflects the ICT Manager's changes). */
  async notifyWithPermission(permission: Permission, n: NoticeInput, exceptUserId?: string): Promise<void> {
    try {
      const roles = ROLE_LIST.filter((r) => permissionsFor(r).includes(permission));
      if (!roles.length) return;
      const users = await this.prisma.user.findMany({
        where: { status: "ACTIVE", role: { in: roles }, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
        select: { id: true },
        take: 500,
      });
      await this.notifyUsers(users.map((u) => u.id), n);
    } catch (err) {
      this.logger.warn(`notifyWithPermission failed: ${(err as Error).message}`);
    }
  }

  async list(userId: string, limit = 25) {
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: Math.min(Math.max(limit, 1), 50),
      }),
      this.unread(userId),
    ]);
    return {
      unread,
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        body: r.body,
        href: r.href,
        read: r.readAt !== null,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  unread(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id: string): Promise<{ unread: number }> {
    await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
    return { unread: await this.unread(userId) };
  }

  async markAllRead(userId: string): Promise<{ unread: number }> {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return { unread: 0 };
  }

  /** Old items are removed so the table stays small. */
  private async cleanup(): Promise<void> {
    try {
      await this.prisma.notification.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - 60 * 24 * 3600 * 1000) } },
      });
    } catch {
      /* ignore */
    }
  }
}
