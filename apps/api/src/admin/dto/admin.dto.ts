import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { Transform } from "class-transformer";

export const ROLE_VALUES = [
  "SUPER_ADMIN",
  "OPERATIONS_ADMIN",
  "FINANCE_ADMIN",
  "TEAM_LEAD",
  "MEMBER",
  "ICT_MANAGER",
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
}
