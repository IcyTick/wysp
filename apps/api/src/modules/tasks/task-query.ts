import type { Prisma } from '@prisma/client';
import type { SortOrder, TaskSort } from '@wysp/shared';
import { parseDate } from '../../common/dates';
import type { ListTasksQueryDto } from './dto/task.dto';

/** Translates the public filter vocabulary into a Prisma `where`. Always excludes soft-deleted tasks. */
export function buildTaskWhere(
  q: ListTasksQueryDto,
  groupId: string,
  userId: string,
  today: string,
): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [{ groupId, deletedAt: null }];
  const todayDate = parseDate(today);

  if (q.projectId === 'inbox') and.push({ projectId: null });
  else if (q.projectId) and.push({ projectId: q.projectId });
  else {
    // Active / Archived / All. Tasks without a project (Inbox) always match "Active" and "All".
    const ps = q.projectStatus ?? 'ACTIVE';
    if (ps === 'ACTIVE') and.push({ OR: [{ projectId: null }, { project: { status: 'ACTIVE' } }] });
    if (ps === 'ARCHIVED') and.push({ project: { status: 'ARCHIVED' } });
  }

  if (q.status?.length) and.push({ status: { in: q.status } });
  if (q.hideCompleted) and.push({ status: { not: 'DONE' } });
  if (q.priority?.length) and.push({ priority: { in: q.priority } });
  if (q.tag?.length)
    and.push({
      tags: {
        some: { tag: { slug: { in: q.tag.map((t) => t.replace(/^#/, '').toLowerCase()) } } },
      },
    });

  if (q.due === 'overdue') and.push({ dueDate: { lt: todayDate }, status: { not: 'DONE' } });
  if (q.due === 'today') and.push({ dueDate: todayDate });
  if (q.due === 'upcoming') and.push({ dueDate: { gt: todayDate } });
  if (q.due === 'none') and.push({ dueDate: null });
  if (q.dueFrom) and.push({ dueDate: { gte: parseDate(q.dueFrom) } });
  if (q.dueTo) and.push({ dueDate: { lte: parseDate(q.dueTo) } });

  if (q.assigneeId === 'me') and.push({ assigneeId: userId });
  else if (q.assigneeId === 'none') and.push({ assigneeId: null });
  else if (q.assigneeId) and.push({ assigneeId: q.assigneeId });

  if (q.q) {
    const contains = { contains: q.q, mode: 'insensitive' as const };
    and.push({
      OR: [
        { title: contains },
        { description: contains },
        { category: contains },
        { tags: { some: { tag: { name: contains } } } },
      ],
    });
  }
  return { AND: and };
}

/** Stable ordering: the requested key, then creation time and id so pages never overlap or skip. */
export function buildTaskOrderBy(
  sort: TaskSort = 'due',
  order: SortOrder = 'asc',
): Prisma.TaskOrderByWithRelationInput[] {
  const nullsLast = { sort: order, nulls: 'last' as const };
  const tail: Prisma.TaskOrderByWithRelationInput[] = [{ createdAt: 'desc' }, { id: 'asc' }];
  switch (sort) {
    case 'priority':
      return [
        { priority: order },
        { dueDate: { sort: 'asc', nulls: 'last' } },
        { dueTime: { sort: 'asc', nulls: 'last' } },
        ...tail,
      ];
    case 'created':
      return [{ createdAt: order }, { id: 'asc' }];
    case 'title':
      return [{ title: order }, ...tail];
    case 'completed':
      return [{ completedAt: nullsLast }, ...tail];
    case 'due':
    default:
      return [{ dueDate: nullsLast }, { dueTime: nullsLast }, { priority: 'asc' }, ...tail];
  }
}
