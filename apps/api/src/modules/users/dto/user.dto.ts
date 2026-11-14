import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import type { ThemePreference } from '@wysp/shared';

const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const bool = ({ value }: { value: unknown }) =>
  value === 'true' || value === true ? true : value === 'false' || value === false ? false : value;

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Jamie Lee', minLength: 1, maxLength: 80 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, 80, { message: 'Enter your name (1–80 characters).' })
  name?: string;

  @ApiPropertyOptional({ example: 'jamie.lee@email.com' })
  @Transform(trimLower)
  @IsOptional()
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254)
  email?: string;
}

export class UpdateSettingsDto {
  @ApiPropertyOptional({ enum: ['light', 'dark', 'system'] })
  @Transform(trimLower)
  @IsOptional()
  @IsIn(['light', 'dark', 'system'], { message: 'Theme must be light, dark or system.' })
  theme?: ThemePreference;

  @ApiPropertyOptional()
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  dueReminders?: boolean;

  @ApiPropertyOptional()
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  groupAssignments?: boolean;

  @ApiPropertyOptional()
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  reduceMotion?: boolean;

  @ApiPropertyOptional()
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  alwaysShowFocus?: boolean;

  @ApiPropertyOptional()
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  keyboardShortcuts?: boolean;

  @ApiPropertyOptional({ example: 'UTC', maxLength: 64 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;
}
