import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from "class-validator";

export const AUDIENCES = ["ALL", "ROLES", "USERS"] as const;

export class SendNotificationDto {
  @IsIn(AUDIENCES)
  audience!: (typeof AUDIENCES)[number];

  /** Used when audience = ROLES. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  roles?: string[];

  /** Used when audience = USERS. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID("all", { each: true })
  userIds?: string[];

  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  message!: string;

  /** Optional in-app path the bell item opens, for example /events. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/^(\/[A-Za-z0-9\-._~\/?=&%#]*|https?:\/\/\S+)$/, { message: "Link must start with / or https://" })
  href?: string;

  @IsBoolean()
  inApp!: boolean;

  @IsBoolean()
  email!: boolean;
}
