import { useEffect, useMemo, useState } from 'react';
import {
  PRIORITY,
  PROJECT_STATUS_FILTER,
  TASK_STATUS,
  type ProjectStatusFilter,
  type TaskSort,
} from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DropdownMenu,
  Icon,
  type IconName,
  Select,
} from '@/shared/ui';
import { useProjects, useTags } from '../hooks/queries';
import type { FilterState } from '../lib/filters';
import { PRIORITY_COLOR, PRIORITY_LABEL, TASK_STATUS_LABEL } from '../lib/display';

interface Props {
  filters: FilterState;
  set: (patch: Partial<FilterState>) => void;
  reset: () => void;
  isActive: boolean;
  /** number of tasks matching (for the sheet's "Show N tasks") */
  total?: number;
  searchLabel?: string;
  /** which controls this page offers */
  show?: { status?: boolean; sort?: boolean; hideCompleted?: boolean; project?: boolean };
  sortKeys?: TaskSort[];
  /** compact: Search · Filter · Sort (Today, Inbox). Default: a chip per filter (Upcoming). */
  compact?: boolean;
  selectionProps?: {
    selectionMode: boolean;
    onToggleSelectionMode: () => void;
    isAllSelected?: boolean;
    onToggleSelectAll?: () => void;
    selectedCount?: number;
  };
}

const SORT_LABEL: Record<TaskSort, string> = {
  due: 'Due date',
  start: 'Start date',
  priority: 'Priority',
  title: 'Title',
  created: 'Newest',
  completed: 'Completed',
};
const PSTATUS_LABEL: Record<ProjectStatusFilter, string> = {
  ACTIVE: 'Active projects',
  ARCHIVED: 'Archived projects',
  ALL: 'All projects',
};

/**
 * Search + filters + sort. Desktop: a row of chips (each a menu). Mobile: search + one "Filters" button that
 * opens a sheet. Both render from the same state (URL params via useTaskFilters) — no duplicated logic.
 */
