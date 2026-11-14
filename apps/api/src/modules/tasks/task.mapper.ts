import type { Prisma } from '@prisma/client';
import type { TaskDto } from '@wysp/shared';
import { formatDate, formatTime } from '../../common/dates';

export const taskInclude = {
  project: { select: { id: true, name: true, color: true, status: true } },
  assignee: { include: { user: { select: { id: true, name: true } } } },
  subtasks: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.TaskInclude;

export type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

export function toTaskDto(t: TaskWithRelations): TaskDto {
  return {
    id: t.id,
    groupId: t.groupId,
    projectId: t.projectId,
    project: t.project,
    creatorId: t.creatorId,
    assigneeId: t.assigneeId,
    assignee: t.assignee ? { id: t.assignee.user.id, name: t.assignee.user.name } : null,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    startDate: t.startDate ? formatDate(t.startDate) : null,
    startTime: t.startTime ? formatTime(t.startTime) : null,
    dueDate: t.dueDate ? formatDate(t.dueDate) : null,
    dueTime: t.dueTime ? formatTime(t.dueTime) : null,
    category: t.category,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    tags: t.tags.map((x) => x.tag).sort((a, b) => a.name.localeCompare(b.name)),
    subtasks: t.subtasks.map((s) => ({
      id: s.id,
      title: s.title,
      done: s.done,
      position: s.position,
    })),
  };
}
