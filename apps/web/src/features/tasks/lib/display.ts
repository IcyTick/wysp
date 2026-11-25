import { PRIORITY_LABEL, TASK_STATUS_LABEL, type Priority, type TaskDto, type TaskStatus } from '@wysp/shared';
import { formatMedium, formatShort, relativeDay, toPersianDigits } from '../../../shared/lib/dates.ts';
import { projectTone } from '../../projects/lib/colors.ts';

export { PRIORITY_LABEL, TASK_STATUS_LABEL, projectTone };

export const TASK_STATUS_LABEL_FA: Record<TaskStatus, string> = {
  TODO: 'در انتظار',
  IN_PROGRESS: 'در حال انجام',
  DONE: 'تکمیل‌شده',
};

export const PRIORITY_LABEL_FA: Record<Priority, string> = {
  HIGH: 'زیاد',
  MEDIUM: 'متوسط',
  LOW: 'کم',
};

export function getStatusLabel(status: TaskStatus, lang = 'en'): string {
  return lang === 'fa' ? TASK_STATUS_LABEL_FA[status] : TASK_STATUS_LABEL[status];
}

export function getPriorityLabel(priority: Priority, lang = 'en'): string {
  return lang === 'fa' ? PRIORITY_LABEL_FA[priority] : PRIORITY_LABEL[priority];
}

export const PRIORITY_COLOR: Record<Priority, string> = {
  HIGH: 'text-lavender',
  MEDIUM: 'text-amber',
  LOW: 'text-mint',
};

export const PRIORITY_BG: Record<Priority, string> = {
  HIGH: 'bg-lavender',
  MEDIUM: 'bg-amber',
  LOW: 'bg-mint',
};

export const isDone = (t: Pick<TaskDto, 'status'>) => t.status === 'DONE';
export const isOverdue = (t: Pick<TaskDto, 'dueDate' | 'status'>, today: string) =>
  !!t.dueDate && t.dueDate < today && t.status !== 'DONE';
export const subtaskProgress = (t: Pick<TaskDto, 'subtasks'>) => ({
  done: t.subtasks.filter((s) => s.done).length,
  total: t.subtasks.length,
});

