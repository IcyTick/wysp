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
    staleTime: 0,
    refetchOnMount: 'always',
    retry: (n, e) => ![404, 409].includes((e as { status?: number }).status ?? 0) && n < 1,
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
const localUpdateListeners = new Set<(task: TaskDto) => void>();

export function subscribeLocalTaskUpdates(listener: (task: TaskDto) => void): () => void {
  localUpdateListeners.add(listener);
  return () => {
    localUpdateListeners.delete(listener);
  };
}

function useAfterWrite() {
  const qc = useQueryClient();
  return (task?: TaskDto) => {
    if (task) {
      qc.setQueryData(taskKeys.detail(task.id), task);
      for (const listener of localUpdateListeners) listener(task);
    }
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
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTaskInput }) =>
      tasksApi.update(id, input),
    onSuccess: after,
    onError: (e, vars) => {
      const status = (e as { status?: number }).status;
      if (status === 404 || status === 409) {
        if (status === 404) qc.removeQueries({ queryKey: taskKeys.detail(vars.id) });
        else void qc.invalidateQueries({ queryKey: taskKeys.detail(vars.id) });
        void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
        void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
      }
    },
  });
}
export function useSetDone() {
  const after = useAfterWrite();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      done,
      expectedUpdatedAt,
    }: {
      id: string;
      done: boolean;
      expectedUpdatedAt?: string;
    }) => (done ? tasksApi.complete(id, expectedUpdatedAt) : tasksApi.restore(id, expectedUpdatedAt)),
    onSuccess: after,
    onError: (e, vars) => {
      const status = (e as { status?: number }).status;
      if (status === 404 || status === 409) {
        if (status === 404) qc.removeQueries({ queryKey: taskKeys.detail(vars.id) });
        else void qc.invalidateQueries({ queryKey: taskKeys.detail(vars.id) });
        void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
        void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
      }
    },
  });
}
export function useDeleteTask() {
  const qc = useQueryClient();
  const after = useAfterWrite();
  return useMutation({
    mutationFn: (arg: string | { id: string; expectedUpdatedAt?: string }) => {
      const id = typeof arg === 'string' ? arg : arg.id;
      const expectedUpdatedAt = typeof arg === 'string' ? undefined : arg.expectedUpdatedAt;
      return tasksApi.remove(id, expectedUpdatedAt);
    },
    onSuccess: (_data, arg) => {
      const id = typeof arg === 'string' ? arg : arg.id;
      qc.removeQueries({ queryKey: taskKeys.detail(id) });
      after();
    },
    onError: (e, arg) => {
      const id = typeof arg === 'string' ? arg : arg.id;
      const status = (e as { status?: number }).status;
      if (status === 404 || status === 409) {
        if (status === 404) qc.removeQueries({ queryKey: taskKeys.detail(id) });
        else void qc.invalidateQueries({ queryKey: taskKeys.detail(id) });
        void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
        void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
      }
    },
  });
}
export function useUndeleteTask() {
  const after = useAfterWrite();
  return useMutation({ mutationFn: (id: string) => tasksApi.undelete(id), onSuccess: after });
}
export function useSubtaskMutations(taskId: string) {
  const after = useAfterWrite();
  const qc = useQueryClient();
  const onConflictOrGone = (e: unknown) => {
    const status = (e as { status?: number }).status;
    if (status === 404 || status === 409) {
      if (status === 404) qc.removeQueries({ queryKey: taskKeys.detail(taskId) });
      else void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
      void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
    }
  };
  return {
    add: useMutation({
      mutationFn: (arg: string | { title: string; expectedUpdatedAt?: string }) =>
        typeof arg === 'string'
          ? tasksApi.addSubtask(taskId, arg)
          : tasksApi.addSubtask(taskId, arg.title, arg.expectedUpdatedAt),
      onSuccess: after,
      onError: onConflictOrGone,
    }),
    update: useMutation({
      mutationFn: (v: {
        id: string;
        title?: string;
        done?: boolean;
        position?: number;
        expectedUpdatedAt?: string;
      }) =>
        tasksApi.updateSubtask(taskId, v.id, {
          title: v.title,
          done: v.done,
          position: v.position,
          expectedUpdatedAt: v.expectedUpdatedAt,
        }),
      onSuccess: after,
      onError: onConflictOrGone,
    }),
    remove: useMutation({
      mutationFn: (arg: string | { id: string; expectedUpdatedAt?: string }) =>
        typeof arg === 'string'
          ? tasksApi.removeSubtask(taskId, arg)
          : tasksApi.removeSubtask(taskId, arg.id, arg.expectedUpdatedAt),
      onSuccess: after,
      onError: onConflictOrGone,
    }),
  };
}
