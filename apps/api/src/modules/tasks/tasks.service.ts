import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  TASK_LIMITS,
  checkTaskTitle,
  resolveUniqueTaskTitle,
  type Paginated,
  type TagDto,
  type TaskDto,
} from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { formatDate, formatTime, parseDate, parseTime, todayIn } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import type { SessionUser } from '../auth/auth.types';
import { AccessService } from '../authorization/access.service';
import {
  canAssignTask,
  canCreateTask,
  canDeleteTask,
  canToggleSubtask,
  canUpdateTask,
} from '../authorization/policies';
import type {
  CreateTaskDto,
  ListTasksQueryDto,
  SubtaskCreateDto,
  SubtaskUpdateDto,
  UpdateTaskDto,
} from './dto/task.dto';
import { buildTaskOrderBy, buildTaskWhere } from './task-query';
import { taskInclude, toTaskDto } from './task.mapper';

const UNDELETE_WINDOW_MS = 7 * 86_400_000;

const nextUpdatedAt = (prev?: Date | null) =>
  new Date(Math.max(Date.now(), (prev?.getTime() ?? 0) + 1));

const fieldError = (field: string, message: string) =>
  new ApiException(
    HttpStatus.BAD_REQUEST,
    'VALIDATION_FAILED',
    'Some fields need your attention.',
    [{ field, messages: [message] }],
  );

