import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { ProjectColor, ProjectStatus } from '@prisma/client';
import { PROJECT_LIMITS, PROJECT_SORT, PROJECT_STATUS_FILTER } from '@wysp/shared';
import type { ProjectSort, ProjectStatusFilter } from '@wysp/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const bool = ({ value }: { value: unknown }) =>
  value === 'true' || value === true ? true : value === 'false' || value === false ? false : value;

export class CreateProjectDto {
  @ApiPropertyOptional({ description: 'Workspace (group) id; defaults to your personal workspace' })
  @IsOptional()
  @IsUUID()
  groupId?: string;

  @ApiProperty({
    minLength: PROJECT_LIMITS.nameMin,
    maxLength: PROJECT_LIMITS.nameMax,
    description: 'Unique within the workspace (case-insensitive)',
  })
  @Transform(trim)
  @IsString()
  @Length(PROJECT_LIMITS.nameMin, PROJECT_LIMITS.nameMax, {
    message: `Enter a project name (${PROJECT_LIMITS.nameMin}–${PROJECT_LIMITS.nameMax} characters).`,
  })
  name!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: PROJECT_LIMITS.descriptionMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(PROJECT_LIMITS.descriptionMax, {
    message: `Use ${PROJECT_LIMITS.descriptionMax} characters or fewer.`,
  })
  description?: string | null;

  @ApiPropertyOptional({ enum: ProjectColor, default: 'LAVENDER' })
  @IsOptional()
  @IsEnum(ProjectColor, { message: 'Choose one of the project colours.' })
  color?: ProjectColor;

  @ApiPropertyOptional({ enum: ProjectStatus, default: 'ACTIVE' })
  @IsOptional()
  @IsEnum(ProjectStatus, { message: 'Status must be ACTIVE or ARCHIVED.' })
  status?: ProjectStatus;
}

export class UpdateProjectDto {
  @ApiPropertyOptional({ minLength: PROJECT_LIMITS.nameMin, maxLength: PROJECT_LIMITS.nameMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(PROJECT_LIMITS.nameMin, PROJECT_LIMITS.nameMax, {
    message: `Enter a project name (${PROJECT_LIMITS.nameMin}–${PROJECT_LIMITS.nameMax} characters).`,
  })
  name?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: PROJECT_LIMITS.descriptionMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(PROJECT_LIMITS.descriptionMax, {
    message: `Use ${PROJECT_LIMITS.descriptionMax} characters or fewer.`,
  })
  description?: string | null;

  @ApiPropertyOptional({ enum: ProjectColor })
  @IsOptional()
  @IsEnum(ProjectColor, { message: 'Choose one of the project colours.' })
  color?: ProjectColor;

  @ApiPropertyOptional({ enum: ProjectStatus })
  @IsOptional()
  @IsEnum(ProjectStatus, { message: 'Status must be ACTIVE or ARCHIVED.' })
  status?: ProjectStatus;
}

export class ListProjectsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() groupId?: string;
  @ApiPropertyOptional({ enum: PROJECT_STATUS_FILTER, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(PROJECT_STATUS_FILTER)
  status?: ProjectStatusFilter;
  @ApiPropertyOptional({ description: 'Searches name and description' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
  @ApiPropertyOptional({ enum: PROJECT_SORT, default: 'updated' })
  @IsOptional()
  @IsIn(PROJECT_SORT)
  sort?: ProjectSort;
  @ApiPropertyOptional({ description: 'Include up to 3 next open tasks per project' })
  @Transform(bool)
  @IsOptional()
  @IsBoolean()
  preview?: boolean;
}

export class ProjectCountsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() groupId?: string;
}
