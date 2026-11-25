import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Priority, TaskStatus } from '@prisma/client';
import {
  DUE_FILTER,
  PROJECT_STATUS_FILTER,
  SORT_ORDER,
  TASK_LIMITS,
  TASK_SORT,
} from '@wysp/shared';
import type { DueFilter, ProjectStatusFilter, SortOrder, TaskSort } from '@wysp/shared';
import { IsCalendarDate, IsClockTime } from '../../../common/validators';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** `?a=1&a=2` and `?a=1,2` both mean [1, 2]. */
const list = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.flatMap((v) => String(v).split(',')).filter(Boolean)
    : typeof value === 'string'
      ? value.split(',').filter(Boolean)
      : value;
const bool = ({ value }: { value: unknown }) =>
  value === 'true' || value === true ? true : value === 'false' || value === false ? false : value;

/** Fields shared by create and update. `null` clears an optional field on update. */
class TaskFieldsDto {
  @ApiPropertyOptional({ nullable: true, maxLength: TASK_LIMITS.descriptionMax })
  @IsOptional()
  @IsString()
  @MaxLength(TASK_LIMITS.descriptionMax)
  description?: string | null;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsOptional()
  @IsEnum(TaskStatus, { message: 'Status must be TODO, IN_PROGRESS or DONE.' })
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: Priority })
  @IsOptional()
  @IsEnum(Priority, { message: 'Priority must be HIGH, MEDIUM or LOW.' })
  priority?: Priority;

  @ApiPropertyOptional({
    nullable: true,
    example: '2026-10-23',
    description: 'Calendar date, no time zone',
  })
  @IsOptional()
  @IsCalendarDate()
  startDate?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '09:00',
    description: 'Wall-clock time; requires startDate',
  })
  @IsOptional()
  @IsClockTime()
  startTime?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '2026-10-23',
    description: 'Calendar date, no time zone',
  })
  @IsOptional()
  @IsCalendarDate()
  dueDate?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '10:00',
    description: 'Wall-clock time; requires dueDate',
  })
  @IsOptional()
  @IsClockTime()
  dueTime?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: TASK_LIMITS.categoryMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(TASK_LIMITS.categoryMax)
  category?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'null = Inbox' })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Group admins only; must be a member' })
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @ApiPropertyOptional({
    type: [String],
    description: 'Tag names; created on first use, replaces the set on update',
  })
  @Transform(({ value }) =>
    Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)) : value,
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(TASK_LIMITS.tagsPerTask)
  @IsString({ each: true })
  @Length(1, TASK_LIMITS.tagMax, {
    each: true,
    message: `Each tag must be 1–${TASK_LIMITS.tagMax} characters.`,
  })
  tags?: string[];
}

export class CreateTaskDto extends TaskFieldsDto {
  @ApiPropertyOptional({ description: 'Workspace (group) id; defaults to your personal workspace' })
  @IsOptional()
  @IsUUID()
  groupId?: string;

  @ApiPropertyOptional({ minLength: 1, maxLength: TASK_LIMITS.titleMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, TASK_LIMITS.titleMax, {
    message: `Enter a task title (1–${TASK_LIMITS.titleMax} characters).`,
  })
  @Matches(/[\p{L}\p{N}]/u, {
    message: 'Task title must contain letters or numbers, not only symbols.',
  })
  title?: string;

  @ApiPropertyOptional({ type: [String], description: 'Initial subtask titles' })
  @Transform(({ value }) =>
    Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)) : value,
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(TASK_LIMITS.subtasksPerTask)
  @IsString({ each: true })
  @Length(1, TASK_LIMITS.subtaskTitleMax, { each: true, message: 'Each small step needs a title.' })
  subtasks?: string[];
}

export class UpdateTaskDto extends TaskFieldsDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: TASK_LIMITS.titleMax })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, TASK_LIMITS.titleMax, {
    message: `Enter a task title (1–${TASK_LIMITS.titleMax} characters).`,
  })
  @Matches(/[\p{L}\p{N}]/u, {
    message: 'Task title must contain letters or numbers, not only symbols.',
  })
  title?: string;

  @ApiPropertyOptional({ description: 'Optimistic concurrency timestamp (task.updatedAt)' })
  @IsOptional()
  @IsString()
  expectedUpdatedAt?: string;
}

export class TaskVersionDto {
  @ApiPropertyOptional({ description: 'Optimistic concurrency timestamp (task.updatedAt)' })
  @IsOptional()
  @IsString()
  expectedUpdatedAt?: string;
}

