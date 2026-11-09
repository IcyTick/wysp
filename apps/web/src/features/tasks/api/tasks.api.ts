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
import { del, get, patch, post } from '@/shared/api/client';

const params = (q: TaskListQuery) =>
  ({ ...q }) as Record<string, string | number | boolean | string[] | undefined>;

export const tasksApi = {
  list: (q: TaskListQuery) => get<Paginated<TaskDto>>('/v1/tasks', params(q)),
  get: (id: string) => get<TaskDto>(`/v1/tasks/${id}`),
  create: (input: CreateTaskInput) => post<TaskDto>('/v1/tasks', input),
  update: (id: string, input: UpdateTaskInput) => patch<TaskDto>(`/v1/tasks/${id}`, input),
  complete: (id: string) => post<TaskDto>(`/v1/tasks/${id}/complete`),
  restore: (id: string) => post<TaskDto>(`/v1/tasks/${id}/restore`),
  remove: (id: string) => del(`/v1/tasks/${id}`),
  undelete: (id: string) => post<TaskDto>(`/v1/tasks/${id}/undelete`),
  addSubtask: (id: string, title: string) => post<TaskDto>(`/v1/tasks/${id}/subtasks`, { title }),
  updateSubtask: (
    id: string,
    subtaskId: string,
    body: { title?: string; done?: boolean; position?: number },
  ) => patch<TaskDto>(`/v1/tasks/${id}/subtasks/${subtaskId}`, body),
  removeSubtask: (id: string, subtaskId: string) =>
    del<TaskDto>(`/v1/tasks/${id}/subtasks/${subtaskId}`),
  projects: (status: ProjectStatusFilter, groupId?: string) =>
    get<ProjectDto[]>('/v1/projects', { status, groupId }),
  tags: (groupId?: string) => get<TagDto[]>('/v1/tags', { groupId }),
};
