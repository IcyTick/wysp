import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateProjectInput, UpdateProjectInput } from '@wysp/shared';
import { projectsApi, type ProjectListParams } from '../api/projects.api';

export const projectKeys = {
  list: (p: ProjectListParams) => ['projects', 'list', p] as const,
  counts: (g?: string) => ['projects', 'counts', g ?? 'personal'] as const,
  detail: (id: string) => ['projects', 'detail', id] as const,
};

export const useProjectList = (p: ProjectListParams) =>
  useQuery({
    queryKey: projectKeys.list(p),
    queryFn: () => projectsApi.list(p),
    placeholderData: keepPreviousData,
  });
export const useProjectCounts = (groupId?: string) =>
  useQuery({ queryKey: projectKeys.counts(groupId), queryFn: () => projectsApi.counts(groupId) });
export const useProject = (id: string | null) =>
  useQuery({
    queryKey: projectKeys.detail(id ?? ''),
    queryFn: () => projectsApi.get(id!),
    enabled: !!id,
    retry: (n, e) => (e as { status?: number }).status !== 404 && n < 1,
  });

/** Project changes affect task lists (archive hides tasks, delete moves them to the Inbox) and selectors. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['projects'] });
    void qc.invalidateQueries({ queryKey: ['tasks'] });
  };
}
export function useCreateProject() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: CreateProjectInput) => projectsApi.create(i),
    onSuccess: refresh,
  });
}
export function useUpdateProject() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateProjectInput }) => projectsApi.update(v.id, v.input),
    onSuccess: refresh,
  });
}
export function useDeleteProject() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => projectsApi.remove(id), onSuccess: refresh });
}
