import { TASK_LIMITS, checkTaskTitle, resolveUniqueTaskTitle } from '@wysp/shared';
import type {
  ApiUser,
  CreateGroupInput,
  CreateProjectInput,
  CreateTaskInput,
  DueFilter,
  GroupDetailDto,
  GroupSummaryDto,
  Paginated,
  Priority,
  ProjectCounts,
  ProjectDetailDto,
  ProjectDto,
  ProjectListItemDto,
  ProjectSort,
  ProjectStatusFilter,
  SortOrder,
  SubtaskDto,
  TagDto,
  TaskDto,
  TaskListQuery,
  TaskSort,
  TaskStatus,
  UpdateGroupInput,
  UpdateProjectInput,
  UpdateTaskInput,
  UpdateUserSettingsDto,
  UserSettingsDto,
} from '@wysp/shared';
import { ApiError } from '../../../shared/api/errors.ts';
import { addDays, localToday } from '../../../shared/lib/dates.ts';

const STORAGE_KEYS = {
  mode: 'wysp_guest_mode',
  tasks: 'wysp_guest_tasks',
  projects: 'wysp_guest_projects',
  settings: 'wysp_guest_settings',
  user: 'wysp_guest_user',
  deletedTasks: 'wysp_guest_deleted_tasks',
  groups: 'wysp_guest_groups',
} as const;

/** Check whether guest mode is active on this device. */
export function isGuestMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.mode) === 'true';
  } catch {
    return false;
  }
}

/** Toggle guest mode flag. */
export function setGuestMode(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(STORAGE_KEYS.mode, 'true');
      initGuestData();
    } else {
      localStorage.removeItem(STORAGE_KEYS.mode);
    }
  } catch {
    /* ignore storage access issues */
  }
}

/** Returns the guest ApiUser record. */
export function getGuestUser(): ApiUser {
  let isFa = false;
  try {
    const ui = localStorage.getItem('wysp-ui');
    if (ui && ui.includes('"language":"fa"')) {
      isFa = true;
    }
  } catch {
    /* ignore */
  }
  let name = isFa ? 'مهمان' : 'Guest';
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.user);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.name && parsed.name !== 'Guest' && parsed.name !== 'مهمان') {
        name = parsed.name;
      }
    }
  } catch {
    /* ignore parse issues */
  }
  return {
    id: 'guest-user',
    email: '',
    name,
    personalWorkspaceId: 'guest-workspace',
  };
}

/** Update guest profile name. */
export function updateGuestUser(dto: { name?: string }): ApiUser {
  if (dto.name !== undefined) {
    const trimmed = dto.name.trim();
    try {
      if (!trimmed || trimmed === 'Guest' || trimmed === 'مهمان') {
        localStorage.removeItem(STORAGE_KEYS.user);
      } else {
        localStorage.setItem(STORAGE_KEYS.user, JSON.stringify({ name: trimmed }));
      }
    } catch {
      /* ignore storage access issues */
    }
  }
  return getGuestUser();
}

/** Returns guest user settings. */
export function getGuestSettings(): UserSettingsDto {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore parse issues */
  }
  const defaults: UserSettingsDto = {
    theme: 'dark',
    dueReminders: true,
    groupAssignments: false,
    reduceMotion: false,
    alwaysShowFocus: true,
    keyboardShortcuts: true,
    timeZone:
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        : 'UTC',
    updatedAt: new Date().toISOString(),
  };
  return defaults;
}

/** Update guest user settings. */
export function updateGuestSettings(patch: UpdateUserSettingsDto): UserSettingsDto {
  const current = getGuestSettings();
  const next: UserSettingsDto = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next));
  } catch {
    /* ignore storage access issues */
  }
  return next;
}

function getStoredTasks(): TaskDto[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tasks);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore parse issues */
  }
  return initGuestData().tasks;
}

function storageWriteErrorMessage(): string {
  let isFa = false;
  try {
    const raw = localStorage.getItem('wysp-ui');
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { language?: string } };
      isFa = parsed.state?.language === 'fa';
    }
  } catch {
    // Keep the generic English fallback if the language preference cannot be read.
  }

  return isFa
    ? 'ذخیره وظیفه در حافظه مرورگر انجام نشد. فضای ذخیره‌سازی را بررسی کنید و دوباره تلاش کنید.'
    : 'The task could not be saved to browser storage. Check available storage and try again.';
}

/**
 * Persist the task collection or fail explicitly. Returning success after a
 * QuotaExceededError/SecurityError would make the UI report a save that never happened.
 */
function saveTasks(tasks: TaskDto[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
  } catch {
    throw new ApiError(500, 'INTERNAL_ERROR', storageWriteErrorMessage());
  }
}

function getStoredProjects(): ProjectDto[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.projects);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore parse issues */
  }
  return initGuestData().projects;
}

function saveProjects(projects: ProjectDto[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
  } catch {
    /* ignore storage access issues */
  }
}

function getDeletedTasks(): Record<string, TaskDto> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.deletedTasks);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore parse issues */
  }
  return {};
}

