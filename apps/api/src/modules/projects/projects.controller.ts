import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ProjectCounts, ProjectDetailDto, ProjectDto, ProjectListItemDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { CurrentUser } from '../auth/decorators';
import type { SessionUser } from '../auth/auth.types';
import {
  CreateProjectDto,
  ListProjectsQueryDto,
  ProjectCountsQueryDto,
  UpdateProjectDto,
} from './dto/project.dto';
import { ProjectsService } from './projects.service';

const Id = () => new ParseUUIDPipe({ exceptionFactory: () => ApiException.notFound() });

@ApiTags('projects')
@ApiCookieAuth('session')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Projects in a workspace (Active / Archived / All, search, sort, optional task preview)',
  })
  list(
    @CurrentUser() user: SessionUser,
    @Query() q: ListProjectsQueryDto,
  ): Promise<ProjectListItemDto[]> {
    return this.projects.list(user, q);
  }

  @Get('counts')
  @ApiOperation({ summary: 'How many Active / Archived projects (for the filter chips)' })
  counts(
    @CurrentUser() user: SessionUser,
    @Query() q: ProjectCountsQueryDto,
  ): Promise<ProjectCounts> {
    return this.projects.counts(user, q.groupId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a project (workspace admins)' })
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateProjectDto): Promise<ProjectDto> {
    return this.projects.create(user, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Project details with progress metadata' })
  get(@CurrentUser() user: SessionUser, @Param('id', Id()) id: string): Promise<ProjectDetailDto> {
    return this.projects.get(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit or archive/unarchive a project (workspace admins)' })
  update(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Body() dto: UpdateProjectDto,
  ): Promise<ProjectDto> {
    return this.projects.update(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a project; its tasks move to the Inbox (workspace admins)' })
  remove(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
  ): Promise<{ movedToInbox: number }> {
    return this.projects.remove(user, id);
  }
}
