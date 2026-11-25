import type {
  CreateTaskInput,
  Paginated,
  ProjectDto,
  ProjectStatusFilter,
  TagDto,
  TaskDto,
  TaskListQuery,
  UpdateTaskInput,
} from '@wysp/shared';
import { del, get, patch, post, toSearch } from '@/shared/api/client';

const params = (q: TaskListQuery) =>
  ({ ...q }) as Record<string, string | number | boolean | string[] | undefined>;

export const tasksApi = {
  list: (q: TaskListQuery) => get<Paginated<TaskDto>>('/v1/tasks', params(q)),
  get: (id: string, expectedUpdatedAt?: string) =>
    get<TaskDto>(`/v1/tasks/${id}${toSearch({ expectedUpdatedAt })}`),
  create: (input: CreateTaskInput) => post<TaskDto>('/v1/tasks', input),
  update: (id: string, input: UpdateTaskInput) => patch<TaskDto>(`/v1/tasks/${id}`, input),
  complete: (id: string, expectedUpdatedAt?: string) =>
    post<TaskDto>(
      `/v1/tasks/${id}/complete`,
      expectedUpdatedAt ? { expectedUpdatedAt } : {},
    ),
  restore: (id: string, expectedUpdatedAt?: string) =>
    post<TaskDto>(
      `/v1/tasks/${id}/restore`,
      expectedUpdatedAt ? { expectedUpdatedAt } : {},
    ),
  remove: (id: string, expectedUpdatedAt?: string) =>
    del(`/v1/tasks/${id}${toSearch({ expectedUpdatedAt })}`),
  undelete: (id: string) => post<TaskDto>(`/v1/tasks/${id}/undelete`),
  addSubtask: (id: string, title: string, expectedUpdatedAt?: string) =>
    post<TaskDto>(`/v1/tasks/${id}/subtasks`, {
      title,
      ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
    }),
  updateSubtask: (
    id: string,
    subtaskId: string,
    body: { title?: string; done?: boolean; position?: number; expectedUpdatedAt?: string },
  ) => patch<TaskDto>(`/v1/tasks/${id}/subtasks/${subtaskId}`, body),
  removeSubtask: (id: string, subtaskId: string, expectedUpdatedAt?: string) =>
    del<TaskDto>(`/v1/tasks/${id}/subtasks/${subtaskId}${toSearch({ expectedUpdatedAt })}`),
  projects: (status: ProjectStatusFilter, groupId?: string) =>
    get<ProjectDto[]>('/v1/projects', { status, groupId }),
  tags: (groupId?: string) => get<TagDto[]>('/v1/tags', { groupId }),
};
