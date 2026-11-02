import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ProjectDto } from '@wysp/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AccessService } from '../authorization/access.service';
import { CurrentUser } from '../auth/decorators';
import type { SessionUser } from '../auth/auth.types';
import { ProjectsQueryDto } from '../tasks/dto/task.dto';

/** Read-only for now (project selector + Active/Archived/All filter). Project CRUD arrives with the Projects feature. */
@ApiTags('projects')
@ApiCookieAuth('session')
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Projects in a workspace, filtered by status (Active / Archived / All; default Active)',
  })
  async list(
    @CurrentUser() user: SessionUser,
    @Query() q: ProjectsQueryDto,
  ): Promise<ProjectDto[]> {
    const groupId = q.groupId ?? (await this.access.personalWorkspaceId(user.id));
    await this.access.require(user.id, groupId);
    const status = q.status ?? 'ACTIVE';
    const rows = await this.prisma.project.findMany({
      where: { groupId, ...(status === 'ALL' ? {} : { status }) },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { tasks: { where: { deletedAt: null, status: { not: 'DONE' } } } } },
      },
    });
    return rows.map((p) => ({
      id: p.id,
      groupId: p.groupId,
      name: p.name,
      description: p.description,
      color: p.color,
      status: p.status,
      openTaskCount: p._count.tasks,
    }));
  }
}
