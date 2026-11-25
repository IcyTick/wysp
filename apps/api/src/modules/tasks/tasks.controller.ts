import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Paginated, TagDto, TaskDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { CurrentUser } from '../auth/decorators';
import type { SessionUser } from '../auth/auth.types';
import {
  CreateTaskDto,
  ListTasksQueryDto,
  SubtaskCreateDto,
  SubtaskUpdateDto,
  TaskVersionDto,
  UpdateTaskDto,
  WorkspaceQueryDto,
} from './dto/task.dto';
import { TasksService } from './tasks.service';

/** Malformed ids are "not found", not "bad request": nothing about resource existence leaks. */
const Id = () => new ParseUUIDPipe({ exceptionFactory: () => ApiException.notFound() });

@ApiTags('tasks')
@ApiCookieAuth('session')
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'List tasks (filter, search, sort, paginate)',
    description: 'Defaults to your personal workspace; pass groupId for a group you belong to.',
  })
  list(
    @CurrentUser() user: SessionUser,
    @Query() q: ListTasksQueryDto,
  ): Promise<Paginated<TaskDto>> {
    return this.tasks.list(user, q);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task' })
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateTaskDto): Promise<TaskDto> {
    return this.tasks.create(user, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Task details (with subtasks, tags, project)' })
  get(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Query() q?: TaskVersionDto,
  ): Promise<TaskDto> {
    return this.tasks.get(user, id, q?.expectedUpdatedAt);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit a task (partial; null clears optional fields; tags replace the set)',
  })
  update(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskDto> {
    return this.tasks.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a task (soft delete; undo with POST …/undelete)' })
  remove(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Query() q?: TaskVersionDto,
  ): Promise<void> {
    return this.tasks.remove(user, id, q?.expectedUpdatedAt);
  }

  @Post(':id/undelete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Undo a delete (within 7 days)' })
  undelete(@CurrentUser() user: SessionUser, @Param('id', Id()) id: string): Promise<TaskDto> {
    return this.tasks.undelete(user, id);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a task done' })
  complete(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Body() dto?: TaskVersionDto,
  ): Promise<TaskDto> {
    return this.tasks.complete(user, id, dto?.expectedUpdatedAt);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reopen a completed task (back to To Do)' })
  restore(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Body() dto?: TaskVersionDto,
  ): Promise<TaskDto> {
    return this.tasks.restore(user, id, dto?.expectedUpdatedAt);
  }

  @Post(':id/subtasks')
  @ApiOperation({ summary: 'Add a subtask; returns the updated task' })
  addSubtask(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Body() dto: SubtaskCreateDto,
  ): Promise<TaskDto> {
    return this.tasks.addSubtask(user, id, dto);
  }

  @Patch(':id/subtasks/:subtaskId')
  @ApiOperation({ summary: 'Rename / tick / reorder a subtask; returns the updated task' })
  updateSubtask(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Param('subtaskId', Id()) subtaskId: string,
    @Body() dto: SubtaskUpdateDto,
  ): Promise<TaskDto> {
    return this.tasks.updateSubtask(user, id, subtaskId, dto);
  }

  @Delete(':id/subtasks/:subtaskId')
  @ApiOperation({ summary: 'Delete a subtask; returns the updated task' })
  removeSubtask(
    @CurrentUser() user: SessionUser,
    @Param('id', Id()) id: string,
    @Param('subtaskId', Id()) subtaskId: string,
    @Query() q?: TaskVersionDto,
  ): Promise<TaskDto> {
    return this.tasks.removeSubtask(user, id, subtaskId, q?.expectedUpdatedAt);
  }
}

@ApiTags('tags')
@ApiCookieAuth('session')
@Controller('tags')
export class TagsController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiOperation({ summary: 'Tags used in a workspace (for autocomplete and filters)' })
  list(@CurrentUser() user: SessionUser, @Query() q: WorkspaceQueryDto): Promise<TagDto[]> {
    return this.tasks.listTags(user, q.groupId);
  }
}
