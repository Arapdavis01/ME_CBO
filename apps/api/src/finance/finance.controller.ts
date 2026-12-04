import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException } from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { FinanceService } from "./finance.service";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";

/**
 * Finance is for officers only. Every route needs a finance permission, so the
 * ICT Manager decides (in Roles & permissions) who can see and record money.
 */
@ApiTags("finance")
@ApiCookieAuth("me_access")
@Controller("finance")
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get("config")
  @RequirePermissions("finance:read")
  config() {
    return this.finance.config();
  }

  @Get("summary")
  @RequirePermissions("finance:read")
  async summary() {
    return { summary: await this.finance.summary() };
  }

  @Get("entries")
  @RequirePermissions("finance:read")
  list(@Query() q: Record<string, string | undefined>) {
    return this.finance.list(q);
  }

  @Post("entries")
  @RequirePermissions("finance:manage")
  create(@Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.finance.create(body, { id: me.sub });
  }

  @Post("entries/:id/approve")
  @HttpCode(200)
  @RequirePermissions("finance:approve")
  approve(@Param("id", new ParseUUIDPipe()) id: string, @CurrentUser() me: AccessClaims) {
    return this.finance.approve(id, { id: me.sub });
  }

  @Post("entries/:id/reject")
  @HttpCode(200)
  @RequirePermissions("finance:approve")
  reject(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.finance.reject(id, body, { id: me.sub });
  }

  @Post("entries/:id/void")
  @HttpCode(200)
  @RequirePermissions("finance:approve")
  voidEntry(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.finance.voidEntry(id, body, { id: me.sub });
  }

  @Get("members")
  @RequirePermissions("finance:read")
  members(@Query("year") year?: string) {
    return this.finance.members(year);
  }

  @Get("budget")
  @RequirePermissions("finance:read")
  budget(@Query("year") year?: string) {
    return this.finance.budget(year);
  }

  @Post("budget")
  @HttpCode(200)
  @RequirePermissions("finance:manage")
  setBudget(@Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.finance.setBudget(body, { id: me.sub });
  }

  /* ── Online payments (M-Pesa STK push): prepared, NOT switched on ── */

  @Get("online-payments")
  @RequirePermissions("finance:read")
  online() {
    const has = (k: string) => Boolean(process.env[k]);
    return {
      enabled: false,
      provider: "Safaricom Daraja (M-Pesa STK push)",
      message: "Waiting for the official Safaricom / KCB keys. Nothing is sent until the CBO switches this on.",
      keys: {
        MPESA_CONSUMER_KEY: has("MPESA_CONSUMER_KEY"),
        MPESA_CONSUMER_SECRET: has("MPESA_CONSUMER_SECRET"),
        MPESA_SHORTCODE: has("MPESA_SHORTCODE"),
        MPESA_PASSKEY: has("MPESA_PASSKEY"),
        MPESA_CALLBACK_URL: has("MPESA_CALLBACK_URL"),
      },
    };
  }

  @Post("online-payments/stk-push")
  @HttpCode(503)
  @RequirePermissions("finance:manage")
  stkPush() {
    throw new ServiceUnavailableException("Online M-Pesa payments are not active yet. Record the payment by hand instead.");
  }
}
