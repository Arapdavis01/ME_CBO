import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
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
import type { UpdateUserDto } from "./dto/admin.dto";

type Actor = { sub: string; role: Role };

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly registry: PermissionsRegistry,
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

  async users(q?: string) {
    return this.prisma.user.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      take: 300,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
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
}
