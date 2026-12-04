import { ArrayMaxSize, IsArray, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength } from "class-validator";
import { Transform } from "class-transformer";

export const ROLE_VALUES = [
  "SUPER_ADMIN",
  "OPERATIONS_ADMIN",
  "FINANCE_ADMIN",
  "TEAM_LEAD",
  "MEMBER",
  "ICT_MANAGER",
  "VICE_CHAIRPERSON",
  "ASSISTANT_SECRETARY",
  "COMMITTEE_MEMBER",
] as const;

export class SetRolePermissionsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  permissions!: string[];
}

export class UpdateUserDto {
  @IsOptional()
  @IsIn(ROLE_VALUES)
  role?: (typeof ROLE_VALUES)[number];

  @IsOptional()
  @IsIn(["ACTIVE", "SUSPENDED"])
  status?: "ACTIVE" | "SUSPENDED";
}

export class ListUsersDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(80)
  q?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{1,5}$/)
  page?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{1,3}$/)
  limit?: string;
}

export const RECOVERY_ACTIONS = ["reset-link", "reset-mfa", "unlock", "sign-out", "resend-invite"] as const;
export type RecoveryAction = (typeof RECOVERY_ACTIONS)[number];

export class RecoveryDto {
  @IsIn(RECOVERY_ACTIONS as unknown as string[])
  action!: RecoveryAction;
}

export class UpdateEmailDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
