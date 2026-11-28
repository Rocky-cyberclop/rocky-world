import { LookupKind } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Trims strings coming from the admin form. */
const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

// ---------- Applications ----------

export class CreateApplicationDto {
  /** Company name; created automatically if it doesn't exist yet. */
  @IsOptional() @IsString() @MaxLength(200) @Trim() companyName?: string;
  @IsString() @MinLength(1) @MaxLength(300) @Trim() jobTitle: string;
  @IsOptional() @IsString() @MaxLength(2000) @Trim() link?: string;
  @IsOptional() @IsString() @MaxLength(100) @Trim() source?: string;
  @IsOptional() @IsString() @MaxLength(50) @Trim() level?: string;
  @IsString() @MinLength(1) @MaxLength(50) @Trim() stage: string;
  @IsString() @MinLength(1) @MaxLength(50) @Trim() result: string;
  /** ISO date, e.g. 2026-11-28 */
  @IsOptional() @IsDateString() appliedAt?: string;
  @IsOptional() @IsString() @MaxLength(5000) note?: string;
}

/** All fields optional. Send null (or "") to clear a field. */
export class UpdateApplicationDto {
  @IsOptional() @IsString() @MaxLength(200) @Trim() companyName?: string | null;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(300) @Trim() jobTitle?: string;
  @IsOptional() @IsString() @MaxLength(2000) @Trim() link?: string | null;
  @IsOptional() @IsString() @MaxLength(100) @Trim() source?: string | null;
  @IsOptional() @IsString() @MaxLength(50) @Trim() level?: string | null;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(50) @Trim() stage?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(50) @Trim() result?: string;
  @IsOptional() @IsDateString() appliedAt?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) note?: string | null;
  /** Note saved on the timeline when stage/result changes, e.g. "HR called, interview Monday". */
  @IsOptional() @IsString() @MaxLength(2000) eventNote?: string;
}

export const SORT_KEYS = ['updatedAt', 'appliedAt', 'createdAt', 'company', 'jobTitle', 'stage'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export class ListApplicationsQuery {
  /** Searches job title, company, source and note. */
  @IsOptional() @IsString() @MaxLength(200) @Trim() search?: string;
  @IsOptional() @IsString() stage?: string;
  @IsOptional() @IsString() result?: string;
  @IsOptional() @IsString() level?: string;
  @IsOptional() @IsString() source?: string;
  @IsOptional() @Type(() => Number) @IsInt() companyId?: number;
  /** true = only open applications with no update for STALE_DAYS days */
  @IsOptional() @IsIn(['true', 'false']) stale?: 'true' | 'false';
  @IsOptional() @IsIn(SORT_KEYS) sort: SortKey = 'updatedAt';
  @IsOptional() @IsIn(['asc', 'desc']) order: 'asc' | 'desc' = 'desc';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 50;
}

// ---------- Companies ----------

export class CreateCompanyDto {
  @IsString() @MinLength(1) @MaxLength(200) @Trim() name: string;
  @IsOptional() @IsBoolean() isBlacklisted?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
}

export class UpdateCompanyDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(200) @Trim() name?: string;
  @IsOptional() @IsBoolean() isBlacklisted?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) note?: string | null;
}

export class ListCompaniesQuery {
  @IsOptional() @IsString() @MaxLength(200) @Trim() search?: string;
  @IsOptional() @IsIn(['true', 'false']) blacklisted?: 'true' | 'false';
}

// ---------- Lookups (dropdown lists) ----------

export class CreateLookupDto {
  @IsEnum(LookupKind) kind: LookupKind;
  @IsString() @MinLength(1) @MaxLength(100) @Trim() value: string;
  @IsOptional() @IsInt() sortOrder?: number;
}

export class UpdateLookupDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) @Trim() value?: string;
  @IsOptional() @IsInt() sortOrder?: number;
}