function saveDeletedTasks(map: Record<string, TaskDto>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.deletedTasks, JSON.stringify(map));
  } catch {
    /* ignore storage access issues */
  }
}

/** Initializes default guest data on first use if not present. */
export function initGuestData(): { tasks: TaskDto[]; projects: ProjectDto[] } {
  let existingTasks: TaskDto[] | null = null;
  let existingProjects: ProjectDto[] | null = null;
  try {
    const tRaw = localStorage.getItem(STORAGE_KEYS.tasks);
    const pRaw = localStorage.getItem(STORAGE_KEYS.projects);
    if (tRaw) existingTasks = JSON.parse(tRaw);
    if (pRaw) existingProjects = JSON.parse(pRaw);
  } catch {
    /* ignore parse issues */
  }

  if (existingTasks && existingProjects) {
    return { tasks: existingTasks, projects: existingProjects };
  }

  const isFa = (() => {
    try {
      const ui = localStorage.getItem('wysp-ui');
      return !!ui && ui.includes('"language":"fa"');
    } catch {
      return false;
    }
  })();

  const today = localToday();
  const tomorrow = addDays(today, 1);
  const now = new Date().toISOString();

  const initialProjects: ProjectDto[] = existingProjects ?? [];

  const initialTasks: TaskDto[] = existingTasks ?? [
    {
      id: 'gt-1',
      groupId: 'guest-workspace',
      projectId: null,
      project: null,
      creatorId: 'guest-user',
      assigneeId: null,
      assignee: null,
      title: isFa ? 'برنامه‌ریزی وظایف امروز' : 'Plan today’s priorities',
      description: isFa
        ? 'این یک وظیفه نمونه برای امروز است. می‌توانید آن را ویرایش یا حذف کنید.'
        : 'A representative task for today. You can view, edit, complete, or delete it.',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      startDate: today,
      startTime: '09:00',
      dueDate: today,
      dueTime: '17:00',
      category: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      subtasks: [],
      tags: [],
    },
    {
      id: 'gt-2',
      groupId: 'guest-workspace',
      projectId: null,
      project: null,
      creatorId: 'guest-user',
      assigneeId: null,
      assignee: null,
      title: isFa ? 'مرور برنامه فردا' : 'Prepare upcoming schedule',
      description: isFa
        ? 'یک وظیفه نمونه برای بخش روزهای آینده.'
        : 'A representative task scheduled for an upcoming day.',
      status: 'TODO',
      priority: 'MEDIUM',
      startDate: tomorrow,
      startTime: '10:00',
      dueDate: tomorrow,
      dueTime: '12:00',
      category: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      subtasks: [],
      tags: [],
    },
    {
      id: 'gt-3',
      groupId: 'guest-workspace',
      projectId: null,
      project: null,
      creatorId: 'guest-user',
      assigneeId: null,
      assignee: null,
      title: isFa ? 'شروع کار در وایسپ' : 'Getting started with WYSP',
      description: isFa
        ? 'کارهای انجام‌شده در صفحه تکمیل‌شده نمایش داده می‌شوند.'
        : 'Completed tasks appear in the Completed page.',
      status: 'DONE',
      priority: 'MEDIUM',
      startDate: today,
      startTime: '08:00',
      dueDate: today,
      dueTime: '09:00',
      category: null,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
      subtasks: [],
      tags: [],
    },
  ];

  saveTasks(initialTasks);
  saveProjects(initialProjects);
  return { tasks: initialTasks, projects: initialProjects };
}

// ──────────────────────────────── Tasks CRUD ────────────────────────────────

function nextIsoAfter(prevIso?: string | null): string {
  const prevMs = prevIso ? new Date(prevIso).getTime() : 0;
  const nowMs = Date.now();
  return new Date(Math.max(nowMs, Number.isFinite(prevMs) ? prevMs + 1 : 0)).toISOString();
}

function requireActiveGuestTask(
  id: string,
  expectedUpdatedAt?: string,
  messages?: { deleted?: string; stale?: string },
): { tasks: TaskDto[]; idx: number; task: TaskDto } {
  const tasks = getStoredTasks();
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) {
    const deleted = getDeletedTasks();
    if (deleted[id]) {
      throw new ApiError(
        404,
        'TASK_DELETED',
        messages?.deleted ?? 'This task has been deleted and is no longer accessible.',
      );
    }
    throw new ApiError(404, 'NOT_FOUND', 'We couldn’t find that task.');
  }
  const task = tasks[idx]!;
  if (expectedUpdatedAt !== undefined && task.updatedAt !== expectedUpdatedAt) {
    throw new ApiError(
      409,
      'STALE_TASK',
      messages?.stale ??
        'This task has been edited since you last loaded it. Refresh to see the latest version.',
    );
  }
  return { tasks, idx, task };
}

