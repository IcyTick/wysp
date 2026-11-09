import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ProjectCounts, ProjectDetailDto, ProjectDto, ProjectListItemDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { formatDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import type { SessionUser } from '../auth/auth.types';
import { AccessService } from '../authorization/access.service';
import { canManageWorkspace } from '../authorization/policies';
import { taskInclude, toTaskDto } from '../tasks/task.mapper';
import type { CreateProjectDto, ListProjectsQueryDto, UpdateProjectDto } from './dto/project.dto';

const NAME_TAKEN = 'This project name is already in use.';

const projectInclude = {
  createdBy: { select: { id: true, name: true } },
  _count: { select: { tasks: { where: { deletedAt: null } } } },
} satisfies Prisma.ProjectInclude;
type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  // ───────────────────────────── queries ─────────────────────────────

  async list(user: SessionUser, q: ListProjectsQueryDto): Promise<ProjectListItemDto[]> {
    const groupId = q.groupId ?? (await this.access.personalWorkspaceId(user.id));
    await this.access.require(user.id, groupId);
    const status = q.status ?? 'ACTIVE';
    const where: Prisma.ProjectWhereInput = {
      groupId,
      ...(status === 'ALL' ? {} : { status }),
      ...(q.q
        ? {
            OR: [
              { name: { contains: q.q, mode: 'insensitive' } },
              { description: { contains: q.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.ProjectOrderByWithRelationInput[] =
      q.sort === 'name'
        ? [{ name: 'asc' }]
        : q.sort === 'created'
          ? [{ createdAt: 'desc' }]
          : [{ updatedAt: 'desc' }, { name: 'asc' }];
    const rows = await this.prisma.project.findMany({
      where,
      orderBy,
      include: projectInclude,
      take: 200,
    });
    const done = await this.doneCounts(rows.map((r) => r.id));

    return Promise.all(
      rows.map(async (r) => {
        const previewTasks = q.preview
          ? (
              await this.prisma.task.findMany({
                where: { projectId: r.id, deletedAt: null, status: { not: 'DONE' } },
                orderBy: [
                  { dueDate: { sort: 'asc', nulls: 'last' } },
                  { dueTime: { sort: 'asc', nulls: 'last' } },
                  { priority: 'asc' },
                  { createdAt: 'desc' },
                ],
                take: 3,
                include: taskInclude,
              })
            ).map(toTaskDto)
          : [];
        return { ...this.toDto(r, done.get(r.id) ?? 0), previewTasks };
      }),
    );
  }

  async counts(user: SessionUser, groupId?: string): Promise<ProjectCounts> {
    const gid = groupId ?? (await this.access.personalWorkspaceId(user.id));
    await this.access.require(user.id, gid);
    const [active, archived] = await Promise.all([
      this.prisma.project.count({ where: { groupId: gid, status: 'ACTIVE' } }),
      this.prisma.project.count({ where: { groupId: gid, status: 'ARCHIVED' } }),
    ]);
    return { active, archived };
  }

  async get(user: SessionUser, id: string): Promise<ProjectDetailDto> {
    const row = await this.find(id);
    await this.access.require(user.id, row.groupId);
    const [done, inProgress, next] = await Promise.all([
      this.doneCounts([id]),
      this.prisma.task.count({ where: { projectId: id, deletedAt: null, status: 'IN_PROGRESS' } }),
      this.prisma.task.findFirst({
        where: { projectId: id, deletedAt: null, status: { not: 'DONE' }, dueDate: { not: null } },
        orderBy: { dueDate: 'asc' },
        select: { dueDate: true },
      }),
    ]);
    return {
      ...this.toDto(row, done.get(id) ?? 0),
      stats: { inProgress, nextDueDate: next?.dueDate ? formatDate(next.dueDate) : null },
    };
  }

  // ───────────────────────────── commands ─────────────────────────────

  async create(user: SessionUser, dto: CreateProjectDto): Promise<ProjectDto> {
    const groupId = dto.groupId ?? (await this.access.personalWorkspaceId(user.id));
    const m = await this.access.require(user.id, groupId);
    if (!canManageWorkspace(m)) throw ApiException.forbidden('Only group admins can add projects.');
    await this.assertNameFree(groupId, dto.name);
    try {
      const row = await this.prisma.project.create({
        data: {
          groupId,
          name: dto.name,
          description: dto.description || null,
          color: dto.color ?? 'LAVENDER',
          status: dto.status ?? 'ACTIVE',
          createdById: user.id,
        },
        include: projectInclude,
      });
      return this.toDto(row, 0);
    } catch (e) {
      throw this.nameRace(e);
    }
  }

  async update(user: SessionUser, id: string, dto: UpdateProjectDto): Promise<ProjectDto> {
    const row = await this.find(id);
    const m = await this.access.require(user.id, row.groupId);
    if (!canManageWorkspace(m))
      throw ApiException.forbidden('Only group admins can edit projects.');
    if (dto.name !== undefined && dto.name.toLowerCase() !== row.name.toLowerCase())
      await this.assertNameFree(row.groupId, dto.name, id);
    try {
      const updated = await this.prisma.project.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description || null } : {}),
          ...(dto.color !== undefined ? { color: dto.color } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        include: projectInclude,
      });
      return this.toDto(updated, (await this.doneCounts([id])).get(id) ?? 0);
    } catch (e) {
      throw this.nameRace(e);
    }
  }

  /** Deleting a project never deletes work: its tasks (including completed history) move to the Inbox. */
  async remove(user: SessionUser, id: string): Promise<{ movedToInbox: number }> {
    const row = await this.find(id);
    const m = await this.access.require(user.id, row.groupId);
    if (!canManageWorkspace(m))
      throw ApiException.forbidden('Only group admins can delete projects.');
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.task.updateMany({
        where: { projectId: id },
        data: { projectId: null },
      });
      await tx.project.delete({ where: { id } });
      return { movedToInbox: moved.count };
    });
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private async find(id: string): Promise<ProjectRow> {
    const row = await this.prisma.project.findUnique({ where: { id }, include: projectInclude });
    if (!row) throw ApiException.notFound('We couldn’t find that project.');
    return row;
  }

  private async doneCounts(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const g = await this.prisma.task.groupBy({
      by: ['projectId'],
      where: { projectId: { in: ids }, deletedAt: null, status: 'DONE' },
      _count: true,
    });
    return new Map(g.map((x) => [x.projectId!, x._count]));
  }

  private toDto(r: ProjectRow, done: number): ProjectDto {
    return {
      id: r.id,
      groupId: r.groupId,
      name: r.name,
      description: r.description,
      color: r.color,
      status: r.status,
      taskCount: r._count.tasks,
      doneCount: done,
      openTaskCount: r._count.tasks - done,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      createdBy: r.createdBy,
    };
  }

  private async assertNameFree(groupId: string, name: string, exceptId?: string) {
    const clash = await this.prisma.project.findFirst({
      where: {
        groupId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) throw ApiException.conflictField('name', NAME_TAKEN);
  }

  /** Two simultaneous creates can both pass the check; the unique index decides. */
  private nameRace(e: unknown) {
    return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
      ? ApiException.conflictField('name', NAME_TAKEN)
      : e;
  }
}
