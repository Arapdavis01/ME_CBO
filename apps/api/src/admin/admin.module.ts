import { Module } from "@nestjs/common";
import { EmailModule } from "../email/email.module";
import { MembersModule } from "../members/members.module";
import { AdminController, AccessController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { PermissionsRegistry } from "./permissions.registry";

@Module({
  imports: [EmailModule, MembersModule],
  controllers: [AdminController, AccessController],
  providers: [AdminService, PermissionsRegistry],
})
export class AdminModule {}
