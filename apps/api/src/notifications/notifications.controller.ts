import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { NotificationsService } from "./notifications.service";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";

/** Any signed-in person can read their own notifications (no extra permission). */
@ApiTags("notifications")
@ApiCookieAuth("me_access")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() me: AccessClaims, @Query("limit") limit?: string) {
    return this.notifications.list(me.sub, Number(limit) || 25);
  }

  @Get("unread-count")
  async count(@CurrentUser() me: AccessClaims) {
    return { unread: await this.notifications.unread(me.sub) };
  }

  @Post("read-all")
  @HttpCode(200)
  readAll(@CurrentUser() me: AccessClaims) {
    return this.notifications.markAllRead(me.sub);
  }

  @Post(":id/read")
  @HttpCode(200)
  read(@CurrentUser() me: AccessClaims, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.notifications.markRead(me.sub, id);
  }
}
