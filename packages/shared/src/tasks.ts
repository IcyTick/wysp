import type { Priority, ProjectColor, ProjectStatus, TaskStatus } from './index';

/** Limits shared by API validation and form validation. */
export const TASK_LIMITS = {
  titleMax: 200,
  descriptionMax: 10_000,
  categoryMax: 80,
  tagMax: 40,
  tagsPerTask: 20,
  subtaskTitleMax: 200,
  subtasksPerTask: 100,
  searchMax: 100,
  pageSizeDefault: 50,
  pageSizeMax: 200,
} as const;

export type TaskTitleValidationError = 'empty' | 'symbols_only' | 'too_long';

export function checkTaskTitle(raw: string): {
  valid: boolean;
  trimmed: string;
  error?: TaskTitleValidationError;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, trimmed, error: 'empty' };
  if (!/[\p{L}\p{N}]/u.test(trimmed)) return { valid: false, trimmed, error: 'symbols_only' };
  if (trimmed.length > TASK_LIMITS.titleMax) return { valid: false, trimmed, error: 'too_long' };
  return { valid: true, trimmed };
}

export function resolveUniqueTaskTitle(rawTitle: string, existingTitles: string[]): string {
  const baseTitle = rawTitle
    .replace(/^\(\d+\)\s*/, '')
    .replace(/\s*\(\d+\)$/, '')
    .trim();
  const baseLower = baseTitle.toLowerCase();
  const matches = existingTitles.filter((title) => {
    const existingBase = title
      .replace(/^\(\d+\)\s*/, '')
      .replace(/\s*\(\d+\)$/, '')
      .trim()
      .toLowerCase();
    return existingBase === baseLower;
  });
  if (matches.length === 0) return rawTitle;

  let maxNum = 0;
  for (const title of matches) {
    const matchPrefix = title.match(/^\((\d+)\)/);
    const matchSuffix = title.match(/\((\d+)\)$/);
    const matchNum = matchPrefix || matchSuffix;
    if (matchNum && matchNum[1]) {
      const n = parseInt(matchNum[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  const repeatCount = Math.max(matches.length, maxNum + 1);
  return `${baseTitle} (${repeatCount})`;
}

export const TASK_SORT = ['due', 'start', 'priority', 'created', 'title', 'completed'] as const;
export type TaskSort = (typeof TASK_SORT)[number];
export const SORT_ORDER = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDER)[number];

/** Relative due-date buckets, evaluated against the viewer's local "today". */
export const DUE_FILTER = ['overdue', 'today', 'upcoming', 'none'] as const;
export type DueFilter = (typeof DUE_FILTER)[number];

/** Active / Archived / All filter for project status. */
export const PROJECT_STATUS_FILTER = ['ACTIVE', 'ARCHIVED', 'ALL'] as const;
export type ProjectStatusFilter = (typeof PROJECT_STATUS_FILTER)[number];

export interface TaskTagDto {
  id: string;
  name: string;
  slug: string;
}

export interface SubtaskDto {
  id: string;
  title: string;
  done: boolean;
  position: number;
}

export interface TaskProjectDto {
  id: string;
  name: string;
  color: ProjectColor;
  status: ProjectStatus;
}

export interface TaskDto {
  id: string;
  groupId: string;
  projectId: string | null;
  project: TaskProjectDto | null;
  creatorId: string | null;
  assigneeId: string | null;
  assignee: { id: string; name: string } | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  /** Calendar date `YYYY-MM-DD` (no time zone). */
  startDate: string | null;
  /** Wall-clock time `HH:mm` (no time zone); only with a startDate. */
  startTime: string | null;
  /** Calendar date `YYYY-MM-DD` (no time zone). */
  dueDate: string | null;
  /** Wall-clock time `HH:mm` (no time zone); only with a dueDate. */
  dueTime: string | null;
  category: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  tags: TaskTagDto[];
  subtasks: SubtaskDto[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ProjectDto {
  id: string;
  groupId: string;
  name: string;
  description: string | null;
  color: ProjectColor;
  status: ProjectStatus;
  /** non-deleted tasks that are not DONE */
  openTaskCount: number;
  taskCount: number;
  doneCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string } | null;
}

/** List item: the project plus up to 3 of its next open tasks (the Projects screen shows them under each heading). */
export interface ProjectListItemDto extends ProjectDto {
  previewTasks: TaskDto[];
}

export interface ProjectDetailDto extends ProjectDto {
  stats: { inProgress: number; nextDueDate: string | null };
}

export interface ProjectCounts {
  active: number;
  archived: number;
}

export type ProjectSort = 'updated' | 'name' | 'created';
export const PROJECT_SORT = ['updated', 'name', 'created'] as const;

export const PROJECT_LIMITS = { nameMin: 1, nameMax: 80, descriptionMax: 500 } as const;

export interface CreateProjectInput {
  groupId?: string;
  name: string;
  description?: string | null;
  color?: ProjectColor;
  status?: ProjectStatus;
}
export type UpdateProjectInput = Partial<Omit<CreateProjectInput, 'groupId'>>;

export interface TagDto extends TaskTagDto {
  taskCount: number;
}

/** Query accepted by GET /api/v1/tasks (all optional). */
export interface TaskListQuery {
  groupId?: string;
  /** a project id, or `inbox` for tasks without a project */
  projectId?: string;
  status?: TaskStatus[];
  priority?: Priority[];
  /** tag slugs (any-of) */
  tag?: string[];
  q?: string;
  due?: DueFilter;
  /** viewer's local date `YYYY-MM-DD`; needed for `due` */
  today?: string;
  startFrom?: string;
  startTo?: string;
  dueFrom?: string;
  dueTo?: string;
  from?: string;
  to?: string;
  hideCompleted?: boolean;
  /** `me` | user id | `none` */
  assigneeId?: string;
  projectStatus?: ProjectStatusFilter;
  sort?: TaskSort;
  order?: SortOrder;
  page?: number;
  pageSize?: number;
}

export interface CreateTaskInput {
  groupId?: string;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  startDate?: string | null;
  startTime?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  category?: string | null;
  projectId?: string | null;
  assigneeId?: string | null;
  tags?: string[];
  subtasks?: string[];
}

export type UpdateTaskInput = Partial<Omit<CreateTaskInput, 'groupId' | 'subtasks'>> & {
  /** Optimistic concurrency guard: must match the current task.updatedAt if supplied. */
  expectedUpdatedAt?: string;
};
