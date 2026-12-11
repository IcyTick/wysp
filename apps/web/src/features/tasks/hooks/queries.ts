import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  CreateTaskInput,
  Paginated,
  ProjectListItemDto,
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

/** Synchronously update a task across detail, list, infinite, and project preview caches. */
export function syncTaskInCaches(qc: QueryClient, task: TaskDto): void {
  qc.setQueryData(taskKeys.detail(task.id), task);
  qc.setQueryData([...taskKeys.detail(task.id), task.updatedAt], task);

  qc.setQueriesData<Paginated<TaskDto>>({ queryKey: ['tasks', 'list'] }, (old) => {
    if (!old?.items) return old;
    let changed = false;
    const items = old.items.map((item) => {
      if (item.id === task.id) {
        changed = true;
        return task;
      }
      return item;
    });
    return changed ? { ...old, items } : old;
  });

  qc.setQueriesData<InfiniteData<Paginated<TaskDto>>>(
    { queryKey: ['tasks', 'infinite'] },
    (old) => {
      if (!old?.pages) return old;
      let changed = false;
      const pages = old.pages.map((page) => {
        const hasMatch = page.items.some((item) => item.id === task.id);
        if (!hasMatch) return page;
        changed = true;
        return {
          ...page,
          items: page.items.map((item) => (item.id === task.id ? task : item)),
        };
      });
      return changed ? { ...old, pages } : old;
    },
  );

  qc.setQueriesData<ProjectListItemDto[]>({ queryKey: ['projects'] }, (old) => {
    if (!Array.isArray(old)) return old;
    let changed = false;
    const next = old.map((proj) => {
      if (!proj.previewTasks?.some((t) => t.id === task.id)) return proj;
      changed = true;
      return {
        ...proj,
        previewTasks: proj.previewTasks.map((t) => (t.id === task.id ? task : t)),
      };
    });
    return changed ? next : old;
  });
}

/** Synchronously remove a deleted task from all detail, list, infinite, and project preview caches. */
export function removeTaskFromCaches(qc: QueryClient, taskId: string): void {
  qc.removeQueries({ queryKey: taskKeys.detail(taskId) });

  qc.setQueriesData<Paginated<TaskDto>>({ queryKey: ['tasks', 'list'] }, (old) => {
    if (!old?.items) return old;
    const items = old.items.filter((item) => item.id !== taskId);
    if (items.length === old.items.length) return old;
    return { ...old, items, total: Math.max(0, old.total - 1) };
  });

  qc.setQueriesData<InfiniteData<Paginated<TaskDto>>>(
    { queryKey: ['tasks', 'infinite'] },
    (old) => {
      if (!old?.pages) return old;
      let removed = 0;
      const pages = old.pages.map((page) => {
        const items = page.items.filter((item) => item.id !== taskId);
        if (items.length === page.items.length) return page;
        removed += page.items.length - items.length;
        return { ...page, items, total: Math.max(0, page.total - 1) };
      });
      if (!removed) return old;
      return {
        ...old,
        pages: pages.map((p, idx) => (idx === 0 ? { ...p, total: Math.max(0, p.total) } : p)),
      };
    },
  );

  qc.setQueriesData<ProjectListItemDto[]>({ queryKey: ['projects'] }, (old) => {
    if (!Array.isArray(old)) return old;
    let changed = false;
    const next = old.map((proj) => {
      if (!proj.previewTasks?.some((t) => t.id === taskId)) return proj;
      changed = true;
      return {
        ...proj,
        previewTasks: proj.previewTasks.filter((t) => t.id !== taskId),
      };
    });
    return changed ? next : old;
  });
}

export function invalidateTaskLists(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: ['tasks', 'list'] });
  void qc.invalidateQueries({ queryKey: ['tasks', 'infinite'] });
  void qc.invalidateQueries({ queryKey: ['projects'] });
  void qc.invalidateQueries({ queryKey: taskKeys.tags });
}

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

export const useTask = (id: string | null, expectedUpdatedAt?: string) =>
  useQuery({
    queryKey: [...taskKeys.detail(id ?? ''), expectedUpdatedAt ?? 'latest'] as const,
    queryFn: () => tasksApi.get(id!, expectedUpdatedAt),
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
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
      syncTaskInCaches(qc, task);
      for (const listener of localUpdateListeners) listener(task);
    }
    invalidateTaskLists(qc);
  };
}

function handleTaskWriteError(qc: QueryClient, taskId: string, error: unknown): void {
  const status = (error as { status?: number }).status;
  if (status === 404) {
    removeTaskFromCaches(qc, taskId);
    invalidateTaskLists(qc);
  } else if (status === 409) {
    void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
    invalidateTaskLists(qc);
  }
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
    onError: (e, vars) => handleTaskWriteError(qc, vars.id, e),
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
    }) =>
      done ? tasksApi.complete(id, expectedUpdatedAt) : tasksApi.restore(id, expectedUpdatedAt),
    onSuccess: after,
    onError: (e, vars) => handleTaskWriteError(qc, vars.id, e),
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
      removeTaskFromCaches(qc, id);
      after();
    },
    onError: (e, arg) => {
      const id = typeof arg === 'string' ? arg : arg.id;
      handleTaskWriteError(qc, id, e);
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
  const onConflictOrGone = (e: unknown) => handleTaskWriteError(qc, taskId, e);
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