export function listGuestTasks(q: TaskListQuery): Paginated<TaskDto> {
  const allTasks = getStoredTasks();
  const projects = getStoredProjects();
  const today = q.today || localToday();

  let filtered = allTasks;

  // Project filter
  if (q.projectId === 'inbox') {
    filtered = filtered.filter((t) => t.projectId === null);
  } else if (q.projectId) {
    filtered = filtered.filter((t) => t.projectId === q.projectId);
  } else if (q.projectStatus) {
    if (q.projectStatus === 'ACTIVE') {
      filtered = filtered.filter((t) => {
        if (!t.projectId) return true;
        const p = projects.find((proj) => proj.id === t.projectId);
        return p?.status === 'ACTIVE';
      });
    } else if (q.projectStatus === 'ARCHIVED') {
      filtered = filtered.filter((t) => {
        if (!t.projectId) return false;
        const p = projects.find((proj) => proj.id === t.projectId);
        return p?.status === 'ARCHIVED';
      });
    }
  }

  // Status filter
  if (q.status && q.status.length > 0) {
    filtered = filtered.filter((t) => q.status!.includes(t.status));
  }
  if (q.hideCompleted) {
    filtered = filtered.filter((t) => t.status !== 'DONE');
  }

  // Priority filter
  if (q.priority && q.priority.length > 0) {
    filtered = filtered.filter((t) => q.priority!.includes(t.priority));
  }

  // Tag filter
  if (q.tag && q.tag.length > 0) {
    const slugs = q.tag.map((x) => x.replace(/^#/, '').toLowerCase());
    filtered = filtered.filter((t) => t.tags.some((tag) => slugs.includes(tag.slug.toLowerCase())));
  }

  // Due filter
  if (q.due === 'overdue') {
    filtered = filtered.filter((t) => !!t.dueDate && t.dueDate < today && t.status !== 'DONE');
  } else if (q.due === 'today') {
    filtered = filtered.filter(
      (t) =>
        t.dueDate === today ||
        t.startDate === today ||
        (!!t.startDate &&
          t.startDate < today &&
          (!t.dueDate || t.dueDate >= today) &&
          t.status !== 'DONE'),
    );
  } else if (q.due === 'upcoming') {
    filtered = filtered.filter(
      (t) =>
        (!!t.startDate && t.startDate > today) ||
        (!t.startDate && !!t.dueDate && t.dueDate > today),
    );
  } else if (q.due === 'none') {
    filtered = filtered.filter((t) => !t.startDate && !t.dueDate);
  }

  // Date ranges
  if (q.startFrom) {
    filtered = filtered.filter((t) => !!t.startDate && t.startDate >= q.startFrom!);
  }
  if (q.startTo) {
    filtered = filtered.filter((t) => !!t.startDate && t.startDate <= q.startTo!);
  }

  const fromVal = q.from ?? q.dueFrom;
  const toVal = q.to ?? q.dueTo;
  if (fromVal && toVal) {
    filtered = filtered.filter((t) => {
      const s = t.startDate;
      const d = t.dueDate;
      if (s && d) return s <= toVal && d >= fromVal;
      if (s) return s >= fromVal && s <= toVal;
      if (d) return d >= fromVal && d <= toVal;
      return false;
    });
  } else if (fromVal) {
    filtered = filtered.filter(
      (t) => (!!t.dueDate && t.dueDate >= fromVal) || (!!t.startDate && t.startDate >= fromVal),
    );
  } else if (toVal) {
    filtered = filtered.filter(
      (t) => (!!t.startDate && t.startDate <= toVal) || (!!t.dueDate && t.dueDate <= toVal),
    );
  }

  // Query search
  if (q.q && q.q.trim()) {
    const term = q.q.trim().toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.title.toLowerCase().includes(term) ||
        (t.description && t.description.toLowerCase().includes(term)) ||
        (t.category && t.category.toLowerCase().includes(term)) ||
        t.tags.some((tag) => tag.name.toLowerCase().includes(term)),
    );
  }

  // Sorting
  const sort = q.sort || 'due';
  const order = q.order || 'asc';
  const mult = order === 'desc' ? -1 : 1;

  filtered.sort((a, b) => {
    if (sort === 'priority') {
      const pMap = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      const diff = (pMap[a.priority] || 0) - (pMap[b.priority] || 0);
      if (diff !== 0) return diff * mult;
    } else if (sort === 'created') {
      return a.createdAt.localeCompare(b.createdAt) * mult;
    } else if (sort === 'title') {
      return a.title.localeCompare(b.title) * mult;
    } else if (sort === 'completed') {
      if (a.completedAt && b.completedAt) {
        return a.completedAt.localeCompare(b.completedAt) * mult;
      }
      if (a.completedAt) return -1;
      if (b.completedAt) return 1;
    } else if (sort === 'start') {
      if (a.startDate && b.startDate) {
        const diff = a.startDate.localeCompare(b.startDate);
        if (diff !== 0) return diff * mult;
      } else if (a.startDate) return -1;
      else if (b.startDate) return 1;
    } else {
      // default: due
      if (a.dueDate && b.dueDate) {
        const diff = a.dueDate.localeCompare(b.dueDate);
        if (diff !== 0) return diff * mult;
        if (a.dueTime && b.dueTime) {
          const tDiff = a.dueTime.localeCompare(b.dueTime);
          if (tDiff !== 0) return tDiff * mult;
        }
      } else if (a.dueDate) return -1;
      else if (b.dueDate) return 1;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const total = filtered.length;
  const page = q.page || 1;
  const pageSize = q.pageSize || 50;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total,
    page,
    pageSize,
    hasMore: start + pageSize < total,
  };
}

export function getGuestTask(id: string, expectedUpdatedAt?: string): TaskDto {
  const { task } = requireActiveGuestTask(id, expectedUpdatedAt, {
    deleted: 'This task has been deleted and is no longer accessible.',
    stale:
      'This task has been edited to a newer version. Previous versions cannot be viewed or accessed.',
  });
  return task;
}

function validateAndResolveGuestTitle(
  tasks: TaskDto[],
  groupId: string,
  rawTitle: string,
  opts?: { excludeId?: string; currentTitle?: string },
): string {
  const check = checkTaskTitle(rawTitle);
  if (!check.valid) {
    const msg =
      check.error === 'symbols_only'
        ? 'Task title must contain letters or numbers, not only symbols.'
        : `Enter a task title (1–${TASK_LIMITS.titleMax} characters).`;
    throw new ApiError(400, 'VALIDATION_FAILED', 'Some fields need your attention.', [
      { field: 'title', messages: [msg] },
    ]);
  }
  if (opts?.currentTitle && check.trimmed === opts.currentTitle) {
    return check.trimmed;
  }
  const existingTitles = tasks
    .filter((t) => t.groupId === groupId && (!opts?.excludeId || t.id !== opts.excludeId))
    .map((t) => t.title);
  return resolveUniqueTaskTitle(check.trimmed, existingTitles);
}

function validateGuestTaskDates(input: {
  startDate?: string | null;
  startTime?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
}): void {
  const fieldError = (field: string, message: string): never => {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Some fields need your attention.', [
      { field, messages: [message] },
    ]);
  };
  const isDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

  if (input.startDate && !isDate(input.startDate))
    fieldError('startDate', 'Use a valid date (YYYY-MM-DD).');
  if (input.dueDate && !isDate(input.dueDate))
    fieldError('dueDate', 'Use a valid date (YYYY-MM-DD).');
  if (input.startTime && !isTime(input.startTime))
    fieldError('startTime', 'Use a valid time (HH:mm, 24-hour).');
  if (input.dueTime && !isTime(input.dueTime))
    fieldError('dueTime', 'Use a valid time (HH:mm, 24-hour).');
  if (input.startTime && !input.startDate)
    fieldError('startTime', 'Add a start date to set a time.');
  if (input.dueTime && !input.dueDate) fieldError('dueTime', 'Add a due date to set a time.');
  if (input.startDate && !input.dueDate)
    fieldError('dueDate', 'Add a due date when a start date is set.');
  if (input.startDate && input.dueDate && input.startDate > input.dueDate)
    fieldError('dueDate', 'Due date cannot be earlier than start date.');
  if (
    input.startDate &&
    input.dueDate &&
    input.startDate === input.dueDate &&
    input.startTime &&
    input.dueTime &&
    input.startTime > input.dueTime
  ) {
    fieldError('dueTime', 'Due time cannot be earlier than start time.');
  }
}

export function createGuestTask(input: CreateTaskInput): TaskDto {
  validateGuestTaskDates(input);
  const tasks = getStoredTasks();
  const groupId = input.groupId || 'guest-workspace';
  const resolvedTitle = validateAndResolveGuestTitle(tasks, groupId, input.title ?? '');
  const projects = getStoredProjects();
  const now = new Date().toISOString();
  const id = `gt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let project = null;
  if (input.projectId) {
    const p = projects.find((x) => x.id === input.projectId);
    if (p) {
      project = { id: p.id, name: p.name, color: p.color, status: p.status };
    }
  }

  const tags: TagDto[] = (input.tags || []).map((t, idx) => {
    const raw = typeof t === 'string' ? t : (t as { name: string }).name;
    const clean = raw.replace(/^#+/, '').trim();
    return {
      id: `gtag-${clean.toLowerCase()}-${idx}`,
      name: clean,
      slug: clean.toLowerCase(),
      taskCount: 1,
    };
  });

  const subtasks: SubtaskDto[] = (input.subtasks || []).map((s, idx) => {
    const title = typeof s === 'string' ? s : (s as { title: string }).title;
    const done = typeof s === 'string' ? false : !!(s as { done?: boolean }).done;
    return {
      id: `gsub-${Date.now()}-${idx}`,
      title,
      done,
      position: idx,
    };
  });

  const newTask: TaskDto = {
    id,
    groupId: input.groupId || 'guest-workspace',
    projectId: input.projectId || null,
    project,
    creatorId: 'guest-user',
    assigneeId: null,
    assignee: null,
    title: resolvedTitle,
    description: input.description?.trim() || null,
    status: input.status || 'TODO',
    priority: input.priority || 'MEDIUM',
    startDate: input.startDate || null,
    startTime: input.startTime || null,
    dueDate: input.dueDate || null,
    dueTime: input.dueTime || null,
    category: input.category?.trim() || null,
    completedAt: input.status === 'DONE' ? now : null,
    createdAt: now,
    updatedAt: now,
    subtasks,
    tags,
  };

  tasks.unshift(newTask);
  saveTasks(tasks);
  return newTask;
}

export function updateGuestTask(id: string, patch: UpdateTaskInput): TaskDto {
  const { expectedUpdatedAt, ...fields } = patch;
  const {
    tasks,
    idx,
    task: prev,
  } = requireActiveGuestTask(id, expectedUpdatedAt, {
    deleted: 'This task has been deleted and can no longer be edited.',
    stale:
      'This task was edited since you last loaded it. You cannot save changes on a previous version.',
  });
  const startDate = fields.startDate !== undefined ? fields.startDate : prev.startDate;
  const startTime =
    fields.startDate === null
      ? null
      : fields.startTime !== undefined
        ? fields.startTime
        : prev.startTime;
  const dueDate = fields.dueDate !== undefined ? fields.dueDate : prev.dueDate;
  const dueTime =
    fields.dueDate === null ? null : fields.dueTime !== undefined ? fields.dueTime : prev.dueTime;
  validateGuestTaskDates({ startDate, startTime, dueDate, dueTime });
  const projects = getStoredProjects();
  const now = nextIsoAfter(prev.updatedAt);

  let project = prev.project;
  if (fields.projectId !== undefined) {
    if (fields.projectId === null) {
      project = null;
    } else {
      const p = projects.find((x) => x.id === fields.projectId);
      project = p ? { id: p.id, name: p.name, color: p.color, status: p.status } : null;
    }
  }

  let tags = prev.tags;
  if (fields.tags !== undefined) {
    tags = (fields.tags || []).map((t, i) => {
      const raw = typeof t === 'string' ? t : (t as { name: string }).name;
      const clean = raw.replace(/^#+/, '').trim();
      return {
        id: `gtag-${clean.toLowerCase()}-${i}`,
        name: clean,
        slug: clean.toLowerCase(),
        taskCount: 1,
      };
    });
  }

  const status = fields.status !== undefined ? fields.status : prev.status;
  let completedAt = prev.completedAt;
  if (fields.status !== undefined) {
    completedAt = fields.status === 'DONE' ? prev.completedAt || now : null;
  }

  const resolvedTitle =
    fields.title !== undefined
      ? validateAndResolveGuestTitle(tasks, prev.groupId, fields.title, {
          excludeId: id,
          currentTitle: prev.title,
        })
      : prev.title;

  const updated: TaskDto = {
    ...prev,
    ...fields,
    startTime: fields.startDate === null ? null : startTime,
    dueTime: fields.dueDate === null ? null : dueTime,
    title: resolvedTitle,
    projectId: fields.projectId !== undefined ? fields.projectId : prev.projectId,
    project,
    status,
    completedAt,
    tags,
    updatedAt: now,
  };

  tasks[idx] = updated;
  saveTasks(tasks);
  return updated;
}

export function completeGuestTask(id: string, expectedUpdatedAt?: string): TaskDto {
  return updateGuestTask(id, { status: 'DONE', expectedUpdatedAt });
}

export function restoreGuestTask(id: string, expectedUpdatedAt?: string): TaskDto {
  return updateGuestTask(id, { status: 'TODO', expectedUpdatedAt });
}

export function removeGuestTask(id: string, expectedUpdatedAt?: string): void {
  const { tasks, task } = requireActiveGuestTask(id, expectedUpdatedAt, {
    deleted: 'This task has already been deleted.',
    stale:
      'This task was edited since you last loaded it. Refresh to review the latest version before deleting.',
  });

  const deleted = getDeletedTasks();
  deleted[id] = { ...task, updatedAt: nextIsoAfter(task.updatedAt) };
  saveDeletedTasks(deleted);

  const remaining = tasks.filter((t) => t.id !== id);
  saveTasks(remaining);
}

export function undeleteGuestTask(id: string): TaskDto {
  const deleted = getDeletedTasks();
  const task = deleted[id];
  if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task cannot be undeleted');

  delete deleted[id];
  saveDeletedTasks(deleted);

  const restored = { ...task, updatedAt: nextIsoAfter(task.updatedAt) };
  const tasks = getStoredTasks();
  tasks.unshift(restored);
  saveTasks(tasks);
  return restored;
}

export function addGuestSubtask(
  taskId: string,
  title: string,
  expectedUpdatedAt?: string,
): TaskDto {
  const { tasks, task } = requireActiveGuestTask(taskId, expectedUpdatedAt, {
    deleted: 'This task has been deleted and its subtasks can no longer be modified.',
    stale: 'This task was edited elsewhere. Refresh before adding a small step.',
  });

  const newSub: SubtaskDto = {
    id: `gsub-${Date.now()}-${task.subtasks.length}`,
    title: title.trim(),
    done: false,
    position: task.subtasks.length,
  };
  task.subtasks.push(newSub);
  task.updatedAt = nextIsoAfter(task.updatedAt);
  saveTasks(tasks);
  return task;
}

export function updateGuestSubtask(
  taskId: string,
  subtaskId: string,
  body: { title?: string; done?: boolean; position?: number; expectedUpdatedAt?: string },
): TaskDto {
  const { tasks, task } = requireActiveGuestTask(taskId, body.expectedUpdatedAt, {
    deleted: 'This task has been deleted and its subtasks can no longer be modified.',
    stale: 'This task was edited elsewhere. Refresh before updating a small step.',
  });

  const sub = task.subtasks.find((s) => s.id === subtaskId);
  if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Subtask not found');

  if (body.title !== undefined) sub.title = body.title.trim();
  if (body.done !== undefined) sub.done = body.done;

  if (body.position !== undefined) {
    const list = task.subtasks.filter((s) => s.id !== subtaskId);
    list.splice(Math.max(0, Math.min(body.position, list.length)), 0, sub);
    list.forEach((s, idx) => {
      s.position = idx;
    });
    task.subtasks = list;
  }

  task.updatedAt = nextIsoAfter(task.updatedAt);
  saveTasks(tasks);
  return task;
}

export function removeGuestSubtask(
  taskId: string,
  subtaskId: string,
  expectedUpdatedAt?: string,
): TaskDto {
  const { tasks, task } = requireActiveGuestTask(taskId, expectedUpdatedAt, {
    deleted: 'This task has been deleted and its subtasks can no longer be modified.',
    stale: 'This task was edited elsewhere. Refresh before deleting a small step.',
  });

  task.subtasks = task.subtasks.filter((s) => s.id !== subtaskId);
  task.subtasks.forEach((s, idx) => {
    s.position = idx;
  });
  task.updatedAt = nextIsoAfter(task.updatedAt);
  saveTasks(tasks);
  return task;
}

// ──────────────────────────────── Projects CRUD ────────────────────────────────

export function listGuestProjects(params: {
  status?: ProjectStatusFilter;
  q?: string;
  sort?: string;
  preview?: boolean;
}): ProjectListItemDto[] {
  const projects = getStoredProjects();
  const tasks = getStoredTasks();

  const mapped: ProjectListItemDto[] = projects.map((p) => {
    const projTasks = tasks.filter((t) => t.projectId === p.id);
    const doneCount = projTasks.filter((t) => t.status === 'DONE').length;
    const openTasks = projTasks.filter((t) => t.status !== 'DONE');

    return {
      ...p,
      taskCount: projTasks.length,
      doneCount,
      openTaskCount: openTasks.length,
      previewTasks: params.preview ? openTasks.slice(0, 3) : [],
    };
  });

  let filtered = mapped;
  if (params.status && params.status !== 'ALL') {
    filtered = filtered.filter((p) => p.status === params.status);
  }

  if (params.q && params.q.trim()) {
    const term = params.q.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        (p.description && p.description.toLowerCase().includes(term)),
    );
  }

  const sort = params.sort || 'updated';
  filtered.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return filtered;
}

export function getGuestProjectCounts(): ProjectCounts {
  const projects = getStoredProjects();
  return {
    active: projects.filter((p) => p.status === 'ACTIVE').length,
    archived: projects.filter((p) => p.status === 'ARCHIVED').length,
  };
}

export function getGuestProject(id: string): ProjectDetailDto {
  const projects = getStoredProjects();
  const tasks = getStoredTasks();

  const p = projects.find((x) => x.id === id);
  if (!p) throw new ApiError(404, 'NOT_FOUND', 'Project not found');

  const projTasks = tasks.filter((t) => t.projectId === id);
  const doneCount = projTasks.filter((t) => t.status === 'DONE').length;
  const openTasks = projTasks.filter((t) => t.status !== 'DONE');
  const inProgress = projTasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const nextDueDate =
    openTasks
      .filter((t) => !!t.dueDate)
      .map((t) => t.dueDate!)
      .sort()[0] || null;

  return {
    ...p,
    taskCount: projTasks.length,
    doneCount,
    openTaskCount: openTasks.length,
    stats: { inProgress, nextDueDate },
  };
}

export function createGuestProject(input: CreateProjectInput): ProjectDto {
  const projects = getStoredProjects();
  const now = new Date().toISOString();
  const newProject: ProjectDto = {
    id: `gproj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    groupId: input.groupId || 'guest-workspace',
    name: input.name.trim(),
    description: input.description?.trim() || null,
    color: input.color || 'AMBER',
    status: input.status || 'ACTIVE',
    taskCount: 0,
    openTaskCount: 0,
    doneCount: 0,
    createdAt: now,
    updatedAt: now,
    createdBy: { id: 'guest-user', name: getGuestUser().name },
  };
  projects.unshift(newProject);
  saveProjects(projects);
  return newProject;
}

