/**
 * Domain vocabulary taken directly from the supplied WYSP screens
 * (Components sheet: "Task model: title, description, status (To Do / In Progress / Done),
 * due date/time, priority (High / Medium / Low), subtasks, project, tags").
 * Only shared constants and types live here — no behaviour.
 */

export const TASK_STATUS = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUS)[number];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

export const PRIORITY = ['HIGH', 'MEDIUM', 'LOW'] as const;
export type Priority = (typeof PRIORITY)[number];
export const PRIORITY_LABEL: Record<Priority, string> = {
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

/** Group roles: "Admin manages members and group tasks. Member updates assigned tasks only." */
export const GROUP_ROLE = ['ADMIN', 'MEMBER'] as const;
export type GroupRole = (typeof GROUP_ROLE)[number];

export const INVITATION_STATUS = ['PENDING', 'ACCEPTED', 'DECLINED', 'REVOKED'] as const;
export type InvitationStatus = (typeof INVITATION_STATUS)[number];

/** ThemeToggle: Light / Dark / System. */
export const THEME_PREFERENCE = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof THEME_PREFERENCE)[number];

/** Project colour swatches (4 dots on the Add/Edit project forms). */
export const PROJECT_COLOR = [
  'LAVENDER',
  'CYAN',
  'AMBER',
  'MINT',
  'ROSE',
  'INDIGO',
  'EMERALD',
  'CORAL',
  'SKY',
  'VIOLET',
  'SLATE',
  'GOLD',
] as const;
export type ProjectColor = (typeof PROJECT_COLOR)[number];

export const PROJECT_STATUS = ['ACTIVE', 'ARCHIVED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUS)[number];

/** Validation contract from the form patterns sheet: "Required · 1–80 characters". */
export const LIMITS = {
  projectNameMin: 1,
  projectNameMax: 80,
} as const;

export interface ApiHealth {
  status: 'ok';
  service: string;
  time: string;
}

// ── API contract (used by @wysp/api and the web client) ──────────────────────────────────────────

export const API_PREFIX = 'api';
export const API_VERSION = 'v1';

/** Stable, machine-readable error codes. The HTTP status says *class*, the code says *what*. */
export const ERROR_CODE = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'NOT_FOUND',
  'TASK_DELETED',
  'STALE_TASK',
  'CONFLICT',
  'EMAIL_TAKEN',
  'INVALID_TOKEN',
  'LAST_ADMIN',
  'ALREADY_MEMBER',
  'INVITATION_EXPIRED',
  'ORIGIN_NOT_ALLOWED',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODE)[number];

export interface ApiErrorDetail {
  field: string;
  messages: string[];
}

/** Every non-2xx response from the API has this shape. */
export interface ApiErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details?: ApiErrorDetail[];
  requestId: string;
  timestamp: string;
  path: string;
}

/** Authenticated user as returned by the API (never includes credentials). */
export interface ApiUser {
  id: string;
  email: string;
  name: string;
  personalWorkspaceId: string;
}

export interface UserSettingsDto {
  theme: ThemePreference;
  dueReminders: boolean;
  groupAssignments: boolean;
  reduceMotion: boolean;
  alwaysShowFocus: boolean;
  keyboardShortcuts: boolean;
  timeZone: string;
  updatedAt: string;
}

export interface UpdateUserSettingsDto {
  theme?: ThemePreference;
  dueReminders?: boolean;
  groupAssignments?: boolean;
  reduceMotion?: boolean;
  alwaysShowFocus?: boolean;
  keyboardShortcuts?: boolean;
  timeZone?: string;
}

export interface UpdateProfileDto {
  name?: string;
  email?: string;
}

export * from './tasks';
export * from './groups';
