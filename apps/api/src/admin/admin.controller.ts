import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { AdminService } from "./admin.service";
import { ListUsersDto, RecoveryDto, SetRolePermissionsDto, UpdateUserDto } from "./dto/admin.dto";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";
import { permissionsFor } from "../auth/permissions";

@ApiTags("admin")
@ApiCookieAuth("me_access")
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("roles")
  @RequirePermissions("admin:roles:manage")
  roles() {
    return this.admin.roles();
  }

  @Patch("roles/:role")
  @RequirePermissions("admin:roles:manage")
  setRole(
    @Param("role") role: string,
    @Body() dto: SetRolePermissionsDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return this.admin.setRolePermissions(role, dto.permissions, claims.sub);
  }

  @Post("roles/:role/reset")
  @HttpCode(200)
  @RequirePermissions("admin:roles:manage")
  reset(@Param("role") role: string, @CurrentUser() claims: AccessClaims) {
    return this.admin.resetRole(role, claims.sub);
  }

  @Get("users")
  @RequirePermissions("admin:users:manage")
  async users(@Query() q: ListUsersDto) {
    return { items: await this.admin.users(q.q) };
  }

  @Patch("users/:id")
  @RequirePermissions("admin:users:manage")
  async updateUser(
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return { user: await this.admin.updateUser(id, dto, { sub: claims.sub, role: claims.role }) };
  }

  @Post("users/:id/recovery")
  @HttpCode(200)
  @RequirePermissions("admin:users:manage")
  recover(
    @Param("id") id: string,
    @Body() dto: RecoveryDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return this.admin.recover(id, dto.action, { sub: claims.sub, role: claims.role });
  }
}

/** What the signed-in person is allowed to do right now (drives the menus). */
@ApiTags("admin")
@ApiCookieAuth("me_access")
@Controller("access")
export class AccessController {
  @Get("me")
  me(@CurrentUser() claims: AccessClaims) {
    return { role: claims.role, permissions: permissionsFor(claims.role) };
  }
}
