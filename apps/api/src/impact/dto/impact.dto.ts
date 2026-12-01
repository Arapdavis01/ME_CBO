import {
  IsEnum,
  IsIn,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { CertificateType, ImpactType } from "@prisma/client";

/* ─── Log an impact entry ──────────────────────────────────── */

export class CreateImpactLogDto {
  @ApiProperty({ enum: ["TREES_PLANTED", "WASTE_COLLECTED", "HOURS_VOLUNTEERED", "EVENT_ATTENDED", "CARBON_OFFSET"] })
  @IsEnum(["TREES_PLANTED", "WASTE_COLLECTED", "HOURS_VOLUNTEERED", "EVENT_ATTENDED", "CARBON_OFFSET"] as const)
  type!: ImpactType;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0.1)
  @Max(100000)
  value!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

/* ─── Admin records impact for a member ─────────────────────── */

export class RecordImpactDto extends CreateImpactLogDto {
  @ApiProperty({ description: "The member the impact is recorded for" })
  @IsUUID()
  userId!: string;
}

/* ─── Member submits an activity for approval ─────────────────── */

const CLAIM_TYPES = ["TREES_PLANTED", "WASTE_COLLECTED", "HOURS_VOLUNTEERED", "EVENT_ATTENDED"] as const;

export class SubmitClaimDto {
  @ApiProperty({ enum: CLAIM_TYPES })
  @IsIn(CLAIM_TYPES)
  type!: (typeof CLAIM_TYPES)[number];

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0.1)
  @Max(10000)
  value!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ReviewClaimDto {
  @ApiProperty({ enum: ["APPROVED", "REJECTED"] })
  @IsIn(["APPROVED", "REJECTED"])
  decision!: "APPROVED" | "REJECTED";

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

/* ─── Member picker query ──────────────────────────────────── */

export class MemberSearchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;
}

/* ─── History query ────────────────────────────────────────── */

export class HistoryQueryDto {
  @ApiPropertyOptional({ example: 6, description: "Number of months, 1–24" })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(24)
  months?: number;
}

/* ─── Certificate issuance ─────────────────────────────────── */

export class IssueCertificateDto {
  @ApiProperty({ enum: ["VOLUNTEER_HOURS", "TREES_PLANTED", "WASTE_COLLECTED", "ANNUAL_IMPACT"] })
  @IsEnum(["VOLUNTEER_HOURS", "TREES_PLANTED", "WASTE_COLLECTED", "ANNUAL_IMPACT"] as const)
  type!: CertificateType;

  @ApiPropertyOptional({ example: "2025-01-01T00:00:00Z", description: "Period start (defaults to Jan 1 of current year)" })
  @IsOptional()
  @IsISO8601()
  periodFrom?: string;

  @ApiPropertyOptional({ example: "2025-12-31T23:59:59Z", description: "Period end (defaults to now)" })
  @IsOptional()
  @IsISO8601()
  periodTo?: string;
}

/* ─── Response shapes ──────────────────────────────────────── */

export type ClaimResponse = {
  id: string;
  userId: string;
  memberName: string;
  type: ImpactType;
  value: number;
  notes: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type ImpactMetricResponse = {
  treesPlanted: number;
  wasteCollectedKg: number;
  volunteerHours: number;
  eventsAttended: number;
  carbonOffsetKg: number;
};

export type BadgeResponse = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedAt: string | null;
  progress: { current: number; target: number };
};

export type HistoryPointResponse = {
  month: string; // "2024-01"
  trees: number;
  wasteKg: number;
  hours: number;
};

export type CertificateResponse = {
  id: string;
  type: CertificateType;
  title: string;
  issuedAt: string;
  periodFrom: string;
  periodTo: string;
  memberName: string;
  verificationCode: string;
  metrics: ImpactMetricResponse;
};
