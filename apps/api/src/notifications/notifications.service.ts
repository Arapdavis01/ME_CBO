import { Injectable, Logger } from "@nestjs/common";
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

  constructor(private readonly prisma: PrismaService) {}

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
