import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { PermissionsRegistry } from "./permissions.registry";
import {
  LOCKED,
  PERMISSION_CATALOGUE,
  ROLE_LABELS,
  ROLE_LIST,
  defaultPermissionsFor,
  isPermission,
  permissionsFor,
  type Permission,
} from "../auth/permissions";
import { RedisService } from "../redis/redis.service";
import { EmailService } from "../email/email.service";
import { MembersService } from "../members/members.service";
import type { RecoveryAction, UpdateUserDto } from "./dto/admin.dto";

type Actor = { sub: string; role: Role };

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly registry: PermissionsRegistry,
    private readonly redis: RedisService,
    private readonly email: EmailService,
    private readonly members: MembersService,
  ) {}

  /* ─── Roles & permissions ───────────────────────────────── */

  async roles() {
    const rows = await this.prisma.rolePermission.findMany({ select: { role: true } });
    const customised = new Set(rows.map((r) => r.role));
    return {
      catalogue: PERMISSION_CATALOGUE.map((g) => ({
        group: g.group,
        items: g.items.map((i) => ({ key: i.key, label: i.label })),
      })),
      roles: ROLE_LIST.map((role) => ({
        role,
        label: ROLE_LABELS[role],
        permissions: permissionsFor(role),
        defaults: defaultPermissionsFor(role),
        locked: LOCKED[role] ?? [],
        customised: customised.has(role),
      })),
    };
  }

  private assertRole(role: string): Role {
    if (!(ROLE_LIST as string[]).includes(role)) {
      throw new BadRequestException("Unknown role");
    }
    return role as Role;
  }

  async setRolePermissions(roleParam: string, requested: string[], actorId: string) {
    const role = this.assertRole(roleParam);

    const unknown = requested.filter((p) => !isPermission(p));
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown permission: ${unknown[0]}`);
    }

    const chosen = new Set<Permission>(requested as Permission[]);
    for (const p of LOCKED[role] ?? []) chosen.add(p); // never removable

    const defaults = new Set(defaultPermissionsFor(role));
    const rows: { role: Role; permission: string; granted: boolean; updatedById: string }[] = [];
    for (const p of chosen) {
      if (!defaults.has(p)) rows.push({ role, permission: p, granted: true, updatedById: actorId });
    }
    for (const p of defaults) {
      if (!chosen.has(p)) rows.push({ role, permission: p, granted: false, updatedById: actorId });
    }

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { role } }),
      ...(rows.length ? [this.prisma.rolePermission.createMany({ data: rows })] : []),
    ]);
    await this.registry.refresh();

    void this.audit.record({
      actorId,
      action: "admin.role.permissions",
      target: role,
      metadata: { granted: rows.filter((r) => r.granted).map((r) => r.permission), revoked: rows.filter((r) => !r.granted).map((r) => r.permission) },
    });
    return this.roles();
  }

  async resetRole(roleParam: string, actorId: string) {
    const role = this.assertRole(roleParam);
    await this.prisma.rolePermission.deleteMany({ where: { role } });
    await this.registry.refresh();
    void this.audit.record({ actorId, action: "admin.role.reset", target: role });
    return this.roles();
  }

  /* ─── User accounts ─────────────────────────────────────── */

  async users(q?: string, pageRaw?: string, limitRaw?: string) {
    const where = q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {};
    const limit = Math.min(Math.max(Number(limitRaw) || 20, 1), 100);
    const page = Math.max(Number(pageRaw) || 1, 1);
    const [total, items] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: [{ role: "asc" }, { fullName: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async updateUser(id: string, dto: UpdateUserDto, actor: Actor) {
    if (id === actor.sub) {
      throw new ForbiddenException("You cannot change your own role or status here");
    }
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException("User not found");

    const isChair = actor.role === "SUPER_ADMIN";
    if (target.role === "SUPER_ADMIN" && !isChair) {
      throw new ForbiddenException("Only the Chairperson can change the Chairperson account");
    }
    if (dto.role === "SUPER_ADMIN" && !isChair) {
      throw new ForbiddenException("Only the Chairperson can assign the Chairperson role");
    }

    const losingChair =
      target.role === "SUPER_ADMIN" &&
      ((dto.role && dto.role !== "SUPER_ADMIN") || dto.status === "SUSPENDED");
    if (losingChair) {
      const others = await this.prisma.user.count({
        where: { role: "SUPER_ADMIN", status: "ACTIVE", id: { not: id } },
      });
      if (others === 0) {
        throw new BadRequestException("The organisation must keep at least one active Chairperson");
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.role !== undefined && { role: dto.role }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
      select: { id: true, fullName: true, email: true, role: true, status: true },
    });

    // Sign the person out everywhere so the new role or suspension applies at once.
    await this.prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    void this.audit.record({
      actorId: actor.sub,
      action: "admin.user.update",
      target: id,
      metadata: { from: { role: target.role, status: target.status }, to: dto },
    });
    return updated;
  }

  /* ─── Login recovery (ICT Manager helps a member) ───────── */

  async recover(id: string, action: RecoveryAction, actor: Actor) {
    if (id === actor.sub) {
      throw new ForbiddenException("Use your own Security page to manage your account");
    }
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException("User not found");
    if (target.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only the Chairperson can recover the Chairperson account");
    }

    const revokeSessions = () =>
      this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

    let message = "Done.";
    let emailSent: boolean | undefined;

    switch (action) {
      case "reset-link": {
        if (target.status === "SUSPENDED") {
          throw new BadRequestException("This account is suspended. Reactivate it first.");
        }
        const token = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(token).digest("hex");
        await this.prisma.$transaction([
          this.prisma.passwordReset.updateMany({
            where: { userId: id, usedAt: null },
            data: { usedAt: new Date() },
          }),
          this.prisma.passwordReset.create({
            data: { userId: id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) },
          }),
        ]);
        const site = process.env.APP_ORIGIN?.split(",")[0]?.trim() ?? "http://localhost:3000";
        try {
          await this.email.sendPasswordReset(target.email, `${site}/reset-password?token=${token}`);
          emailSent = true;
          message = `A reset link was emailed to ${target.email}. It expires in 30 minutes.`;
        } catch {
          emailSent = false;
          message = "The reset email could not be sent. Check the mail settings and try again.";
        }
        break;
      }
      case "reset-mfa": {
        await this.prisma.user.update({
          where: { id },
          data: { mfaEnabled: false, mfaSecret: null, mfaBackupCodes: [] },
        });
        await revokeSessions();
        void this.email.sendNotice(target.email, "Your two-factor sign-in was reset", {
          heading: "Two-factor reset",
          lines: [
            "An administrator reset the two-factor authentication on your ME_CBO account and signed you out.",
            "Sign in again and set up two-factor with your authenticator app. If you did not ask for this, contact your ICT Manager.",
          ],
        });
        message = "Two-factor was reset and the person was signed out. They set it up again at next sign-in.";
        break;
      }
      case "unlock": {
        const email = target.email.trim().toLowerCase();
        await Promise.allSettled([
          this.redis.del(`fail:login:${email}`),
          this.redis.del(`lock:login:${email}`),
        ]);
        message = "Sign-in lockout cleared.";
        break;
      }
      case "sign-out": {
        const r = await revokeSessions();
        if (r.count) {
          void this.email.sendNotice(target.email, "You were signed out of ME_CBO", {
            heading: "Signed out of all devices",
            lines: ["An administrator signed your account out of every device. Sign in again to continue."],
          });
        }
        message = r.count ? "Signed out of every device." : "They had no active sessions.";
        break;
      }
      case "resend-invite": {
        const r = await this.members.resendInvite(id, actor.sub);
        emailSent = r.emailSent;
        message = r.emailSent ? "Invitation sent again." : "The invitation email could not be sent.";
        break;
      }
    }

    void this.audit.record({
      actorId: actor.sub,
      action: `admin.recovery.${action}`,
      target: id,
      metadata: { email: target.email, emailSent },
    });
    return { ok: true, message, emailSent };
  }

  /* ─── Change a member's sign-in email ───────────────────── */

  async changeEmail(id: string, rawEmail: string, actor: Actor) {
    if (id === actor.sub) {
      throw new ForbiddenException("Ask another administrator to change your own email");
    }
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException("User not found");
    if (target.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only the Chairperson can change the Chairperson's email");
    }
    const email = rawEmail.trim().toLowerCase();
    const oldEmail = target.email;
    if (email === oldEmail.toLowerCase()) {
      throw new BadRequestException("That is already this person's email");
    }
    const taken = await this.prisma.user.findFirst({ where: { email, NOT: { id } } });
    if (taken) throw new BadRequestException("Another account already uses that email");

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { email } }),
      this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.passwordReset.updateMany({
        where: { userId: id, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);
    await Promise.allSettled([
      this.redis.del(`fail:login:${oldEmail.toLowerCase()}`),
      this.redis.del(`lock:login:${oldEmail.toLowerCase()}`),
    ]);

    void this.email.sendNotice(oldEmail, "Your ME_CBO email was changed", {
      heading: "Sign-in email changed",
      lines: [
        `An administrator changed the sign-in email on your ME_CBO account to ${email} and signed you out.`,
        "If you did not ask for this, contact your ICT Manager straight away.",
      ],
    });
    void this.email.sendNotice(email, "This is now your ME_CBO sign-in email", {
      heading: "Welcome to your new email",
      lines: [
        "Your ME_CBO account now uses this address. Sign in with it from now on; your password has not changed.",
      ],
    });
    void this.audit.record({
      actorId: actor.sub,
      action: "admin.user.email-change",
      target: id,
      metadata: { from: oldEmail, to: email },
    });
    return { ok: true, message: `Email changed to ${email}. The person was signed out.`, email };
  }
}
