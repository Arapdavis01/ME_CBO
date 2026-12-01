import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from "class-validator";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class UpdateProfileDto {
  @IsOptional() @Transform(trim) @IsString() @Length(2, 120)
  fullName?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(30)
  phone?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  location?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(600)
  bio?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(40, { each: true })
  skills?: string[];
}

export class ChangePasswordDto {
  @IsString() @MinLength(1) @MaxLength(200)
  currentPassword!: string;

  @IsString() @MinLength(12) @MaxLength(200)
  newPassword!: string;
}

/** Used for sensitive MFA actions: proves it is really the account owner. */
export class MfaActionDto {
  @IsString() @MinLength(1) @MaxLength(200)
  password!: string;

  /** 6-digit authenticator code or a backup code. */
  @IsString() @MinLength(6) @MaxLength(20)
  code!: string;
}
