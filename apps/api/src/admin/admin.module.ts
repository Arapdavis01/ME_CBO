import { Module } from "@nestjs/common";
import { AdminController, AccessController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { PermissionsRegistry } from "./permissions.registry";

@Module({
  controllers: [AdminController, AccessController],
  providers: [AdminService, PermissionsRegistry],
})
export class AdminModule {}
