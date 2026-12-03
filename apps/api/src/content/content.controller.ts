import { Body, Controller, Delete, Get, HttpCode, Param, Patch } from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { ContentService } from "./content.service";
import { Public } from "../auth/decorators/public.decorator";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";

@ApiTags("content")
@Controller()
export class ContentController {
  constructor(private readonly content: ContentService) {}

  /** The website reads this (no sign-in). */
  @Public()
  @Get("public/content/:key")
  publicGet(@Param("key") key: string) {
    return this.content.get(key);
  }

  @ApiCookieAuth("me_access")
  @Get("admin/content/:key")
  @RequirePermissions("announcements:manage")
  adminGet(@Param("key") key: string) {
    return this.content.get(key);
  }

  @ApiCookieAuth("me_access")
  @Patch("admin/content/:key")
  @RequirePermissions("announcements:manage")
  save(@Param("key") key: string, @Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.content.set(key, body, me.sub);
  }

  @ApiCookieAuth("me_access")
  @Delete("admin/content/:key")
  @HttpCode(200)
  @RequirePermissions("announcements:manage")
  reset(@Param("key") key: string, @CurrentUser() me: AccessClaims) {
    return this.content.reset(key, me.sub);
  }
}
