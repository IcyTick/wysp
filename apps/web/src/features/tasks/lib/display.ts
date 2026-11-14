import { PRIORITY_LABEL, TASK_STATUS_LABEL, type Priority, type TaskDto } from '@wysp/shared';
import { formatMedium, formatShort, relativeDay } from '@/shared/lib/dates';
import { projectTone } from '../../projects/lib/colors';

export { PRIORITY_LABEL, TASK_STATUS_LABEL, projectTone };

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

export const dueText = (t: Pick<TaskDto, 'dueDate' | 'dueTime'>): string | null =>
  t.dueDate ? [formatShort(t.dueDate), t.dueTime].filter(Boolean).join(' · ') : null;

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
): string | null {
  if (t.startDate && t.dueDate) {
    if (t.startDate === t.dueDate) {
      const timeSpan =
        t.startTime && t.dueTime ? `${t.startTime} – ${t.dueTime}` : (t.startTime ?? t.dueTime);
      return [formatShort(t.startDate), timeSpan].filter(Boolean).join(' · ');
    }
    return `${formatShort(t.startDate)} – ${formatShort(t.dueDate)}`;
  }
  if (t.startDate) {
    return [`Starts ${formatShort(t.startDate)}`, t.startTime].filter(Boolean).join(' · ');
  }
  if (t.dueDate) {
    return [`Due ${formatShort(t.dueDate)}`, t.dueTime].filter(Boolean).join(' · ');
  }
  return null;
}

export type RowContext = 'today' | 'upcoming' | 'inbox' | 'group';

/** The grey/colour line under a task title. One function, used by every list, desktop and mobile. */
export function metaParts(t: TaskDto, ctx: RowContext, today: string): string[] {
  const { done, total } = subtaskProgress(t);
  const tags = t.tags.map((x) => `#${x.name}`).join(' ');
  const project = t.project?.name ?? null;
  if (ctx === 'inbox') {
    return [
      TASK_STATUS_LABEL[t.status],
      PRIORITY_LABEL[t.priority],
      project ?? 'No project',
      `${t.tags.length} tags`,
      `${total} subtasks`,
    ];
  }
  if (ctx === 'group') {
    const when =
      taskDateText(t) ??
      (t.dueDate
        ? [relativeDay(t.dueDate, today) ?? formatShort(t.dueDate), t.dueTime]
            .filter(Boolean)
            .join(', ')
        : null);
    return [
      t.assignee?.name ?? 'Unassigned',
      when,
      project,
      tags,
      total ? `${done}/${total} subtasks` : null,
      PRIORITY_LABEL[t.priority],
    ].filter(Boolean) as string[];
  }
  if (ctx === 'upcoming') {
    const range =
      t.startDate && t.dueDate && t.startDate !== t.dueDate
        ? `${formatShort(t.startDate)} – ${formatShort(t.dueDate)}`
        : null;
    return [
      range ?? t.dueTime ?? t.startTime,
      project,
      tags,
      TASK_STATUS_LABEL[t.status],
      PRIORITY_LABEL[t.priority],
    ].filter(Boolean) as string[];
  }
  if (t.status === 'DONE') {
    return [
      `Completed ${t.completedAt ? formatShort(t.completedAt.slice(0, 10)) : ''}`.trim(),
      project,
      tags,
      total ? `${done}/${total} subtasks` : null,
    ].filter(Boolean) as string[];
  }
  if (isOverdue(t, today))
    return [`Due ${formatMedium(t.dueDate!)}`, t.dueTime, project, tags].filter(
      Boolean,
    ) as string[];

  const dateDisplay =
    t.startDate && t.dueDate && t.startDate !== t.dueDate
      ? `${formatShort(t.startDate)} – ${formatShort(t.dueDate)}`
      : t.dueDate
        ? formatShort(t.dueDate)
        : t.startDate
          ? `Starts ${formatShort(t.startDate)}`
          : null;

  return [
    dateDisplay,
    t.dueTime ?? t.startTime,
    project,
    tags,
    total ? `${done}/${total} subtasks` : null,
  ].filter(Boolean) as string[];
}
