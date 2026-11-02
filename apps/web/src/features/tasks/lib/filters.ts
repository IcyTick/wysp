import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type {
  Priority,
  ProjectStatusFilter,
  SortOrder,
  TaskListQuery,
  TaskSort,
  TaskStatus,
} from '@wysp/shared';
import { PRIORITY, PROJECT_STATUS_FILTER, SORT_ORDER, TASK_SORT, TASK_STATUS } from '@wysp/shared';

export interface FilterState {
  q: string;
  /** '' = all · 'inbox' · project id */
  project: string;
  priority: Priority | '';
  status: TaskStatus | '';
  tag: string;
  hideCompleted: boolean;
  projectStatus: ProjectStatusFilter;
  sort: TaskSort;
  order: SortOrder;
}

export interface FilterDefaults {
  sort: TaskSort;
  order: SortOrder;
  hideCompleted?: boolean;
}

const oneOf = <T extends string>(v: string | null, list: readonly T[], fallback: T): T =>
  v !== null && (list as readonly string[]).includes(v) ? (v as T) : fallback;

/**
 * Filter/sort/search state lives in the URL (shareable, survives refresh, back button works).
 * Values equal to the page's defaults are omitted from the URL.
 */
export function useTaskFilters(defaults: FilterDefaults) {
  const [sp, setSp] = useSearchParams();
  const hideDefault = defaults.hideCompleted ?? false;

  const filters: FilterState = useMemo(
    () => ({
      q: sp.get('q') ?? '',
      project: sp.get('project') ?? '',
      priority: oneOf(sp.get('priority'), [...PRIORITY, ''] as const, ''),
      status: oneOf(sp.get('status'), [...TASK_STATUS, ''] as const, ''),
      tag: sp.get('tag') ?? '',
      hideCompleted: sp.has('hide') ? sp.get('hide') === '1' : hideDefault,
      projectStatus: oneOf(sp.get('pstatus'), PROJECT_STATUS_FILTER, 'ACTIVE'),
      sort: oneOf(sp.get('sort'), TASK_SORT, defaults.sort),
      order: oneOf(sp.get('order'), SORT_ORDER, defaults.order),
    }),
    [sp, defaults.sort, defaults.order, hideDefault],
  );

  const set = useCallback(
    (patch: Partial<FilterState>) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          const put = (key: string, value: string, def = '') =>
            value === def ? next.delete(key) : next.set(key, value);
          if ('q' in patch) put('q', patch.q ?? '');
          if ('project' in patch) put('project', patch.project ?? '');
          if ('priority' in patch) put('priority', patch.priority ?? '');
          if ('status' in patch) put('status', patch.status ?? '');
          if ('tag' in patch) put('tag', patch.tag ?? '');
          if ('hideCompleted' in patch)
            put('hide', patch.hideCompleted ? '1' : '0', hideDefault ? '1' : '0');
          if ('projectStatus' in patch) put('pstatus', patch.projectStatus ?? 'ACTIVE', 'ACTIVE');
          if ('sort' in patch) put('sort', patch.sort ?? defaults.sort, defaults.sort);
          if ('order' in patch) put('order', patch.order ?? defaults.order, defaults.order);
          return next;
        },
        { replace: true },
      );
    },
    [setSp, defaults.sort, defaults.order, hideDefault],
  );

  const reset = useCallback(
    () =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const k of [
            'q',
            'project',
            'priority',
            'status',
            'tag',
            'hide',
            'pstatus',
            'sort',
            'order',
          ])
            next.delete(k);
          return next;
        },
        { replace: true },
      ),
    [setSp],
  );

  const isActive =
    !!(filters.q || filters.project || filters.priority || filters.status || filters.tag) ||
    filters.hideCompleted !== hideDefault ||
    filters.projectStatus !== 'ACTIVE' ||
    filters.sort !== defaults.sort ||
    filters.order !== defaults.order;

  /** API query fragment (page-specific `due`/`today` etc. are added by the page). */
  const query = useMemo((): TaskListQuery => {
    return {
      q: filters.q || undefined,
      projectId: filters.project || undefined,
      priority: filters.priority ? [filters.priority] : undefined,
      status: filters.status ? [filters.status] : undefined,
      tag: filters.tag ? [filters.tag] : undefined,
      hideCompleted: filters.hideCompleted || undefined,
      projectStatus: filters.projectStatus,
      sort: filters.sort,
      order: filters.order,
    };
  }, [filters]);

  return { filters, set, reset, isActive, query };
}