export class ListTasksQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() groupId?: string;

  @ApiPropertyOptional({ description: 'A project id, or `inbox` for tasks without a project' })
  @IsOptional()
  @Matches(/^(inbox|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i, {
    message: 'projectId must be a project id or "inbox".',
  })
  projectId?: string;

  @ApiPropertyOptional({ enum: TaskStatus, isArray: true })
  @Transform(list)
  @IsOptional()
  @IsEnum(TaskStatus, { each: true })
  status?: TaskStatus[];

  @ApiPropertyOptional({ enum: Priority, isArray: true })
  @Transform(list)
  @IsOptional()
  @IsEnum(Priority, { each: true })
  priority?: Priority[];

  @ApiPropertyOptional({ type: [String], description: 'Tag slugs (any-of)' })
  @Transform(list)
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(TASK_LIMITS.tagMax, { each: true })
  tag?: string[];

  @ApiPropertyOptional({ description: 'Searches title, description, category and tags' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(TASK_LIMITS.searchMax)
  q?: string;

  @ApiPropertyOptional({ enum: DUE_FILTER, description: 'Relative to `today`' })
  @IsOptional()
  @IsIn(DUE_FILTER)
  due?: DueFilter;

  @ApiPropertyOptional({
    example: '2026-10-23',
    description: 'Your local date; defaults to today in your time-zone setting',
  })
  @IsOptional()
  @IsCalendarDate()
  today?: string;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @IsCalendarDate()
  startFrom?: string;
  @ApiPropertyOptional({ example: '2026-10-31' }) @IsOptional() @IsCalendarDate() startTo?: string;
  @ApiPropertyOptional({ example: '2026-10-01' }) @IsOptional() @IsCalendarDate() dueFrom?: string;
  @ApiPropertyOptional({ example: '2026-10-31' }) @IsOptional() @IsCalendarDate() dueTo?: string;
  @ApiPropertyOptional({ example: '2026-10-01' }) @IsOptional() @IsCalendarDate() from?: string;
  @ApiPropertyOptional({ example: '2026-10-31' }) @IsOptional() @IsCalendarDate() to?: string;

  @ApiPropertyOptional() @Transform(bool) @IsOptional() @IsBoolean() hideCompleted?: boolean;

  @ApiPropertyOptional({ description: '`me`, `none` or a user id' })
  @IsOptional()
  @Matches(/^(me|none|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i, {
    message: 'assigneeId must be "me", "none" or a user id.',
  })
  assigneeId?: string;

  @ApiPropertyOptional({
    enum: PROJECT_STATUS_FILTER,
    default: 'ACTIVE',
    description: 'Hide/show tasks by their project status. Tasks without a project always match.',
  })
  @IsOptional()
  @IsIn(PROJECT_STATUS_FILTER)
  projectStatus?: ProjectStatusFilter;

  @ApiPropertyOptional({ enum: TASK_SORT, default: 'due' })
  @IsOptional()
  @IsIn(TASK_SORT)
  sort?: TaskSort;
  @ApiPropertyOptional({ enum: SORT_ORDER, default: 'asc' })
  @IsOptional()
  @IsIn(SORT_ORDER)
  order?: SortOrder;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    default: TASK_LIMITS.pageSizeDefault,
    minimum: 1,
    maximum: TASK_LIMITS.pageSizeMax,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(TASK_LIMITS.pageSizeMax)
  pageSize?: number;
}

export class SubtaskCreateDto {
  @ApiProperty({ maxLength: TASK_LIMITS.subtaskTitleMax })
  @Transform(trim)
  @IsString()
  @Length(1, TASK_LIMITS.subtaskTitleMax, { message: 'Enter a small step.' })
  title!: string;

  @ApiPropertyOptional({ description: 'Optimistic concurrency timestamp (task.updatedAt)' })
  @IsOptional()
  @IsString()
  expectedUpdatedAt?: string;
}

export class SubtaskUpdateDto {
  @ApiPropertyOptional()
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, TASK_LIMITS.subtaskTitleMax)
  title?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() done?: boolean;
  @ApiPropertyOptional({ minimum: 0 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  position?: number;

  @ApiPropertyOptional({ description: 'Optimistic concurrency timestamp (task.updatedAt)' })
  @IsOptional()
  @IsString()
  expectedUpdatedAt?: string;
}

export class WorkspaceQueryDto {
  @ApiPropertyOptional({ description: 'Workspace (group) id; defaults to your personal workspace' })
  @IsOptional()
  @IsUUID()
  groupId?: string;
}

export class ProjectsQueryDto extends WorkspaceQueryDto {
  @ApiPropertyOptional({ enum: PROJECT_STATUS_FILTER, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(PROJECT_STATUS_FILTER)
  status?: ProjectStatusFilter;
}