export function updateGuestProject(id: string, input: UpdateProjectInput): ProjectDto {
  const projects = getStoredProjects();
  const idx = projects.findIndex((p) => p.id === id);
  if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Project not found');

  const prev = projects[idx]!;
  const updated: ProjectDto = {
    ...prev,
    ...input,
    name: input.name !== undefined ? input.name.trim() : prev.name,
    description:
      input.description !== undefined ? input.description?.trim() || null : prev.description,
    color: input.color || prev.color,
    status: input.status || prev.status,
    updatedAt: new Date().toISOString(),
  };

  projects[idx] = updated;
  saveProjects(projects);

  // Sync project info on tasks belonging to this project
  const tasks = getStoredTasks();
  let tasksChanged = false;
  tasks.forEach((t) => {
    if (t.projectId === id) {
      t.project = {
        id: updated.id,
        name: updated.name,
        color: updated.color,
        status: updated.status,
      };
      tasksChanged = true;
    }
  });
  if (tasksChanged) saveTasks(tasks);

  return updated;
}

export function removeGuestProject(id: string): { movedToInbox: number } {
  const projects = getStoredProjects();
  const tasks = getStoredTasks();

  const remainingProjects = projects.filter((p) => p.id !== id);
  saveProjects(remainingProjects);

  let movedToInbox = 0;
  tasks.forEach((t) => {
    if (t.projectId === id) {
      t.projectId = null;
      t.project = null;
      movedToInbox++;
    }
  });
  if (movedToInbox > 0) saveTasks(tasks);

  return { movedToInbox };
}

