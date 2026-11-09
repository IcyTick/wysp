import { PRIORITY_LABEL, TASK_STATUS_LABEL, type ProjectColor, type TaskDto } from '@wysp/shared';
import { formatMedium, formatShort, relativeDay } from '@/shared/lib/dates';

export { PRIORITY_LABEL, TASK_STATUS_LABEL };

/** Whole meta lines take the colour of their project (lavender/cyan/amber/mint), as in the designs. */
export const projectTone: Record<ProjectColor, string> = {
  LAVENDER: 'text-lavender',
  CYAN: 'text-link',
  AMBER: 'text-amber',
  MINT: 'text-mint',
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
    const when = t.dueDate
      ? [relativeDay(t.dueDate, today) ?? formatShort(t.dueDate), t.dueTime]
          .filter(Boolean)
          .join(', ')
      : null;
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
    return [
      t.dueTime,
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
  return [
    t.dueDate ? formatShort(t.dueDate) : null,
    t.dueTime,
    project,
    tags,
    total ? `${done}/${total} subtasks` : null,
  ].filter(Boolean) as string[];
}
