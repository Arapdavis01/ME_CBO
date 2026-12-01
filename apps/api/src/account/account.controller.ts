import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request } from "express";
import { AccountService } from "./account.service";
import { ChangePasswordDto, MfaActionDto, UpdateProfileDto } from "./dto/account.dto";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { REFRESH_COOKIE } from "../auth/auth.constants";
import type { AccessClaims } from "../auth/token.service";

/** Every signed-in person manages their own account; no extra permission is needed. */
@Controller("account")
export class AccountController {
  constructor(private readonly account: AccountService) {}

  private family(req: Request, me: AccessClaims) {
    return this.account.familyFromCookie(req.cookies?.[REFRESH_COOKIE] as string | undefined, me.sub);
  }

  @Get("profile")
  profile(@CurrentUser() me: AccessClaims) {
    return this.account.profile(me.sub);
  }

  @Patch("profile")
  update(@CurrentUser() me: AccessClaims, @Body() dto: UpdateProfileDto) {
    return this.account.updateProfile(me.sub, dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("password")
  @HttpCode(200)
  async password(@CurrentUser() me: AccessClaims, @Body() dto: ChangePasswordDto, @Req() req: Request) {
    return this.account.changePassword(me.sub, dto, await this.family(req, me));
  }

  @Get("sessions")
  async sessions(@CurrentUser() me: AccessClaims, @Req() req: Request) {
    return this.account.sessions(me.sub, await this.family(req, me));
  }

  @Post("sessions/revoke-others")
  @HttpCode(200)
  async revokeOthers(@CurrentUser() me: AccessClaims, @Req() req: Request) {
    return this.account.revokeOthers(me.sub, await this.family(req, me));
  }

  @Delete("sessions/:id")
  revoke(@CurrentUser() me: AccessClaims, @Param("id") id: string) {
    return this.account.revokeSession(me.sub, id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("mfa/backup-codes")
  @HttpCode(200)
  backupCodes(@CurrentUser() me: AccessClaims, @Body() dto: MfaActionDto) {
    return this.account.regenerateBackupCodes(me.sub, dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("mfa/disable")
  @HttpCode(200)
  disable(@CurrentUser() me: AccessClaims, @Body() dto: MfaActionDto) {
    return this.account.disableMfa(me.sub, dto);
  }

  @Get("activity")
  activity(@CurrentUser() me: AccessClaims) {
    return this.account.activity(me.sub);
  }
}