export function TaskFilterBar({
  filters,
  set,
  reset,
  isActive,
  total,
  searchLabel = 'Search tasks',
  show = {},
  sortKeys = ['due', 'priority', 'title', 'created'],
  compact = false,
  selectionProps,
}: Props) {
  const {
    status: showStatus = false,
    sort: showSort = true,
    hideCompleted: showHide = true,
    project: showProject = true,
  } = show;
  const projectsData = useProjects('ALL').data;
  const projects = useMemo(() => projectsData ?? [], [projectsData]);
  const tags = useTags().data ?? [];
  const [sheet, setSheet] = useState(false);

  // search box: type freely, update the URL after a short pause
  const [text, setText] = useState(filters.q);
  useEffect(() => setText(filters.q), [filters.q]);
  useEffect(() => {
    if (text === filters.q) return;
    const t = setTimeout(() => set({ q: text.trim() }), 250);
    return () => clearTimeout(t);
  }, [text, filters.q, set]);

  const projectLabel = useMemo(() => {
    if (!filters.project) return 'All projects';
    if (filters.project === 'inbox') return 'Inbox';
    return projects.find((p) => p.id === filters.project)?.name ?? 'Project';
  }, [filters.project, projects]);

  const projectOptions = [
    { value: '', label: 'All projects' },
    { value: 'inbox', label: 'Inbox (no project)' },
    ...projects.map((p) => ({
      value: p.id,
      label: p.status === 'ARCHIVED' ? `${p.name} (archived)` : p.name,
    })),
  ];
  const activeCount =
    [filters.project, filters.priority, filters.status, filters.tag].filter(Boolean).length +
    (filters.projectStatus !== 'ACTIVE' ? 1 : 0) +
    (showHide && filters.hideCompleted ? 1 : 0);

  const search = (
    <div className="relative min-w-0 flex-1 md:max-w-64 md:flex-none">
      <Icon
        name="search"
        className="text-ink-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={searchLabel}
        aria-label={searchLabel}
        data-testid="task-search"
        className="border-line bg-field text-body text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus rounded-control h-(--w-control-h) w-full border pl-10 pr-3 outline-none focus:ring-1"
      />
    </div>
  );

  const chip = (label: string, active: boolean) => (
    <Button
      variant="secondary"
      trailingIcon="down"
      className={cn('h-9 px-3', active && 'border-focus text-nav-active-fg')}
      data-active={active || undefined}
    >
      {label}
    </Button>
  );
  const items = <T extends string>(
    opts: { value: T; label: string; icon?: IconName; iconClassName?: string }[],
    current: T,
    onPick: (v: T) => void,
  ) =>
    opts.map((o) => ({
      key: o.value || 'all',
      label: o.label,
      icon: o.icon,
      iconClassName: o.iconClassName,
      selected: o.value === current,
      onSelect: () => onPick(o.value),
    }));

  return (
    <div data-testid="filter-bar">
      {/* mobile */}
      <div className="flex gap-2 md:hidden">
        {search}
        <Button
          variant="secondary"
          leadingIcon="filter"
          onClick={() => setSheet(true)}
          aria-label={`Filters${activeCount ? `, ${activeCount} active` : ''}`}
          data-testid="open-filters"
        >
          Filters
          {activeCount ? <Badge variant="primary">{activeCount}</Badge> : null}
        </Button>
        {selectionProps ? (
          <Button
            variant={selectionProps.selectionMode ? 'secondary' : 'ghost'}
            className={cn(
              'h-10 px-2.5',
              selectionProps.selectionMode && 'bg-nav-active text-nav-active-fg border-transparent',
            )}
            leadingIcon="check"
            onClick={selectionProps.onToggleSelectionMode}
            title={selectionProps.selectionMode ? 'Cancel selection' : 'Select tasks'}
          >
            {selectionProps.selectedCount && selectionProps.selectedCount > 0
              ? `${selectionProps.selectedCount}`
              : 'Select'}
          </Button>
        ) : null}
      </div>

      {/* desktop */}
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        {search}
        {selectionProps ? (
          <Button
            variant={selectionProps.selectionMode ? 'secondary' : 'ghost'}
            className={cn(
              'h-9 px-3',
              selectionProps.selectionMode && 'bg-nav-active text-nav-active-fg border-transparent',
            )}
            leadingIcon="check"
            onClick={selectionProps.onToggleSelectionMode}
          >
            {selectionProps.selectedCount && selectionProps.selectedCount > 0
              ? `${selectionProps.selectedCount} selected`
              : selectionProps.selectionMode
                ? 'Cancel select'
                : 'Select'}
          </Button>
        ) : null}
        {compact ? (
          <>
            <Button
              variant="secondary"
              leadingIcon="filter"
              className={cn('h-9 px-3', activeCount && 'border-focus text-nav-active-fg')}
              onClick={() => setSheet(true)}
              data-testid="open-filters-desktop"
            >
              Filter: {activeCount ? activeCount : 'All'}
            </Button>
            {showSort ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `Sort: ${SORT_LABEL[filters.sort]} ${filters.order === 'asc' ? '↑' : '↓'}`,
                  false,
                )}
                items={[
                  ...sortKeys.map((k) => ({
                    key: `s-${k}`,
                    label: SORT_LABEL[k],
                    selected: filters.sort === k,
                    onSelect: () => set({ sort: k }),
                  })),
                  {
                    key: 'asc',
                    label: 'Ascending',
                    icon: 'up' as const,
                    selected: filters.order === 'asc',
                    onSelect: () => set({ order: 'asc' }),
                  },
                  {
                    key: 'desc',
                    label: 'Descending',
                    icon: 'down' as const,
                    selected: filters.order === 'desc',
                    onSelect: () => set({ order: 'desc' }),
                  },
                ]}
              />
            ) : null}
            {isActive ? (
              <Button
                variant="ghost"
                className="h-9 px-2"
                onClick={reset}
                data-testid="clear-filters"
              >
                Clear filters
              </Button>
            ) : null}
          </>
        ) : (
          <>
            {showProject ? (
              <DropdownMenu
                align="start"
                trigger={chip(projectLabel, !!filters.project)}
                items={items(projectOptions, filters.project, (v) => set({ project: v }))}
              />
            ) : null}
            <DropdownMenu
              align="start"
              trigger={chip(
                `Priority: ${filters.priority ? PRIORITY_LABEL[filters.priority] : 'All'}`,
                !!filters.priority,
              )}
              items={items(
                [
                  { value: '' as const, label: 'All priorities' },
                  ...PRIORITY.map((p) => ({
                    value: p,
                    label: PRIORITY_LABEL[p],
                    icon: 'flag' as const,
                    iconClassName: PRIORITY_COLOR[p],
                  })),
                ],
                filters.priority,
                (v) => set({ priority: v }),
              )}
            />
            {showStatus ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `Status: ${filters.status ? TASK_STATUS_LABEL[filters.status] : 'All'}`,
                  !!filters.status,
                )}
                items={items(
                  [
                    { value: '' as const, label: 'Any status' },
                    ...TASK_STATUS.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] })),
                  ],
                  filters.status,
                  (v) => set({ status: v }),
                )}
              />
            ) : null}
            {tags.length ? (
              <DropdownMenu
                align="start"
                trigger={chip(filters.tag ? `Tag: #${filters.tag}` : 'Tags: All', !!filters.tag)}
                items={items(
                  [
                    { value: '', label: 'All tags' },
                    ...tags.map((t) => ({ value: t.slug, label: `#${t.name}` })),
                  ],
                  filters.tag,
                  (v) => set({ tag: v }),
                )}
              />
            ) : null}
            <DropdownMenu
              align="start"
              trigger={chip(
                PSTATUS_LABEL[filters.projectStatus].replace(' projects', ''),
                filters.projectStatus !== 'ACTIVE',
              )}
              items={items(
                PROJECT_STATUS_FILTER.map((v) => ({ value: v, label: PSTATUS_LABEL[v] })),
                filters.projectStatus,
                (v) => set({ projectStatus: v }),
              )}
            />
            {showHide ? (
              <Button
                variant="secondary"
                className={cn(
                  'h-9 px-3',
                  filters.hideCompleted && 'bg-nav-active text-nav-active-fg border-transparent',
                )}
                aria-pressed={filters.hideCompleted}
                leadingIcon={filters.hideCompleted ? 'check' : 'completed'}
                onClick={() => set({ hideCompleted: !filters.hideCompleted })}
              >
                Hide completed
              </Button>
            ) : null}
            {showSort ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `Sort: ${SORT_LABEL[filters.sort]} ${filters.order === 'asc' ? '↑' : '↓'}`,
                  false,
                )}
                items={[
                  ...sortKeys.map((k) => ({
                    key: `s-${k}`,
                    label: SORT_LABEL[k],
                    selected: filters.sort === k,
                    onSelect: () => set({ sort: k }),
                  })),
                  {
                    key: 'asc',
                    label: 'Ascending',
                    icon: 'up' as const,
                    selected: filters.order === 'asc',
                    onSelect: () => set({ order: 'asc' }),
                  },
                  {
                    key: 'desc',
                    label: 'Descending',
                    icon: 'down' as const,
                    selected: filters.order === 'desc',
                    onSelect: () => set({ order: 'desc' }),
                  },
                ]}
              />
            ) : null}
            {isActive ? (
              <Button
                variant="ghost"
                className="h-9 px-2"
                onClick={reset}
                data-testid="clear-filters"
              >
                Clear filters
              </Button>
            ) : null}
          </>
        )}
      </div>

      {/* mobile filter sheet ("Filter your tasks") */}
      <Dialog
        open={sheet}
        onClose={() => setSheet(false)}
        variant="sheet"
        showClose
        title="Filter your tasks"
        actions={
          <>
            <Button onClick={reset}>Reset all</Button>
            <Button variant="primary" onClick={() => setSheet(false)} data-testid="show-results">
              {total !== undefined ? `Show ${total} task${total === 1 ? '' : 's'}` : 'Show tasks'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {showProject ? (
            <Select
              label="Project"
              value={filters.project}
              onChange={(e) => set({ project: e.target.value })}
            >
              {projectOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          ) : null}
          <Select
            label="Project status"
            value={filters.projectStatus}
            onChange={(e) => set({ projectStatus: e.target.value as ProjectStatusFilter })}
          >
            {PROJECT_STATUS_FILTER.map((v) => (
              <option key={v} value={v}>
                {PSTATUS_LABEL[v]}
              </option>
            ))}
          </Select>
          <Select
            label="Priority"
            value={filters.priority}
            onChange={(e) => set({ priority: e.target.value as FilterState['priority'] })}
          >
            <option value="">All priorities</option>
            {PRIORITY.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          {showStatus ? (
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => set({ status: e.target.value as FilterState['status'] })}
            >
              <option value="">Any status</option>
              {TASK_STATUS.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          ) : null}
          {tags.length ? (
            <Select label="Tag" value={filters.tag} onChange={(e) => set({ tag: e.target.value })}>
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.slug}>
                  #{t.name}
                </option>
              ))}
            </Select>
          ) : null}
          {showSort ? (
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Sort by"
                value={filters.sort}
                onChange={(e) => set({ sort: e.target.value as TaskSort })}
              >
                {sortKeys.map((k) => (
                  <option key={k} value={k}>
                    {SORT_LABEL[k]}
                  </option>
                ))}
              </Select>
              <Select
                label="Order"
                value={filters.order}
                onChange={(e) => set({ order: e.target.value as FilterState['order'] })}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </Select>
            </div>
          ) : null}
          {showHide ? (
            <Checkbox
              label="Hide completed"
              checked={filters.hideCompleted}
              onChange={(e) => set({ hideCompleted: e.target.checked })}
            />
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
