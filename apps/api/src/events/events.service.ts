import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { AuditService } from "../audit/audit.service";
import { NotificationsService } from "../notifications/notifications.service";
import type { Event, Prisma } from "@prisma/client";
import type {
  CreateEventDto,
  UpdateEventDto,
  ListEventsDto,
  CreateProofDto,
  GuestCheckInDto,
  EventResponse,
} from "./dto/event.dto";
import { randomBytes } from "node:crypto";
import * as qrcode from "qrcode";

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ─────────────────────────────────────────────────────────── */
  /*  List                                                      */
  /* ─────────────────────────────────────────────────────────── */
  async list(dto: ListEventsDto, userId: string | null): Promise<EventResponse[]> {
    const where: Prisma.EventWhereInput = {
      ...(dto.category ? { category: dto.category } : {}),
      ...(dto.status ? { status: dto.status } : { status: { not: "DRAFT" } }),
    };

    const events = await this.prisma.event.findMany({
      where,
      orderBy: { startsAt: "asc" },
      include: {
        rsvps: userId ? { where: { userId } } : false,
        _count: { select: { rsvps: { where: { status: "GOING" } } } },
      },
      take: 200,
    });

    return events.map((e) => this.toResponse(e, e.rsvps?.[0]?.status ?? null));
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Detail                                                    */
  /* ─────────────────────────────────────────────────────────── */
  async detail(id: string, userId: string | null): Promise<EventResponse> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        rsvps: userId ? { where: { userId } } : false,
        _count: { select: { rsvps: { where: { status: "GOING" } } } },
      },
    });
    if (!event) throw new NotFoundException("Event not found");
    if (event.status === "DRAFT" && !userId) throw new NotFoundException("Event not found");
    return this.toResponse(event, event.rsvps?.[0]?.status ?? null);
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Create                                                    */
  /* ─────────────────────────────────────────────────────────── */
  async create(dto: CreateEventDto, actorId: string): Promise<EventResponse> {
    if (new Date(dto.endsAt) <= new Date(dto.startsAt)) {
      throw new BadRequestException("endsAt must be after startsAt");
    }

    const checkInCode = await this.generateUniqueCheckInCode();
    const event = await this.prisma.event.create({
      data: {
        title: dto.title,
        description: dto.description,
        location: dto.location,
        lat: dto.lat,
        lng: dto.lng,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        category: dto.category,
        capacity: dto.capacity,
        coverImageUrl: dto.coverImageUrl ?? null,
        checkInCode,
        createdById: actorId,
        status: dto.publish ? "PUBLISHED" : "DRAFT",
      },
    });

    void this.audit.record({
      actorId,
      action: "events.create",
      target: event.id,
      metadata: { title: event.title },
    });

    if (event.status === "PUBLISHED") {
      void this.notifications.notifyAll(
        {
          kind: "EVENT",
          title: `New event: ${event.title}`,
          body: `${event.location} · ${event.startsAt.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}`,
          href: `/events/${event.id}`,
        },
        actorId,
      );
    }

    return this.toResponse(event, null);
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Update                                                    */
  /* ─────────────────────────────────────────────────────────── */
  async update(
    id: string,
    dto: UpdateEventDto,
    actor: { id: string; role: string },
  ): Promise<EventResponse> {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Event not found");

    const isAdmin = ["SUPER_ADMIN", "OPERATIONS_ADMIN", "ICT_MANAGER"].includes(actor.role);
    if (!isAdmin && existing.createdById !== actor.id) {
      throw new ForbiddenException("You can only edit events you created");
    }

    const starts = dto.startsAt ? new Date(dto.startsAt) : existing.startsAt;
    const ends = dto.endsAt ? new Date(dto.endsAt) : existing.endsAt;
    if (ends <= starts) throw new BadRequestException("endsAt must be after startsAt");

    const updated = await this.prisma.event.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.location !== undefined && { location: dto.location }),
        ...(dto.lat !== undefined && { lat: dto.lat }),
        ...(dto.lng !== undefined && { lng: dto.lng }),
        ...(dto.startsAt !== undefined && { startsAt: starts }),
        ...(dto.endsAt !== undefined && { endsAt: ends }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.capacity !== undefined && { capacity: dto.capacity }),
        ...(dto.coverImageUrl !== undefined && { coverImageUrl: dto.coverImageUrl }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });

    void this.audit.record({
      actorId: actor.id,
      action: "events.update",
      target: id,
      metadata: { fields: Object.keys(dto) },
    });

    return this.toResponse(updated, null);
  }

  /**
   * Deletes an event that has no attendance records. Events people already
   * attended must be set to "Cancelled" instead, so impact history stays correct.
   */
  async remove(id: string, actor: { id: string }): Promise<{ ok: true }> {
    const existing = await this.prisma.event.findUnique({ where: { id }, select: { id: true, title: true } });
    if (!existing) throw new NotFoundException("Event not found");

    const [checkIns, guests] = await Promise.all([
      this.prisma.checkIn.count({ where: { eventId: id } }),
      this.prisma.eventGuest.count({ where: { eventId: id } }),
    ]);
    if (checkIns > 0 || guests > 0) {
      throw new BadRequestException(
        "People have already checked in to this event, so it cannot be deleted. Set its status to Cancelled instead.",
      );
    }

    await this.prisma.$transaction([
      this.prisma.eventGuest.deleteMany({ where: { eventId: id } }),
      this.prisma.event.delete({ where: { id } }),
    ]);

    void this.audit.record({
      actorId: actor.id,
      action: "events.delete",
      target: id,
      metadata: { title: existing.title },
    });
    return { ok: true };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  RSVP                                                      */
  /* ─────────────────────────────────────────────────────────── */
  async rsvp(eventId: string, userId: string): Promise<EventResponse> {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
        include: { _count: { select: { rsvps: { where: { status: "GOING" } } } } },
      });
      if (!event) throw new NotFoundException("Event not found");
      if (event.status !== "PUBLISHED" && event.status !== "ONGOING") {
        throw new BadRequestException("Event is not open for RSVP");
      }

      const going = event._count.rsvps;
      const status = going < event.capacity ? "GOING" : "WAITLIST";

      await tx.rsvp.upsert({
        where: { eventId_userId: { eventId, userId } },
        create: { eventId, userId, status },
        update: { status },
      });

      return this.detailWithinTx(tx, eventId, userId);
    });
  }

  async cancelRsvp(eventId: string, userId: string): Promise<EventResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.rsvp.findUnique({
        where: { eventId_userId: { eventId, userId } },
      });
      if (!existing) throw new NotFoundException("No RSVP found");

      const wasGoing = existing.status === "GOING";
      await tx.rsvp.update({
        where: { eventId_userId: { eventId, userId } },
        data: { status: "CANCELLED" },
      });

      if (wasGoing) {
        const next = await tx.rsvp.findFirst({
          where: { eventId, status: "WAITLIST" },
          orderBy: { createdAt: "asc" },
        });
        if (next) {
          await tx.rsvp.update({
            where: { id: next.id },
            data: { status: "GOING" },
          });
        }
      }

      return this.detailWithinTx(tx, eventId, userId);
    });
  }

  private async detailWithinTx(
    tx: Prisma.TransactionClient,
    eventId: string,
    userId: string,
  ): Promise<EventResponse> {
    const event = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      include: {
        rsvps: { where: { userId } },
        _count: { select: { rsvps: { where: { status: "GOING" } } } },
      },
    });
    return this.toResponse(event, event.rsvps?.[0]?.status ?? null);
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Check-in                                                  */
  /* ─────────────────────────────────────────────────────────── */
  /** Shared by member and guest check-in: event exists, is open, and the code matches. */
  private async assertCheckinOpen(eventId: string, token: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, checkInCode: true, status: true, startsAt: true, endsAt: true },
    });
    if (!event) throw new NotFoundException("Event not found");
    if (event.status === "CANCELLED") throw new BadRequestException("Event cancelled");
    if (event.status === "DRAFT") throw new BadRequestException("This event is not open yet");

    // Check-in opens 2 hours before the start and closes 6 hours after the end.
    const now = Date.now();
    if (now < event.startsAt.getTime() - 2 * 3600_000) {
      throw new BadRequestException("Check-in has not opened yet. It opens 2 hours before the event.");
    }
    if (now > event.endsAt.getTime() + 6 * 3600_000) {
      throw new BadRequestException("Check-in for this event has closed.");
    }
    if (token.trim().toUpperCase() !== event.checkInCode.toUpperCase()) {
      throw new BadRequestException("Invalid check-in code");
    }
    return event;
  }

  async checkIn(
    eventId: string,
    token: string,
    userId: string,
  ): Promise<{ alreadyCheckedIn: boolean }> {
    await this.assertCheckinOpen(eventId, token);

    const existing = await this.prisma.checkIn.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });
    if (existing) return { alreadyCheckedIn: true };

    await this.prisma.$transaction([
      this.prisma.checkIn.create({ data: { eventId, userId, method: "code" } }),
      // Counts towards "Events attended" on the dashboard.
      this.prisma.impactLog.create({
        data: { userId, eventId, type: "EVENT_ATTENDED", value: 1, notes: "Checked in", createdById: userId },
      }),
    ]);
    void this.audit.record({ actorId: userId, action: "events.checkin", target: eventId });
    return { alreadyCheckedIn: false };
  }

  /** Public: what the check-in landing page shows (never includes the code). */
  async checkinInfo(eventId: string) {
    const e = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, location: true, startsAt: true, endsAt: true, status: true },
    });
    if (!e || e.status === "DRAFT") throw new NotFoundException("Event not found");
    const now = Date.now();
    const opens = e.startsAt.getTime() - 2 * 3600_000;
    const closes = e.endsAt.getTime() + 6 * 3600_000;
    return {
      id: e.id,
      title: e.title,
      location: e.location,
      startsAt: e.startsAt.toISOString(),
      status: e.status,
      open: e.status !== "CANCELLED" && now >= opens && now <= closes,
    };
  }

  /** Public: a visitor without an account checks in with name and phone. */
  async guestCheckIn(eventId: string, dto: GuestCheckInDto): Promise<{ alreadyCheckedIn: boolean }> {
    await this.assertCheckinOpen(eventId, dto.code);

    const phone = dto.phone.replace(/[^\d+]/g, "");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) {
      throw new BadRequestException("Enter a valid phone number.");
    }
    // Normalise 07xx / 7xx / +2547xx to the same number so one person cannot sign in twice.
    const key = digits.length === 10 && digits.startsWith("0") ? `254${digits.slice(1)}` : digits.length === 9 ? `254${digits}` : digits;

    const count = await this.prisma.eventGuest.count({ where: { eventId } });
    if (count >= 2000) throw new BadRequestException("Check-in is full for this event.");

    const existing = await this.prisma.eventGuest.findUnique({
      where: { eventId_phone: { eventId, phone: key } },
    });
    if (existing) return { alreadyCheckedIn: true };

    await this.prisma.eventGuest.create({
      data: {
        eventId,
        phone: key,
        fullName: dto.fullName.trim(),
        location: dto.location?.trim() || null,
      },
    });
    return { alreadyCheckedIn: false };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Organiser tools: code, QR, attendance                      */
  /* ─────────────────────────────────────────────────────────── */
  private checkinUrl(eventId: string, code: string): string {
    const site = process.env.APP_ORIGIN?.split(",")[0]?.trim().replace(/\/+$/, "") ?? "http://localhost:3000";
    return `${site}/check-in/${eventId}?code=${encodeURIComponent(code)}`;
  }

  async getCheckinCode(eventId: string) {
    const e = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, location: true, startsAt: true, endsAt: true, checkInCode: true, status: true },
    });
    if (!e) throw new NotFoundException("Event not found");
    const url = this.checkinUrl(e.id, e.checkInCode);
    const qrDataUrl = await qrcode.toDataURL(url, { width: 640, margin: 1, errorCorrectionLevel: "H" });
    return {
      code: e.checkInCode,
      url,
      qrDataUrl,
      event: {
        id: e.id,
        title: e.title,
        location: e.location,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt.toISOString(),
        status: e.status,
      },
    };
  }

  /** New code (and QR) if the old one was shared too widely. Earlier check-ins stay. */
  async regenerateCheckinCode(eventId: string, actorId: string) {
    const exists = await this.prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!exists) throw new NotFoundException("Event not found");
    const code = await this.generateUniqueCheckInCode();
    await this.prisma.event.update({ where: { id: eventId }, data: { checkInCode: code } });
    void this.audit.record({ actorId, action: "events.checkin_code.regenerate", target: eventId });
    return this.getCheckinCode(eventId);
  }

  async attendance(eventId: string) {
    const rows = await this.prisma.checkIn.findMany({
      where: { eventId },
      orderBy: { checkedAt: "desc" },
      take: 500,
    });
    const guests = await this.prisma.eventGuest.findMany({
      where: { eventId },
      orderBy: { checkedAt: "desc" },
      take: 500,
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.userId) } },
      select: { id: true, fullName: true, location: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    const items = [
      ...rows.map((r) => ({
        id: r.id,
        kind: "member" as const,
        fullName: byId.get(r.userId)?.fullName ?? "Member",
        location: byId.get(r.userId)?.location ?? null,
        phone: null as string | null,
        checkedAt: r.checkedAt.toISOString(),
      })),
      ...guests.map((g) => ({
        id: g.id,
        kind: "guest" as const,
        fullName: g.fullName,
        location: g.location,
        phone: g.phone,
        checkedAt: g.checkedAt.toISOString(),
      })),
    ].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
    return { total: items.length, members: rows.length, guests: guests.length, items };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Proof of work (offline-safe, idempotent)                  */
  /* ─────────────────────────────────────────────────────────── */
  async uploadProof(
    eventId: string,
    userId: string,
    dto: CreateProofDto,
  ): Promise<{ proofId: string; alreadyExisted: boolean }> {
    const existing = await this.prisma.proofOfWork.findUnique({
      where: { clientId: dto.clientId },
    });
    if (existing) {
      return { proofId: existing.id, alreadyExisted: true };
    }

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, status: true },
    });
    if (!event) throw new NotFoundException("Event not found");

    const { buffer, mimeType } = await this.decodeImage(dto.photoDataUrl);

    const upload = await this.storage.upload({
      buffer,
      mimeType,
      filename: `proof-${dto.clientId}.${mimeType.split("/")[1] ?? "jpg"}`,
      folder: `events/${eventId}/proofs`,
    });

    const proof = await this.prisma.proofOfWork.create({
      data: {
        clientId: dto.clientId,
        eventId,
        userId,
        photoUrl: upload.url,
        photoKey: upload.key,
        lat: dto.lat,
        lng: dto.lng,
        notes: dto.notes ?? null,
        capturedAt: new Date(dto.capturedAt),
      },
    });

    void this.audit.record({
      actorId: userId,
      action: "events.proof.upload",
      target: proof.id,
      metadata: { eventId, size: upload.size },
    });

    return { proofId: proof.id, alreadyExisted: false };
  }

  async listPendingProofs(eventId: string) {
    return this.prisma.proofOfWork.findMany({
      where: { eventId, status: "PENDING" },
      orderBy: { capturedAt: "asc" },
      select: {
        id: true, photoUrl: true, lat: true, lng: true,
        notes: true, capturedAt: true, userId: true, clientId: true,
      },
    });
  }

  async reviewProof(
    proofId: string,
    actorId: string,
    decision: "VERIFIED" | "REJECTED",
  ) {
    const proof = await this.prisma.proofOfWork.update({
      where: { id: proofId },
      data: { status: decision, reviewedById: actorId, reviewedAt: new Date() },
    });
    void this.audit.record({
      actorId,
      action: `events.proof.${decision.toLowerCase()}`,
      target: proofId,
    });
    return { ok: true };
  }

  /* ─────────────────────────────────────────────────────────── */
  /*  Helpers                                                   */
  /* ─────────────────────────────────────────────────────────── */
  private toResponse(
    e: Event & { _count?: { rsvps: number } },
    myRsvp: "GOING" | "WAITLIST" | "CANCELLED" | null,
  ): EventResponse {
    return {
      id: e.id,
      title: e.title,
      description: e.description,
      location: e.location,
      site: { lat: e.lat, lng: e.lng },
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      status: e.status,
      category: e.category,
      capacity: e.capacity,
      attending: e._count?.rsvps ?? 0,
      myRsvp:
        myRsvp === "GOING"
          ? "GOING"
          : myRsvp === "WAITLIST"
            ? "WAITLIST"
            : "NONE",
      coverImageUrl: e.coverImageUrl,
    };
  }

  private async generateUniqueCheckInCode(): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(3).toString("hex").toUpperCase().slice(0, 4);
      const code = `MECBO-${year}-${suffix}`;
      const clash = await this.prisma.event.findUnique({ where: { checkInCode: code } });
      if (!clash) return code;
    }
    throw new Error("Could not generate unique check-in code");
  }

  private async decodeImage(dataUrl: string): Promise<{ buffer: Buffer; mimeType: string }> {
    if (dataUrl.startsWith("http://") || dataUrl.startsWith("https://")) {
      const res = await fetch(dataUrl);
      if (!res.ok) throw new BadRequestException("Could not fetch image");
      const mimeType = res.headers.get("content-type") ?? "image/jpeg";
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 8 * 1024 * 1024) throw new BadRequestException("Image too large (max 8 MB)");
      return { buffer: buf, mimeType };
    }

    const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
    if (!match || !match[1] || !match[2]) {
      throw new BadRequestException("Invalid image data URL");
    }
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 8 * 1024 * 1024) throw new BadRequestException("Image too large (max 8 MB)");
    return { buffer, mimeType: match[1] };
  }
}