// ──────────────────────────────── Tags CRUD ────────────────────────────────

export function listGuestTags(): TagDto[] {
  const tasks = getStoredTasks();
  const counts = new Map<string, { name: string; slug: string; count: number }>();

  tasks.forEach((t) => {
    t.tags.forEach((tag) => {
      const slug = tag.slug.toLowerCase();
      const existing = counts.get(slug);
      if (existing) {
        existing.count++;
      } else {
        counts.set(slug, { name: tag.name, slug, count: 1 });
      }
    });
  });

  return Array.from(counts.values())
    .map((item, idx) => ({
      id: `gtag-${item.slug}-${idx}`,
      name: item.name,
      slug: item.slug,
      taskCount: item.count,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ──────────────────────────────── Groups (Limited for Guests) ────────────────────────────────

export function listGuestGroups(): GroupSummaryDto[] {
  return [];
}

export function getGuestGroup(_id: string): GroupDetailDto {
  throw new ApiError(403, 'FORBIDDEN', 'Guest accounts cannot access groups.');
}

export function createGuestGroup(_dto: CreateGroupInput): GroupSummaryDto {
  throw new ApiError(
    403,
    'FORBIDDEN',
    'Guest accounts cannot create groups. Please sign up or log in.',
  );
}

export function updateGuestGroup(_id: string, _dto: UpdateGroupInput): GroupSummaryDto {
  throw new ApiError(403, 'FORBIDDEN', 'Guest accounts cannot modify groups.');
}

export function removeGuestGroup(_id: string): void {
  throw new ApiError(403, 'FORBIDDEN', 'Guest accounts cannot delete groups.');
}

// ──────────────────────────── Request Dispatcher ────────────────────────────

export function isGuestHandledPath(path: string, _init?: RequestInit): boolean {
  const pathname = path.split('?')[0] || '';
  // Pass real credentials authentication to backend
  if (
    pathname === '/v1/auth/login' ||
    pathname === '/v1/auth/register' ||
    pathname === '/v1/auth/guest' ||
    pathname === '/v1/auth/forgot-password' ||
    pathname === '/v1/auth/reset-password'
  ) {
    return false;
  }
  return (
    pathname.startsWith('/v1/users/me') ||
    pathname.startsWith('/v1/tasks') ||
    pathname.startsWith('/v1/projects') ||
    pathname.startsWith('/v1/tags') ||
    pathname.startsWith('/v1/groups') ||
    pathname.startsWith('/v1/invitations') ||
    pathname === '/v1/auth/logout'
  );
}

export async function handleGuestRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const parts = path.split('?');
  const pathname = parts[0] || '';
  const search = parts[1] || '';
  const method = (init.method || 'GET').toUpperCase();
  const json = init.json as Record<string, unknown> | undefined;
  const sp = new URLSearchParams(search);

  // Auth logout
  if (pathname === '/v1/auth/logout') {
    setGuestMode(false);
    return undefined as T;
  }

  // User & Settings
  if (pathname === '/v1/users/me') {
    if (method === 'PATCH') {
      return updateGuestUser((json as { name?: string }) || {}) as T;
    }
    return getGuestUser() as T;
  }

  if (pathname === '/v1/users/me/settings') {
    if (method === 'PATCH') {
      return updateGuestSettings((json as UpdateUserSettingsDto) || {}) as T;
    }
    return getGuestSettings() as T;
  }

  // Tasks
  if (pathname === '/v1/tasks') {
    if (method === 'POST') {
      return createGuestTask((json as unknown as CreateTaskInput) || { title: '' }) as T;
    }
    const q: TaskListQuery = {
      projectId: sp.get('projectId') || undefined,
      groupId: sp.get('groupId') || undefined,
      status: (sp.getAll('status') as TaskStatus[]) || undefined,
      priority: (sp.getAll('priority') as Priority[]) || undefined,
      tag: sp.getAll('tag').length ? sp.getAll('tag') : undefined,
      q: sp.get('q') || undefined,
      due: (sp.get('due') as DueFilter) || undefined,
      today: sp.get('today') || undefined,
      startFrom: sp.get('startFrom') || undefined,
      startTo: sp.get('startTo') || undefined,
      dueFrom: sp.get('dueFrom') || undefined,
      dueTo: sp.get('dueTo') || undefined,
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      hideCompleted: sp.get('hideCompleted') === 'true',
      projectStatus: (sp.get('projectStatus') as ProjectStatusFilter) || undefined,
      sort: (sp.get('sort') as TaskSort) || undefined,
      order: (sp.get('order') as SortOrder) || undefined,
      page: sp.get('page') ? Number(sp.get('page')) : undefined,
      pageSize: sp.get('pageSize') ? Number(sp.get('pageSize')) : undefined,
    };
    return listGuestTasks(q) as T;
  }

  if (pathname.startsWith('/v1/tasks/')) {
    const rest = pathname.replace('/v1/tasks/', '');

    if (rest.endsWith('/complete') && method === 'POST') {
      const id = rest.replace('/complete', '');
      return completeGuestTask(id, json?.expectedUpdatedAt as string | undefined) as T;
    }

    if (rest.endsWith('/restore') && method === 'POST') {
      const id = rest.replace('/restore', '');
      return restoreGuestTask(id, json?.expectedUpdatedAt as string | undefined) as T;
    }

    if (rest.endsWith('/undelete') && method === 'POST') {
      const id = rest.replace('/undelete', '');
      return undeleteGuestTask(id) as T;
    }

    if (rest.includes('/subtasks')) {
      const [taskId, , subtaskId] = rest.split('/');
      if (!subtaskId && method === 'POST') {
        return addGuestSubtask(
          taskId!,
          (json?.title as string) || '',
          json?.expectedUpdatedAt as string | undefined,
        ) as T;
      }
      if (subtaskId && method === 'PATCH') {
        return updateGuestSubtask(
          taskId!,
          subtaskId,
          (json as {
            title?: string;
            done?: boolean;
            position?: number;
            expectedUpdatedAt?: string;
          }) || {},
        ) as T;
      }
      if (subtaskId && method === 'DELETE') {
        return removeGuestSubtask(
          taskId!,
          subtaskId,
          sp.get('expectedUpdatedAt') || undefined,
        ) as T;
      }
    }

    // Single task ID
    const id = rest;
    if (method === 'GET') {
      return getGuestTask(id, sp.get('expectedUpdatedAt') || undefined) as T;
    }
    if (method === 'PATCH') {
      return updateGuestTask(id, (json as unknown as UpdateTaskInput) || {}) as T;
    }
    if (method === 'DELETE') {
      removeGuestTask(id, sp.get('expectedUpdatedAt') || undefined);
      return undefined as T;
    }
  }

  // Projects
  if (pathname === '/v1/projects/counts') {
    return getGuestProjectCounts() as T;
  }

  if (pathname === '/v1/projects') {
    if (method === 'POST') {
      return createGuestProject((json as unknown as CreateProjectInput) || { name: '' }) as T;
    }
    return listGuestProjects({
      status: (sp.get('status') as ProjectStatusFilter) || undefined,
      q: sp.get('q') || undefined,
      sort: (sp.get('sort') as ProjectSort) || undefined,
      preview: sp.get('preview') === 'true',
    }) as T;
  }

  if (pathname.startsWith('/v1/projects/')) {
    const id = pathname.replace('/v1/projects/', '');
    if (method === 'GET') {
      return getGuestProject(id) as T;
    }
    if (method === 'PATCH') {
      return updateGuestProject(id, (json as unknown as UpdateProjectInput) || {}) as T;
    }
    if (method === 'DELETE') {
      return removeGuestProject(id) as T;
    }
  }

  // Tags
  if (pathname === '/v1/tags') {
    return listGuestTags() as T;
  }

  // Groups & invitations: Guest accounts have limited group access (personal workspace only, cannot create/join shared groups)
  if (pathname === '/v1/groups') {
    if (method === 'POST') {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Guest accounts cannot create groups. Please sign up or log in.',
      );
    }
    return [] as T;
  }

  if (pathname.startsWith('/v1/groups/')) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Guest accounts cannot access groups. Please sign up or log in.',
    );
  }

  if (pathname.startsWith('/v1/invitations')) {
    if (method === 'GET' && (pathname.endsWith('/mine') || pathname === '/v1/invitations/mine')) {
      return [] as T;
    }
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Guest accounts cannot manage invitations. Please sign up or log in.',
    );
  }

  throw new ApiError(404, 'NOT_FOUND', `Unhandled guest path: ${path}`);
}
