import { PRIORITY_LABEL, TASK_STATUS_LABEL, type Priority, type TaskDto, type TaskStatus } from '@wysp/shared';
import { formatMedium, formatShort, toPersianDigits } from '../../../shared/lib/dates.ts';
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

export type RowContext = 'today' | 'upcoming' | 'inbox' | 'group';

/** The grey/colour line under a task title: start-end date-time and status only for v0.2. */
export function metaParts(t: TaskDto, ctx: RowContext, _today: string, lang = 'en'): string[] {
  const isFa = lang === 'fa';
  const statusStr = getStatusLabel(t.status, lang);

  if (ctx === 'upcoming') {
    return [taskDateText(t, lang), statusStr].filter(Boolean) as string[];
  }
  if (t.status === 'DONE') {
    const completedPrefix = isFa ? 'تکمیل‌شده' : 'Completed';
    return [
      `${completedPrefix} ${t.completedAt ? formatShort(t.completedAt.slice(0, 10), lang) : ''}`.trim(),
    ].filter(Boolean) as string[];
  }
  if (isOverdue(t, _today)) {
    const duePrefix = isFa ? 'پایان' : 'End';
    const dueTimeDisplay = t.dueTime ? (isFa ? toPersianDigits(t.dueTime) : t.dueTime) : null;
    return [`${duePrefix} ${formatMedium(t.dueDate!, lang)}`, dueTimeDisplay].filter(
      Boolean,
    ) as string[];
  }

  return [taskDateText(t, lang)].filter(Boolean) as string[];
}
