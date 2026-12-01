import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { APP_GUARD } from "@nestjs/core";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { PasswordService } from "./password.service";
import { TokenService } from "./token.service";
import { MfaService } from "./mfa.service";
import { JwtAuthGuard } from "./auth.guard";
import { RbacGuard } from "./rbac.guard";
import { AccountController } from "../account/account.controller";
import { AccountService } from "../account/account.service";

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_ACCESS_SECRET,
    }),
  ],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    PasswordService,
    TokenService,
    MfaService,
    AccountService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RbacGuard },
  ],
  exports: [AuthService, TokenService, PasswordService],
})
export class AuthModule {}
