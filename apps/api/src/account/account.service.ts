import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { PasswordService } from "../auth/password.service";
import { MfaService } from "../auth/mfa.service";
import { TokenService } from "../auth/token.service";
import { EmailService } from "../email/email.service";
import { AUTH_ERRORS } from "../auth/auth.constants";
import type { Role } from "@prisma/client";
import type { ChangePasswordDto, MfaActionDto, UpdateProfileDto } from "./dto/account.dto";

/** Same list as auth.service.ts: these roles may not switch MFA off. */
const MFA_REQUIRED_ROLES: Role[] = ["SUPER_ADMIN", "OPERATIONS_ADMIN", "FINANCE_ADMIN", "ICT_MANAGER", "VICE_CHAIRPERSON", "ASSISTANT_SECRETARY"];

function describeAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera"
    : /Chrome\//.test(ua) ? "Chrome"
    : /Firefox\//.test(ua) ? "Firefox"
    : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android"
    : /iPhone|iPad|iOS/.test(ua) ? "iOS"
    : /Windows/.test(ua) ? "Windows"
    : /Mac OS X/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly passwords: PasswordService,
    private readonly mfa: MfaService,
    private readonly tokens: TokenService,
    private readonly email: EmailService,
  ) {}

  /* ───────── profile ───────── */

  async profile(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u) throw new NotFoundException();
    return {
      profile: {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        location: u.location,
        bio: u.bio,
        skills: u.skills,
        role: u.role,
        status: u.status,
        mfaEnabled: u.mfaEnabled,
        backupCodesLeft: u.mfaBackupCodes.length,
        mfaRequired: MFA_REQUIRED_ROLES.includes(u.role),
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      },
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const skills = dto.skills
      ? [...new Set(dto.skills.map((s) => s.trim()).filter(Boolean))]
      : undefined;
    const data = {
      ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone || null } : {}),
      ...(dto.location !== undefined ? { location: dto.location || null } : {}),
      ...(dto.bio !== undefined ? { bio: dto.bio || null } : {}),
      ...(skills !== undefined ? { skills } : {}),
    };
    if (Object.keys(data).length === 0) throw new BadRequestException("Nothing to update.");
    await this.prisma.user.update({ where: { id: userId }, data });
    void this.audit.record({ actorId: userId, action: "account.profile.update" });
    return this.profile(userId);
  }

  /* ───────── password ───────── */

  async changePassword(userId: string, dto: ChangePasswordDto, currentFamily: string | null) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u) throw new NotFoundException();
    if (!(await this.passwords.verify(u.passwordHash, dto.currentPassword))) {
      throw new BadRequestException("Your current password is not correct.");
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException("Choose a password you have not used just now.");
    }
    if (dto.newPassword.toLowerCase().includes(u.email.split("@")[0]!.toLowerCase())) {
      throw new BadRequestException("The password must not contain your email name.");
    }
    const hash = await this.passwords.hash(dto.newPassword);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: hash } });
    // Sign out every other device, keep this one.
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentFamily ? { familyId: { not: currentFamily } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    void this.audit.record({ actorId: userId, actorName: u.fullName, action: "account.password.change" });
    void this.email.sendNotice(u.email, "Your ME_CBO password was changed", {
      heading: "Password changed",
      lines: [
        `Hello ${u.fullName}, your ME_CBO password was just changed and your other devices were signed out.`,
        "If this was not you, reset your password straight away and tell your ICT Manager.",
      ],
    });
    return { ok: true };
  }

  /* ───────── sessions ───────── */

  async sessions(userId: string, currentFamily: string | null) {
    const rows = await this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    // One row per sign-in (family). Rotation creates new rows in the same family.
    const byFamily = new Map<string, (typeof rows)[number]>();
    const firstSeen = new Map<string, Date>();
    for (const r of rows) {
      if (!byFamily.has(r.familyId)) byFamily.set(r.familyId, r);
      const prev = firstSeen.get(r.familyId);
      if (!prev || r.createdAt < prev) firstSeen.set(r.familyId, r.createdAt);
    }
    const items = [...byFamily.values()].map((r) => ({
      id: r.familyId,
      device: describeAgent(r.userAgent),
      ip: r.ipAddress,
      signedInAt: firstSeen.get(r.familyId) ?? r.createdAt,
      lastActiveAt: r.createdAt,
      current: r.familyId === currentFamily,
    }));
    return { items };
  }

  async revokeSession(userId: string, familyId: string) {
    const res = await this.prisma.refreshToken.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (res.count === 0) throw new NotFoundException("Session not found.");
    void this.audit.record({ actorId: userId, action: "account.session.revoke" });
    return { ok: true };
  }

  async revokeOthers(userId: string, currentFamily: string | null) {
    const res = await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentFamily ? { familyId: { not: currentFamily } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    void this.audit.record({ actorId: userId, action: "account.session.revoke_others" });
    return { ok: true, revoked: res.count };
  }

  /* ───────── two-factor management ───────── */

  /** Checks password + a current authenticator (or backup) code. */
  private async assertOwner(userId: string, dto: MfaActionDto) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u || !u.mfaEnabled || !u.mfaSecret) {
      throw new BadRequestException("Two-factor authentication is not turned on.");
    }
    if (!(await this.passwords.verify(u.passwordHash, dto.password))) {
      throw new BadRequestException("Your password is not correct.");
    }
    const okTotp = await this.mfa.verifyTotp(u.id, u.mfaSecret, dto.code);
    const ok = okTotp || (await this.mfa.consumeBackupCode(u.id, dto.code, u.mfaBackupCodes));
    if (!ok) throw new BadRequestException(AUTH_ERRORS.MFA_INVALID);
    return u;
  }

  async regenerateBackupCodes(userId: string, dto: MfaActionDto) {
    const u = await this.assertOwner(userId, dto);
    const codes = this.mfa.generateBackupCodes();
    const hashes = await this.mfa.hashBackupCodes(codes);
    await this.prisma.user.update({ where: { id: u.id }, data: { mfaBackupCodes: hashes } });
    void this.audit.record({ actorId: u.id, actorName: u.fullName, action: "account.mfa.backup_regenerate" });
    return { backupCodes: codes };
  }

  async disableMfa(userId: string, dto: MfaActionDto) {
    const u = await this.assertOwner(userId, dto);
    if (MFA_REQUIRED_ROLES.includes(u.role)) {
      throw new ForbiddenException("Your role must keep two-factor authentication turned on.");
    }
    await this.prisma.user.update({
      where: { id: u.id },
      data: { mfaEnabled: false, mfaSecret: null, mfaBackupCodes: [] },
    });
    void this.audit.record({ actorId: u.id, actorName: u.fullName, action: "account.mfa.disable" });
    void this.email.sendNotice(u.email, "Two-factor authentication was turned off", {
      heading: "Two-factor turned off",
      lines: ["Two-factor authentication was turned off on your ME_CBO account.", "If this was not you, reset your password now."],
    });
    return { ok: true };
  }

  /* ───────── recent activity ───────── */

  async activity(userId: string) {
    const { items } = await this.audit.list({ actorId: userId, limit: 15 });
    return {
      items: items.map((a) => ({
        id: a.id,
        action: a.action,
        ip: a.ip,
        device: describeAgent(a.userAgent),
        createdAt: a.createdAt,
      })),
    };
  }

  /** Reads the sign-in family out of the refresh cookie, if valid. */
  async familyFromCookie(raw: string | undefined, userId: string): Promise<string | null> {
    if (!raw) return null;
    try {
      const c = await this.tokens.verifyRefresh(raw);
      return c.sub === userId ? c.fam : null;
    } catch {
      return null;
    }
  }
}