/** Strip a leading "#", collapse spaces; the slug is the case-insensitive identity of a tag. */
const normaliseTag = (raw: string) => {
  const name = raw.replace(/^#+/, '').trim().replace(/\s+/g, ' ');
  return { name, slug: name.toLowerCase() };
};

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  // ───────────────────────────── queries ─────────────────────────────

  async list(user: SessionUser, q: ListTasksQueryDto): Promise<Paginated<TaskDto>> {
    const groupId = q.groupId ?? (await this.access.personalWorkspaceId(user.id));
    await this.access.require(user.id, groupId);

    const today = q.today ?? (await this.todayFor(user.id));
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? TASK_LIMITS.pageSizeDefault;
    const where = buildTaskWhere(q, groupId, user.id, today);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        orderBy: buildTaskOrderBy(q.sort, q.order),
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: taskInclude,
      }),
    ]);
    return { items: rows.map(toTaskDto), total, page, pageSize, hasMore: page * pageSize < total };
  }

  async get(user: SessionUser, id: string, expectedUpdatedAt?: string): Promise<TaskDto> {
    await this.forWrite(user, id, expectedUpdatedAt, {
      deletedMessage: 'This task has been deleted and is no longer accessible.',
      staleMessage:
        'This task has been edited to a newer version. Previous versions cannot be viewed or accessed.',
    });
    return this.load(id);
  }

  async listTags(user: SessionUser, groupId?: string): Promise<TagDto[]> {
    const gid = groupId ?? (await this.access.personalWorkspaceId(user.id));
    await this.access.require(user.id, gid);
    const tags = await this.prisma.tag.findMany({
      where: { groupId: gid },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { tasks: { where: { task: { deletedAt: null } } } } },
      },
    });
    return tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug, taskCount: t._count.tasks }));
  }

  // ───────────────────────────── commands ─────────────────────────────

  async create(user: SessionUser, dto: CreateTaskDto): Promise<TaskDto> {
    const groupId = dto.groupId ?? (await this.access.personalWorkspaceId(user.id));
    const m = await this.access.require(user.id, groupId);
    if (!canCreateTask(m))
      throw ApiException.forbidden('Only group admins can add tasks in this group.');
    if (dto.startTime && !dto.startDate)
      throw fieldError('startTime', 'Add a start date to set a time.');
    if (dto.dueTime && !dto.dueDate) throw fieldError('dueTime', 'Add a due date to set a time.');
    if (dto.startDate && !dto.dueDate)
      throw fieldError('dueDate', 'Add a due date when a start date is set.');
    if (dto.startDate && dto.dueDate && dto.startDate > dto.dueDate) {
      throw fieldError('dueDate', 'Due date cannot be earlier than start date.');
    }
    if (
      dto.startDate &&
      dto.dueDate &&
      dto.startDate === dto.dueDate &&
      dto.startTime &&
      dto.dueTime &&
      dto.startTime > dto.dueTime
    ) {
      throw fieldError('dueTime', 'Due time cannot be earlier than start time.');
    }
    await this.checkReferences(m, groupId, dto);

    const todayStr = new Date().toISOString().slice(0, 10);
    let status = dto.status;
    if (!status) {
      if (dto.startDate && dto.dueDate && dto.startDate <= todayStr && todayStr <= dto.dueDate) {
        status = 'IN_PROGRESS';
      } else {
        status = 'TODO';
      }
    }

    const cat = dto.category?.trim();
    const firstTag = dto.tags?.[0]?.trim() || '';
    let baseDefault = 'Task';
    if (cat && firstTag) {
      baseDefault = `${cat} - ${firstTag} Task`;
    } else if (cat) {
      baseDefault = `${cat} Task`;
    } else if (firstTag) {
      baseDefault = `${firstTag} Task`;
    }

    const finalTitle = await this.validateAndResolveTitle(groupId, dto.title?.trim() || baseDefault);

    const id = await this.prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          groupId,
          creatorId: user.id,
          title: finalTitle,
          description: dto.description?.trim() || null,
          status,
          priority: dto.priority ?? 'MEDIUM',
          startDate: dto.startDate ? parseDate(dto.startDate) : null,
          startTime: dto.startDate && dto.startTime ? parseTime(dto.startTime) : null,
          dueDate: dto.dueDate ? parseDate(dto.dueDate) : null,
          dueTime: dto.dueDate && dto.dueTime ? parseTime(dto.dueTime) : null,
          category: dto.category || null,
          projectId: dto.projectId ?? null,
          assigneeId: dto.assigneeId ?? null,
          completedAt: status === 'DONE' ? new Date() : null,
        },
      });
      if (dto.subtasks?.length) {
        await tx.subtask.createMany({
          data: dto.subtasks.map((title, position) => ({ taskId: task.id, title, position })),
        });
      }
      if (dto.tags?.length) await this.setTags(tx, groupId, task.id, dto.tags);
      return task.id;
    });
    return this.load(id);
  }

  async update(user: SessionUser, id: string, dto: UpdateTaskDto): Promise<TaskDto> {
    const { task, m } = await this.forWrite(user, id, dto.expectedUpdatedAt, {
      deletedMessage: 'This task has been deleted and can no longer be edited.',
      staleMessage:
        'This task was edited since you last loaded it. You cannot save changes on a previous version.',
    });

    const changed = (Object.keys(dto) as (keyof UpdateTaskDto)[]).filter(
      (k) => k !== 'expectedUpdatedAt' && dto[k] !== undefined,
    );
    if (changed.length === 0) return this.load(id);
    if (!canUpdateTask(m, task, changed)) {
      throw ApiException.forbidden(
        m.role === 'MEMBER'
          ? 'Members can only update the status of tasks assigned to them.'
          : 'You can’t change this task.',
      );
    }
    await this.checkReferences(m, task.groupId, dto);

    const data: Prisma.TaskUncheckedUpdateInput = {};
    if (dto.title !== undefined) {
      data.title = await this.validateAndResolveTitle(task.groupId, dto.title, {
        excludeId: id,
        currentTitle: task.title,
      });
    }
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.category !== undefined) data.category = dto.category || null;
    if (dto.projectId !== undefined) data.projectId = dto.projectId;
    if (dto.assigneeId !== undefined) data.assigneeId = dto.assigneeId;
    if (dto.status !== undefined) {
      data.status = dto.status;
      data.completedAt =
        dto.status === 'DONE'
          ? task.status === 'DONE' && task.completedAt
            ? task.completedAt
            : new Date()
          : null;
    }
    const finalStartDate =
      dto.startDate !== undefined
        ? dto.startDate
        : task.startDate
          ? formatDate(task.startDate)
          : null;
    const finalDueDate =
      dto.dueDate !== undefined ? dto.dueDate : task.dueDate ? formatDate(task.dueDate) : null;
    const finalStartTime =
      dto.startTime !== undefined
        ? dto.startTime
        : task.startTime
          ? formatTime(task.startTime)
          : null;
    const finalDueTime =
      dto.dueTime !== undefined ? dto.dueTime : task.dueTime ? formatTime(task.dueTime) : null;

    if (dto.startDate !== undefined) {
      data.startDate = dto.startDate ? parseDate(dto.startDate) : null;
      if (!dto.startDate) data.startTime = null;
    }
    if (dto.startTime !== undefined && (dto.startDate !== null || dto.startDate === undefined)) {
      if (dto.startTime && !finalStartDate)
        throw fieldError('startTime', 'Add a start date to set a time.');
      data.startTime = dto.startTime ? parseTime(dto.startTime) : null;
    }
    if (dto.dueDate !== undefined) {
      data.dueDate = dto.dueDate ? parseDate(dto.dueDate) : null;
      if (!dto.dueDate) data.dueTime = null; // a time without a date is meaningless
    }
    if (dto.dueTime !== undefined && (dto.dueDate !== null || dto.dueDate === undefined)) {
      if (dto.dueTime && !finalDueDate)
        throw fieldError('dueTime', 'Add a due date to set a time.');
      data.dueTime = dto.dueTime ? parseTime(dto.dueTime) : null;
    }
    if (finalStartDate && !finalDueDate) {
      throw fieldError('dueDate', 'Add a due date when a start date is set.');
    }
    if (finalStartDate && finalDueDate && finalStartDate > finalDueDate) {
      throw fieldError('dueDate', 'Due date cannot be earlier than start date.');
    }
    if (
      finalStartDate &&
      finalDueDate &&
      finalStartDate === finalDueDate &&
      finalStartTime &&
      finalDueTime &&
      finalStartTime > finalDueTime
    ) {
      throw fieldError('dueTime', 'Due time cannot be earlier than start time.');
    }

    data.updatedAt = nextUpdatedAt(task.updatedAt);

    await this.prisma.$transaction(async (tx) => {
      await tx.task.update({ where: { id }, data });
      if (dto.tags !== undefined) await this.setTags(tx, task.groupId, id, dto.tags);
    });
    return this.load(id);
  }

  complete(user: SessionUser, id: string, expectedUpdatedAt?: string) {
    return this.update(user, id, { status: 'DONE', expectedUpdatedAt });
  }

  /** Reopen a completed task (Completed → "Restore"). */
  restore(user: SessionUser, id: string, expectedUpdatedAt?: string) {
    return this.update(user, id, { status: 'TODO', expectedUpdatedAt });
  }

  async remove(user: SessionUser, id: string, expectedUpdatedAt?: string): Promise<void> {
    const { task, m } = await this.forWrite(user, id, expectedUpdatedAt, {
      deletedMessage: 'This task has already been deleted.',
      staleMessage:
        'This task was edited since you last loaded it. Refresh to review the latest version before deleting.',
    });
    if (!canDeleteTask(m)) throw ApiException.forbidden('Only group admins can delete tasks.');
    await this.prisma.task.update({
      where: { id },
      data: { deletedAt: new Date(), updatedAt: nextUpdatedAt(task.updatedAt) },
    });
  }

  /** "Undo" for delete. Possible for 7 days (a scheduled purge removes older rows later). */
  async undelete(user: SessionUser, id: string): Promise<TaskDto> {
    const task = await this.prisma.task.findFirst({
      where: { id },
      select: { id: true, groupId: true, deletedAt: true, updatedAt: true },
    });
    if (!task) throw ApiException.notFound();
    const m = await this.access.require(user.id, task.groupId);
    if (!canDeleteTask(m))
      throw ApiException.forbidden('Only group admins can restore deleted tasks.');
    if (task.deletedAt) {
      if (Date.now() - task.deletedAt.getTime() > UNDELETE_WINDOW_MS)
        throw ApiException.notFound('This task can no longer be restored.');
      await this.prisma.task.update({
        where: { id },
        data: { deletedAt: null, updatedAt: nextUpdatedAt(task.updatedAt) },
      });
    }
    return this.load(id);
  }

  // ───────────────────────────── subtasks ─────────────────────────────

  async addSubtask(user: SessionUser, taskId: string, dto: SubtaskCreateDto): Promise<TaskDto> {
    const { task, m } = await this.forWrite(user, taskId, dto.expectedUpdatedAt, {
      deletedMessage: 'This task has been deleted and its subtasks can no longer be modified.',
      staleMessage: 'This task was edited elsewhere. Refresh before adding a small step.',
    });
    if (!canUpdateTask(m, task, ['subtasks']))
      throw ApiException.forbidden('Only group admins can change small steps.');
    const agg = await this.prisma.subtask.aggregate({
      where: { taskId },
      _count: true,
      _max: { position: true },
    });
    if (agg._count >= TASK_LIMITS.subtasksPerTask)
      throw fieldError(
        'title',
        `A task can have up to ${TASK_LIMITS.subtasksPerTask} small steps.`,
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.subtask.create({
        data: { taskId, title: dto.title, position: (agg._max.position ?? -1) + 1 },
      });
      await tx.task.update({
        where: { id: taskId },
        data: { updatedAt: nextUpdatedAt(task.updatedAt) },
      });
    });
    return this.load(taskId);
  }

  async updateSubtask(
    user: SessionUser,
    taskId: string,
    subtaskId: string,
    dto: SubtaskUpdateDto,
  ): Promise<TaskDto> {
    const { task, m } = await this.forWrite(user, taskId, dto.expectedUpdatedAt, {
      deletedMessage: 'This task has been deleted and its subtasks can no longer be modified.',
      staleMessage: 'This task was edited elsewhere. Refresh before updating a small step.',
    });
    const sub = await this.prisma.subtask.findFirst({ where: { id: subtaskId, taskId } });
    if (!sub) throw ApiException.notFound();

    const onlyDone =
      dto.done !== undefined && dto.title === undefined && dto.position === undefined;
    const allowed = onlyDone ? canToggleSubtask(m, task) : canUpdateTask(m, task, ['subtasks']);
    if (!allowed)
      throw ApiException.forbidden(
        onlyDone
          ? 'You can tick steps on tasks assigned to you.'
          : 'Only group admins can change small steps.',
      );

    const data: Prisma.SubtaskUncheckedUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.done !== undefined && dto.done !== sub.done) {
      data.done = dto.done;
      data.completedAt = dto.done ? new Date() : null;
    }
    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length) await tx.subtask.update({ where: { id: subtaskId }, data });
      if (dto.position !== undefined) {
        // Move to `position` and renumber 0..n-1 so ordering is always total (no ties).
        const all = await tx.subtask.findMany({
          where: { taskId },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
          select: { id: true },
        });
        const ids = all.map((s) => s.id).filter((x) => x !== subtaskId);
        ids.splice(Math.min(dto.position, ids.length), 0, subtaskId);
        for (const [i, id] of ids.entries())
          await tx.subtask.update({ where: { id }, data: { position: i } });
      }
      await tx.task.update({
        where: { id: taskId },
        data: { updatedAt: nextUpdatedAt(task.updatedAt) },
      });
    });
    return this.load(taskId);
  }

  async removeSubtask(
    user: SessionUser,
    taskId: string,
    subtaskId: string,
    expectedUpdatedAt?: string,
  ): Promise<TaskDto> {
    const { task, m } = await this.forWrite(user, taskId, expectedUpdatedAt, {
      deletedMessage: 'This task has been deleted and its subtasks can no longer be modified.',
      staleMessage: 'This task was edited elsewhere. Refresh before deleting a small step.',
    });
    if (!canUpdateTask(m, task, ['subtasks']))
      throw ApiException.forbidden('Only group admins can change small steps.');
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.subtask.deleteMany({ where: { id: subtaskId, taskId } });
      if (res.count === 0) throw ApiException.notFound();
      await tx.task.update({
        where: { id: taskId },
        data: { updatedAt: nextUpdatedAt(task.updatedAt) },
      });
    });
    return this.load(taskId);
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private async validateAndResolveTitle(
    groupId: string,
    rawTitle: string,
    opts?: { excludeId?: string; currentTitle?: string | null },
  ): Promise<string> {
    const check = checkTaskTitle(rawTitle);
    if (!check.valid) {
      if (check.error === 'symbols_only') {
        throw fieldError('title', 'Task title must contain letters or numbers, not only symbols.');
      }
      throw fieldError('title', `Enter a task title (1–${TASK_LIMITS.titleMax} characters).`);
    }
    if (opts?.currentTitle && check.trimmed === opts.currentTitle) {
      return check.trimmed;
    }
    const existing = await this.prisma.task.findMany({
      where: {
        groupId,
        deletedAt: null,
      },
      select: { id: true, title: true },
    });
    const otherTitles = (existing ?? [])
      .filter((t) => !opts?.excludeId || t.id !== opts.excludeId)
      .map((t) => t.title);
    return resolveUniqueTaskTitle(check.trimmed, otherTitles);
  }

  private async todayFor(userId: string): Promise<string> {
    const s = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { timeZone: true },
    });
    return todayIn(s?.timeZone ?? 'UTC');
  }

  private async forWrite(
    user: SessionUser,
    taskId: string,
    expectedUpdatedAt?: string,
    messages?: { deletedMessage?: string; staleMessage?: string },
  ) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId },
      select: {
        id: true,
        groupId: true,
        assigneeId: true,
        title: true,
        status: true,
        completedAt: true,
        startDate: true,
        startTime: true,
        dueDate: true,
        dueTime: true,
        deletedAt: true,
        updatedAt: true,
      },
    });
    if (!task) throw ApiException.notFound('We couldn’t find that task.');
    const m = await this.access.require(user.id, task.groupId);
    if (task.deletedAt) {
      throw ApiException.taskDeleted(messages?.deletedMessage);
    }
    if (
      expectedUpdatedAt !== undefined &&
      task.updatedAt &&
      task.updatedAt.toISOString() !== expectedUpdatedAt
    ) {
      throw ApiException.staleTask(messages?.staleMessage);
    }
    return { task, m };
  }

  private async load(id: string): Promise<TaskDto> {
    const row = await this.prisma.task.findFirstOrThrow({ where: { id }, include: taskInclude });
    return toTaskDto(row);
  }

  /** Friendly validation for references the database would also reject (composite FKs are the safety net). */
  private async checkReferences(
    m: Parameters<typeof canAssignTask>[0],
    groupId: string,
    dto: { projectId?: string | null; assigneeId?: string | null },
  ) {
    if (dto.projectId) {
      const p = await this.prisma.project.findFirst({
        where: { id: dto.projectId, groupId },
        select: { id: true },
      });
      if (!p) throw fieldError('projectId', 'That project isn’t available in this workspace.');
    }
    if (dto.assigneeId) {
      if (!canAssignTask(m)) throw ApiException.forbidden('Only group admins can assign tasks.');
      const mem = await this.prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId: dto.assigneeId } },
        select: { userId: true },
      });
      if (!mem) throw fieldError('assigneeId', 'Assign tasks to members of this group.');
    }
  }

  /** Replace a task's tags with `names` (creating missing tags in the workspace). */
  private async setTags(
    tx: Prisma.TransactionClient,
    groupId: string,
    taskId: string,
    names: string[],
  ) {
    const unique = new Map<string, string>();
    for (const raw of names) {
      const { name, slug } = normaliseTag(raw);
      if (slug && name.length <= TASK_LIMITS.tagMax && !unique.has(slug)) unique.set(slug, name);
    }
    const ids: string[] = [];
    for (const [slug, name] of unique) {
      const tag = await tx.tag.upsert({
        where: { groupId_slug: { groupId, slug } },
        create: { groupId, name, slug },
        update: {},
        select: { id: true },
      });
      ids.push(tag.id);
    }
    await tx.taskTag.deleteMany({ where: { taskId, tagId: { notIn: ids } } });
    if (ids.length)
      await tx.taskTag.createMany({
        data: ids.map((tagId) => ({ taskId, tagId, groupId })),
        skipDuplicates: true,
      });
  }
}
