import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { formatLong, relativeDay } from '../../../shared/lib/dates.ts';
import { getPriorityLabel, getStatusLabel, isDone, isOverdue } from './display.ts';

export const TASK_GROUP_BY = [
  'completion',
  'due',
  'dueTime',
  'priority',
  'status',
  'project',
  'none',
] as const;

export type TaskGroupBy = (typeof TASK_GROUP_BY)[number];

export interface TaskGroup {
  key: string;
  label: string;
  /** Optional raw ISO date when grouped by due date (useful for calendar/drag targets). */
  date?: string;
  tasks: TaskDto[];
}

export function getGroupByLabel(groupBy: TaskGroupBy, lang = 'en'): string {
  const isFa = lang === 'fa';
  switch (groupBy) {
    case 'completion':
      return isFa ? 'تکمیل‌شده / فعال' : 'Completion';
    case 'due':
      return isFa ? 'تاریخ سررسید' : 'Due date';
    case 'dueTime':
      return isFa ? 'ساعت سررسید' : 'Due time';
    case 'priority':
      return isFa ? 'اولویت' : 'Priority';
    case 'status':
      return isFa ? 'وضعیت' : 'Status';
    case 'project':
      return isFa ? 'پروژه' : 'Project';
    case 'none':
      return isFa ? 'بدون گروه‌بندی' : 'None';
  }
}

export function formatDayGroupLabel(
  iso: string,
  today: string,
  lang = 'en',
  overdue = false,
): string {
  const isFa = lang === 'fa';
  const rel = relativeDay(iso, today, lang);
  const formatted = formatLong(iso, lang);
  if (rel) return `${rel} · ${formatted}`;
  if (overdue && iso < today) return `${isFa ? 'به‌تعویق‌افتاده' : 'Overdue'} · ${formatted}`;
  return formatted;
}

export function getLocalDateKey(isoTimestamp?: string | null): string | null {
  if (!isoTimestamp) return null;
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDueTimeBucket(t: TaskDto, today: string): 'overdue' | 'morning' | 'afternoon' | 'evening' | 'no-time' {
  if (isOverdue(t, today)) return 'overdue';
  const time = t.dueTime ?? t.startTime;
  if (!time) return 'no-time';
  const hour = parseInt(time.slice(0, 2), 10);
  if (Number.isNaN(hour)) return 'no-time';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function groupTasks(
  tasks: TaskDto[],
  groupBy: TaskGroupBy,
  today: string,
  lang = 'en',
): TaskGroup[] {
  const isFa = lang === 'fa';
  if (tasks.length === 0) return [];

  if (groupBy === 'none') {
    return [{ key: 'all', label: isFa ? 'همه وظایف' : 'All tasks', tasks }];
  }

  if (groupBy === 'completion') {
    const active: TaskDto[] = [];
    const completed: TaskDto[] = [];
    for (const t of tasks) {
      if (isDone(t)) completed.push(t);
      else active.push(t);
    }
    const groups: TaskGroup[] = [];
    if (active.length) {
      groups.push({ key: 'active', label: isFa ? 'فعال' : 'Active', tasks: active });
    }
    if (completed.length) {
      groups.push({ key: 'completed', label: isFa ? 'تکمیل‌شده' : 'Completed', tasks: completed });
    }
    return groups;
  }

  if (groupBy === 'due') {
    const map = new Map<string, TaskDto[]>();
    const undated: TaskDto[] = [];
    for (const t of tasks) {
      const date = t.dueDate ?? t.startDate;
      if (!date) {
        undated.push(t);
        continue;
      }
      let arr = map.get(date);
      if (!arr) {
        arr = [];
        map.set(date, arr);
      }
      arr.push(t);
    }
    const groups: TaskGroup[] = [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => {
        const hasOpenOverdue = date < today && items.some((x) => !isDone(x));
        return {
          key: date,
          date,
          label: formatDayGroupLabel(date, today, lang, hasOpenOverdue),
          tasks: items,
        };
      });
    if (undated.length) {
      groups.push({
        key: 'no-date',
        label: isFa ? 'بدون تاریخ سررسید' : 'No due date',
        tasks: undated,
      });
    }
    return groups;
  }

  if (groupBy === 'dueTime') {
    const order = ['overdue', 'morning', 'afternoon', 'evening', 'no-time'] as const;
    const labels: Record<(typeof order)[number], string> = {
      overdue: isFa ? 'به‌تعویق‌افتاده' : 'Overdue',
      morning: isFa ? 'صبح (قبل از ۱۲:۰۰)' : 'Morning (before 12:00)',
      afternoon: isFa ? 'بعدازظهر (۱۲:۰۰ تا ۱۷:۰۰)' : 'Afternoon (12:00–17:00)',
      evening: isFa ? 'شب (بعد از ۱۷:۰۰)' : 'Evening (after 17:00)',
      'no-time': isFa ? 'بدون ساعت مشخص' : 'All day / No time',
    };
    const map = new Map<string, TaskDto[]>();
    for (const t of tasks) {
      const b = getDueTimeBucket(t, today);
      let arr = map.get(b);
      if (!arr) {
        arr = [];
        map.set(b, arr);
      }
      arr.push(t);
    }
    return order
      .filter((k) => map.has(k))
      .map((k) => ({ key: k, label: labels[k], tasks: map.get(k)! }));
  }

  if (groupBy === 'priority') {
    const order: Priority[] = ['HIGH', 'MEDIUM', 'LOW'];
    const map = new Map<Priority, TaskDto[]>();
    for (const t of tasks) {
      let arr = map.get(t.priority);
      if (!arr) {
        arr = [];
        map.set(t.priority, arr);
      }
      arr.push(t);
    }
    return order
      .filter((p) => map.has(p))
      .map((p) => ({ key: p, label: getPriorityLabel(p, lang), tasks: map.get(p)! }));
  }

  if (groupBy === 'status') {
    const order: TaskStatus[] = ['IN_PROGRESS', 'TODO', 'DONE'];
    const map = new Map<TaskStatus, TaskDto[]>();
    for (const t of tasks) {
      let arr = map.get(t.status);
      if (!arr) {
        arr = [];
        map.set(t.status, arr);
      }
      arr.push(t);
    }
    return order
      .filter((s) => map.has(s))
      .map((s) => ({ key: s, label: getStatusLabel(s, lang), tasks: map.get(s)! }));
  }

  // project
  const byProj = new Map<string, { label: string; tasks: TaskDto[] }>();
  const inbox: TaskDto[] = [];
  for (const t of tasks) {
    if (!t.project) {
      inbox.push(t);
      continue;
    }
    let entry = byProj.get(t.project.id);
    if (!entry) {
      entry = { label: t.project.name, tasks: [] };
      byProj.set(t.project.id, entry);
    }
    entry.tasks.push(t);
  }
  const groups: TaskGroup[] = [...byProj.entries()]
    .sort(([, a], [, b]) => a.label.localeCompare(b.label))
    .map(([id, entry]) => ({ key: id, label: entry.label, tasks: entry.tasks }));
  if (inbox.length) {
    groups.push({ key: 'inbox', label: isFa ? 'صندوق ورودی' : 'Inbox', tasks: inbox });
  }
  return groups;
}
