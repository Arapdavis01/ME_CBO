import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { applyOverrides } from "../auth/permissions";

/**
 * Keeps the in-memory permission table in step with the database, so a change
 * made in the "Roles & permissions" panel takes effect without a redeploy.
 */
@Injectable()
export class PermissionsRegistry implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PermissionsRegistry.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.refresh();
    // Safety net in case the API runs on more than one instance.
    this.timer = setInterval(() => void this.refresh(), 30_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async refresh(): Promise<void> {
    try {
      const rows = await this.prisma.rolePermission.findMany();
      applyOverrides(rows);
    } catch (err) {
      // Table not created yet, or database briefly unreachable: keep what we have.
      this.logger.warn(`Could not load permission overrides: ${(err as Error).message}`);
    }
  }
}
