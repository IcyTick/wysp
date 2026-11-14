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
  if (q.due === 'today') {
    and.push({
      OR: [
        { dueDate: todayDate },
        { startDate: todayDate },
        {
          AND: [
            { startDate: { lt: todayDate } },
            { OR: [{ dueDate: { gte: todayDate } }, { dueDate: null }] },
            { status: { not: 'DONE' } },
          ],
        },
      ],
    });
  }
  if (q.due === 'upcoming') {
    and.push({
      OR: [
        { startDate: { gt: todayDate } },
        { AND: [{ startDate: null }, { dueDate: { gt: todayDate } }] },
      ],
    });
  }
  if (q.due === 'none') and.push({ startDate: null, dueDate: null });

  if (q.startFrom) and.push({ startDate: { gte: parseDate(q.startFrom) } });
  if (q.startTo) and.push({ startDate: { lte: parseDate(q.startTo) } });

  const fromVal = q.from ?? q.dueFrom;
  const toVal = q.to ?? q.dueTo;
  if (fromVal && toVal) {
    const fromDate = parseDate(fromVal);
    const toDate = parseDate(toVal);
    and.push({
      OR: [
        {
          AND: [
            { startDate: { not: null, lte: toDate } },
            { dueDate: { not: null, gte: fromDate } },
          ],
        },
        {
          AND: [{ startDate: { gte: fromDate, lte: toDate } }, { dueDate: null }],
        },
        {
          AND: [{ dueDate: { gte: fromDate, lte: toDate } }, { startDate: null }],
        },
      ],
    });
  } else if (fromVal) {
    const fromDate = parseDate(fromVal);
    and.push({ OR: [{ dueDate: { gte: fromDate } }, { startDate: { gte: fromDate } }] });
  } else if (toVal) {
    const toDate = parseDate(toVal);
    and.push({ OR: [{ startDate: { lte: toDate } }, { dueDate: { lte: toDate } }] });
  }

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
    case 'start':
      return [
        { startDate: nullsLast },
        { startTime: nullsLast },
        { dueDate: nullsLast },
        { dueTime: nullsLast },
        { priority: 'asc' },
        ...tail,
      ];
    case 'due':
    default:
      return [
        { dueDate: nullsLast },
        { dueTime: nullsLast },
        { startDate: nullsLast },
        { startTime: nullsLast },
        { priority: 'asc' },
        ...tail,
      ];
  }
}