export const dueText = (t: Pick<TaskDto, 'dueDate' | 'dueTime'>, lang = 'en'): string | null =>
  t.dueDate
    ? [
        formatShort(t.dueDate, lang),
        t.dueTime ? (lang === 'fa' ? toPersianDigits(t.dueTime) : t.dueTime) : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

export function isTaskOnDate(t: Pick<TaskDto, 'startDate' | 'dueDate'>, iso: string): boolean {
  if (t.startDate && t.dueDate) {
    return t.startDate <= iso && iso <= t.dueDate;
  }
  if (t.startDate) return t.startDate === iso;
  if (t.dueDate) return t.dueDate === iso;
  return false;
}

export function taskDateText(
  t: Pick<TaskDto, 'startDate' | 'startTime' | 'dueDate' | 'dueTime'>,
  lang = 'en',
): string | null {
  const isFa = lang === 'fa';
  const startTime = t.startTime ? (isFa ? toPersianDigits(t.startTime) : t.startTime) : null;
  const dueTime = t.dueTime ? (isFa ? toPersianDigits(t.dueTime) : t.dueTime) : null;

  if (t.startDate && t.dueDate) {
    if (t.startDate === t.dueDate) {
      const timeSpan =
        startTime && dueTime ? `${startTime} – ${dueTime}` : (startTime ?? dueTime);
      return [formatShort(t.startDate, lang), timeSpan].filter(Boolean).join(' · ');
    }
    return `${formatShort(t.startDate, lang)} – ${formatShort(t.dueDate, lang)}`;
  }
  if (t.startDate) {
    const prefix = isFa ? 'شروع' : 'Starts';
    return [`${prefix} ${formatShort(t.startDate, lang)}`, startTime].filter(Boolean).join(' · ');
  }
  if (t.dueDate) {
    const prefix = isFa ? 'موعد' : 'Due';
    return [`${prefix} ${formatShort(t.dueDate, lang)}`, dueTime].filter(Boolean).join(' · ');
  }
  return null;
}

export function formatTimestampTime(isoTimestamp?: string | null, lang = 'en'): string | null {
  if (!isoTimestamp) return null;
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return null;
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const raw = `${hours}:${mins}`;
  return lang === 'fa' ? toPersianDigits(raw) : raw;
}

export type RowContext = 'today' | 'upcoming' | 'inbox' | 'group';

/** The grey/colour line under a task title. One function, used by every list, desktop and mobile. */
export function metaParts(t: TaskDto, ctx: RowContext, today: string, lang = 'en'): string[] {
  const isFa = lang === 'fa';
  const { done, total } = subtaskProgress(t);
  const tags = t.tags.map((x) => `#${x.name}`).join(' ');
  const project = t.project?.name ?? null;
  const noProjectLabel = isFa ? 'بدون پروژه' : 'No project';
  const tagsLabel = isFa ? 'برچسب' : 'tags';
  const subtasksLabel = isFa ? 'زیر وظیفه' : 'subtasks';
  const unassignedLabel = isFa ? 'واگذار‌نشده' : 'Unassigned';

  const statusStr = getStatusLabel(t.status, lang);
  const priorityStr = getPriorityLabel(t.priority, lang);

  if (ctx === 'inbox') {
    return [
      statusStr,
      priorityStr,
      project ?? noProjectLabel,
      `${isFa ? toPersianDigits(t.tags.length) : t.tags.length} ${tagsLabel}`,
      `${isFa ? toPersianDigits(total) : total} ${subtasksLabel}`,
    ];
  }
  if (ctx === 'group') {
    const when =
      taskDateText(t, lang) ??
      (t.dueDate
        ? [
            relativeDay(t.dueDate, today, lang) ?? formatShort(t.dueDate, lang),
            t.dueTime ? (isFa ? toPersianDigits(t.dueTime) : t.dueTime) : null,
          ]
            .filter(Boolean)
            .join(', ')
        : null);
    return [
      t.assignee?.name ?? unassignedLabel,
      when,
      project,
      tags,
      total
        ? `${isFa ? `${toPersianDigits(done)}/${toPersianDigits(total)}` : `${done}/${total}`} ${subtasksLabel}`
        : null,
      priorityStr,
    ].filter(Boolean) as string[];
  }
  if (ctx === 'upcoming') {
    const range =
      t.startDate && t.dueDate && t.startDate !== t.dueDate
        ? `${formatShort(t.startDate, lang)} – ${formatShort(t.dueDate, lang)}`
        : null;
    const timeDisplay = t.dueTime ?? t.startTime;
    return [
      range ?? (timeDisplay ? (isFa ? toPersianDigits(timeDisplay) : timeDisplay) : null),
      project,
      tags,
      statusStr,
      priorityStr,
    ].filter(Boolean) as string[];
  }
  if (t.status === 'DONE') {
    const completedPrefix = isFa ? 'تکمیل‌شده' : 'Completed';
    const ts = t.completedAt ?? t.updatedAt;
    const datePart = t.completedAt ? formatShort(t.completedAt.slice(0, 10), lang) : '';
    const timePart = formatTimestampTime(ts, lang);
    return [
      `${completedPrefix} ${datePart}`.trim(),
      timePart,
      project,
      tags,
      total
        ? `${isFa ? `${toPersianDigits(done)}/${toPersianDigits(total)}` : `${done}/${total}`} ${subtasksLabel}`
        : null,
    ].filter(Boolean) as string[];
  }
  if (isOverdue(t, today)) {
    const duePrefix = isFa ? 'موعد' : 'Due';
    const dueTimeDisplay = t.dueTime ? (isFa ? toPersianDigits(t.dueTime) : t.dueTime) : null;
    return [`${duePrefix} ${formatMedium(t.dueDate!, lang)}`, dueTimeDisplay, project, tags].filter(
      Boolean,
    ) as string[];
  }

  const dateDisplay =
    t.startDate && t.dueDate && t.startDate !== t.dueDate
      ? `${formatShort(t.startDate, lang)} – ${formatShort(t.dueDate, lang)}`
      : t.dueDate
        ? formatShort(t.dueDate, lang)
        : t.startDate
          ? `${isFa ? 'شروع' : 'Starts'} ${formatShort(t.startDate, lang)}`
          : null;

  const rawTime = t.dueTime ?? t.startTime;
  const timeDisplay = rawTime ? (isFa ? toPersianDigits(rawTime) : rawTime) : null;

  return [
    dateDisplay,
    timeDisplay,
    project,
    tags,
    total
      ? `${isFa ? `${toPersianDigits(done)}/${toPersianDigits(total)}` : `${done}/${total}`} ${subtasksLabel}`
      : null,
  ].filter(Boolean) as string[];
}
