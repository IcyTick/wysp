import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  CreateTaskInput,
  ProjectStatusFilter,
  TaskDto,
  TaskListQuery,
  UpdateTaskInput,
} from '@wysp/shared';
import { tasksApi } from '../api/tasks.api';

export const taskKeys = {
  all: ['tasks'] as const,
  list: (q: TaskListQuery) => ['tasks', 'list', q] as const,
  infinite: (q: TaskListQuery) => ['tasks', 'infinite', q] as const,
  detail: (id: string) => ['tasks', 'detail', id] as const,
  projects: (s: ProjectStatusFilter) => ['projects', s] as const,
  tags: ['tags'] as const,
};

/** One page (calendar months, counts). */
export function useTasks(q: TaskListQuery, enabled = true) {
  return useQuery({
    queryKey: taskKeys.list(q),
    queryFn: () => tasksApi.list(q),
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** Paged list with "Show more" — the default for every task list so large lists stay fast. */
export function useTaskList(q: Omit<TaskListQuery, 'page'>, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: taskKeys.infinite(q),
    queryFn: ({ pageParam }) => tasksApi.list({ ...q, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled,
    placeholderData: keepPreviousData,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return { ...query, items, total: query.data?.pages[0]?.total ?? 0 };
}

export const useTask = (id: string | null) =>
  useQuery({
    queryKey: taskKeys.detail(id ?? ''),
    queryFn: () => tasksApi.get(id!),
    enabled: !!id,
    retry: (n, e) => (e as { status?: number }).status !== 404 && n < 1,
  });

export const useProjects = (status: ProjectStatusFilter = 'ACTIVE', groupId?: string) =>
  useQuery({
    queryKey: [...taskKeys.projects(status), groupId ?? 'personal'],
    queryFn: () => tasksApi.projects(status, groupId),
    staleTime: 60_000,
  });
export const useTags = (groupId?: string) =>
  useQuery({
    queryKey: [...taskKeys.tags, groupId ?? 'personal'],
    queryFn: () => tasksApi.tags(groupId),
    staleTime: 60_000,
  });

/** After any write: lists, counts (projects/tags) and the changed task all need a refresh. */
function useAfterWrite() {
  const qc = useQueryClient();
  return (task?: TaskDto) => {
    if (task) qc.setQueryData(taskKeys.detail(task.id), task);
    void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
    void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
    void qc.invalidateQueries({ queryKey: ['projects'] });
    void qc.invalidateQueries({ queryKey: taskKeys.tags });
  };
}

export function useCreateTask() {
  const after = useAfterWrite();
  return useMutation({ mutationFn: (i: CreateTaskInput) => tasksApi.create(i), onSuccess: after });
}
export function useUpdateTask() {
  const after = useAfterWrite();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTaskInput }) =>
      tasksApi.update(id, input),
    onSuccess: after,
  });
}
export function useSetDone() {
  const after = useAfterWrite();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      done ? tasksApi.complete(id) : tasksApi.restore(id),
    onSuccess: after,
  });
}
export function useDeleteTask() {
  const qc = useQueryClient();
  const after = useAfterWrite();
  return useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: taskKeys.detail(id) });
      after();
    },
  });
}
export function useUndeleteTask() {
  const after = useAfterWrite();
  return useMutation({ mutationFn: (id: string) => tasksApi.undelete(id), onSuccess: after });
}
export function useSubtaskMutations(taskId: string) {
  const after = useAfterWrite();
  return {
    add: useMutation({
      mutationFn: (title: string) => tasksApi.addSubtask(taskId, title),
      onSuccess: after,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; title?: string; done?: boolean; position?: number }) =>
        tasksApi.updateSubtask(taskId, v.id, {
          title: v.title,
          done: v.done,
          position: v.position,
        }),
      onSuccess: after,
    }),
    remove: useMutation({
      mutationFn: (id: string) => tasksApi.removeSubtask(taskId, id),
      onSuccess: after,
    }),
  };
}
