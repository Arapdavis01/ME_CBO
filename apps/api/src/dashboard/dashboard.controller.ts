import { Controller, Get } from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { DashboardService } from "./dashboard.service";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";

@ApiTags("dashboard")
@ApiCookieAuth("me_access")
@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** One call that powers the signed-in home screen. What you get depends on your role. */
  @Get("summary")
  async summary(@CurrentUser() claims: AccessClaims) {
    return this.dashboard.summary(claims);
  }
}
