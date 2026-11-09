import type {
  CreateProjectInput,
  ProjectCounts,
  ProjectDetailDto,
  ProjectDto,
  ProjectListItemDto,
  ProjectSort,
  ProjectStatusFilter,
  UpdateProjectInput,
} from '@wysp/shared';
import { del, get, patch, post } from '@/shared/api/client';

export interface ProjectListParams {
  groupId?: string;
  status?: ProjectStatusFilter;
  q?: string;
  sort?: ProjectSort;
  preview?: boolean;
}

export const projectsApi = {
  list: (p: ProjectListParams) => get<ProjectListItemDto[]>('/v1/projects', { ...p }),
  counts: (groupId?: string) => get<ProjectCounts>('/v1/projects/counts', { groupId }),
  get: (id: string) => get<ProjectDetailDto>(`/v1/projects/${id}`),
  create: (i: CreateProjectInput) => post<ProjectDto>('/v1/projects', i),
  update: (id: string, i: UpdateProjectInput) => patch<ProjectDto>(`/v1/projects/${id}`, i),
  remove: (id: string) => del<{ movedToInbox: number }>(`/v1/projects/${id}`),
};
