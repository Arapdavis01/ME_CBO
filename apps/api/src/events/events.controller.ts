import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ApiTags, ApiOperation, ApiCookieAuth } from "@nestjs/swagger";
import { EventsService } from "./events.service";
import {
  CreateEventDto,
  UpdateEventDto,
  ListEventsDto,
  CheckInDto,
  GuestCheckInDto,
  CreateProofDto,
  ReviewProofDto,
} from "./dto/event.dto";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import type { AccessClaims } from "../auth/token.service";

@ApiTags("events")
@ApiCookieAuth("me_access")
@Controller("events")
export class EventsController {
  constructor(private readonly events: EventsService) {}

  /* ─────────────────────────────────────────────────────────── */
  /*  Public list                                               */
  /* ─────────────────────────────────────────────────────────── */
  @Public()
  @Get()
  @ApiOperation({ summary: "List events (public — omits drafts)" })
  async list(@Query() dto: ListEventsDto) {
    const items = await this.events.list(dto, null);
    return { items };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Detail                                                    */
  /* ─────────────────────────────────────────────────────────── */
  @Public()
  @Get(":id")
  async detail(
    @Param("id") id: string,
    @CurrentUser() claims: AccessClaims | undefined,
  ) {
    const event = await this.events.detail(id, claims?.sub ?? null);
    return { event };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Create / update                                           */
  /* ─────────────────────────────────────────────────────────── */
  @Post()
  @RequirePermissions("events:create")
  async create(@Body() dto: CreateEventDto, @CurrentUser() claims: AccessClaims) {
    const event = await this.events.create(dto, claims.sub);
    return { event };
  }

  @Patch(":id")
  @RequirePermissions("events:update")
  async update(
    @Param("id") id: string,
    @Body() dto: UpdateEventDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    const event = await this.events.update(id, dto, {
      id: claims.sub,
      role: claims.role,
    });
    return { event };
  }

  @Delete(":id")
  @RequirePermissions("events:delete")
  async remove(@Param("id") id: string, @CurrentUser() claims: AccessClaims) {
    return this.events.remove(id, { id: claims.sub });
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  RSVP                                                      */
  /* ─────────────────────────────────────────────────────────── */
  @Post(":id/rsvp")
  async rsvp(@Param("id") id: string, @CurrentUser() claims: AccessClaims) {
    const event = await this.events.rsvp(id, claims.sub);
    return { event };
  }

  @Post(":id/rsvp/cancel")
  async cancelRsvp(@Param("id") id: string, @CurrentUser() claims: AccessClaims) {
    const event = await this.events.cancelRsvp(id, claims.sub);
    return { event };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Check-in                                                  */
  /* ─────────────────────────────────────────────────────────── */
  // Any signed-in person may check THEMSELVES in; the code on the poster is the proof.
  @Post(":id/checkin")
  async checkIn(
    @Param("id") id: string,
    @Body() dto: CheckInDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return this.events.checkIn(id, dto.token, claims.sub);
  }

  /** Public: lets a visitor with no account see which event they are checking into. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(":id/checkin-info")
  checkinInfo(@Param("id") id: string) {
    return this.events.checkinInfo(id);
  }

  /** Public: guests (non-members) check in with name + phone and the poster code. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(":id/guest-checkin")
  guestCheckin(@Param("id") id: string, @Body() dto: GuestCheckInDto) {
    return this.events.guestCheckIn(id, dto);
  }

  @Get(":id/checkin-code")
  @RequirePermissions("events:update")
  @ApiOperation({ summary: "Check-in code and QR for the poster (organisers)" })
  checkinCode(@Param("id") id: string) {
    return this.events.getCheckinCode(id);
  }

  @Post(":id/checkin-code/regenerate")
  @RequirePermissions("events:update")
  regenerateCode(@Param("id") id: string, @CurrentUser() claims: AccessClaims) {
    return this.events.regenerateCheckinCode(id, claims.sub);
  }

  @Get(":id/attendance")
  @RequirePermissions("events:update")
  attendance(@Param("id") id: string) {
    return this.events.attendance(id);
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Proof of work                                             */
  /* ─────────────────────────────────────────────────────────── */
  @Post(":id/proofs")
  async uploadProof(
    @Param("id") id: string,
    @Body() dto: CreateProofDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return this.events.uploadProof(id, claims.sub, dto);
  }

  @Get(":id/proofs/pending")
  @RequirePermissions("events:proof:verify")
  async pendingProofs(@Param("id") id: string) {
    const items = await this.events.listPendingProofs(id);
    return { items };
  }
}

/* ─── Proof review lives on its own controller ──────────────── */

@ApiTags("events")
@ApiCookieAuth("me_access")
@Controller("events/proofs")
export class ProofReviewController {
  constructor(private readonly events: EventsService) {}

  @Patch(":proofId/review")
  @RequirePermissions("events:proof:verify")
  async review(
    @Param("proofId") proofId: string,
    @Body() dto: ReviewProofDto,
    @CurrentUser() claims: AccessClaims,
  ) {
    return this.events.reviewProof(proofId, claims.sub, dto.decision);
  }
}
