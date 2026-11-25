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
import { useT } from '@/shared/lib/i18n';
import { useProjects, useTags } from '../hooks/queries';
import type { FilterState } from '../lib/filters';
import { TASK_GROUP_BY, getGroupByLabel, type TaskGroupBy } from '../lib/grouping';
import {
  PRIORITY_COLOR,
  getPriorityLabel,
  getStatusLabel,
} from '../lib/display';

interface Props {
  filters: FilterState;
  set: (patch: Partial<FilterState>) => void;
  reset: () => void;
  isActive: boolean;
  /** number of tasks matching (for the sheet's "Show N tasks") */
  total?: number;
  searchLabel?: string;
  /** which controls this page offers */
  show?: {
    status?: boolean;
    sort?: boolean;
    hideCompleted?: boolean;
    project?: boolean;
    groupBy?: boolean;
  };
  sortKeys?: TaskSort[];
  groupKeys?: TaskGroupBy[];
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
  searchLabel,
  show = {},
  sortKeys = ['due', 'priority', 'title', 'created'],
  groupKeys = [...TASK_GROUP_BY],
  compact = false,
  selectionProps,
}: Props) {
  const { t, language } = useT();
  const effectiveSearchLabel = searchLabel ?? t('searchTasks', 'Search tasks...');
  const {
    status: showStatus = false,
    sort: showSort = true,
    hideCompleted: showHide = true,
    project: showProject = true,
    groupBy: showGroupBy = false,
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
    const timer = setTimeout(() => set({ q: text.trim() }), 250);
    return () => clearTimeout(timer);
  }, [text, filters.q, set]);

  const allProjectsLabel = language === 'fa' ? 'همه پروژه‌ها' : 'All projects';
  const inboxLabel = t('inbox', 'Inbox');

  const projectLabel = useMemo(() => {
    if (!filters.project) return allProjectsLabel;
    if (filters.project === 'inbox') return inboxLabel;
    return projects.find((p) => p.id === filters.project)?.name ?? (language === 'fa' ? 'پروژه' : 'Project');
  }, [filters.project, projects, allProjectsLabel, inboxLabel, language]);

  const projectOptions = [
    { value: '', label: allProjectsLabel },
    { value: 'inbox', label: language === 'fa' ? 'صندوق ورودی (بدون پروژه)' : 'Inbox (no project)' },
    ...projects.map((p) => ({
      value: p.id,
      label: p.status === 'ARCHIVED' ? `${p.name} (${language === 'fa' ? 'بایگانی‌شده' : 'archived'})` : p.name,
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
        className="text-ink-muted pointer-events-none absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={effectiveSearchLabel}
        aria-label={effectiveSearchLabel}
        data-testid="task-search"
        className="border-line bg-field text-body text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus rounded-control h-(--w-control-h) w-full border pl-10 pr-3 rtl:pl-3 rtl:pr-10 outline-none focus:ring-1"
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

  const getSortLabel = (k: TaskSort) => {
    switch (k) {
      case 'due':
        return t('sortDue', 'Due date');
      case 'start':
        return t('start', 'Start date');
      case 'priority':
        return t('sortPriority', 'Priority');
      case 'title':
        return t('sortTitle', 'Title');
      case 'created':
        return t('sortCreated', 'Newest');
      case 'completed':
        return t('statusDone', 'Completed');
    }
  };

  const getPstatusLabel = (v: ProjectStatusFilter) => {
    switch (v) {
      case 'ACTIVE':
        return t('activeProjects', 'Active projects');
      case 'ARCHIVED':
        return t('archivedProjects', 'Archived projects');
      case 'ALL':
        return language === 'fa' ? 'همه پروژه‌ها' : 'All projects';
    }
  };

  return (
    <div data-testid="filter-bar">
      {/* mobile */}
      <div className="flex gap-2 md:hidden">
        {search}
        <Button
          variant="secondary"
          leadingIcon="filter"
          onClick={() => setSheet(true)}
          aria-label={`${language === 'fa' ? 'فیلترها' : 'Filters'}${activeCount ? `, ${activeCount} active` : ''}`}
          data-testid="open-filters"
        >
          {language === 'fa' ? 'فیلترها' : 'Filters'}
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
            title={selectionProps.selectionMode ? t('cancelSelect', 'Cancel selection') : t('select', 'Select tasks')}
          >
            {selectionProps.selectedCount && selectionProps.selectedCount > 0
              ? `${selectionProps.selectedCount}`
              : t('select', 'Select')}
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
              ? `${selectionProps.selectedCount} ${t('selectedCount', 'selected')}`
              : selectionProps.selectionMode
                ? t('cancelSelect', 'Cancel select')
                : t('select', 'Select')}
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
              {language === 'fa' ? 'فیلتر:' : 'Filter:'} {activeCount ? activeCount : language === 'fa' ? 'همه' : 'All'}
            </Button>
            {showSort ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `${t('sortBy', 'Sort')}: ${getSortLabel(filters.sort)} ${filters.order === 'asc' ? '↑' : '↓'}`,
                  false,
                )}
                items={[
                  ...sortKeys.map((k) => ({
                    key: `s-${k}`,
                    label: getSortLabel(k),
                    selected: filters.sort === k,
                    onSelect: () => set({ sort: k }),
                  })),
                  {
                    key: 'asc',
                    label: t('orderAsc', 'Ascending'),
                    icon: 'up' as const,
                    selected: filters.order === 'asc',
                    onSelect: () => set({ order: 'asc' }),
                  },
                  {
                    key: 'desc',
                    label: t('orderDesc', 'Descending'),
                    icon: 'down' as const,
                    selected: filters.order === 'desc',
                    onSelect: () => set({ order: 'desc' }),
                  },
                ]}
              />
            ) : null}
            {showGroupBy ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `${language === 'fa' ? 'گروه‌بندی' : 'Group'}: ${getGroupByLabel(filters.groupBy, language)}`,
                  false,
                )}
                items={groupKeys.map((g) => ({
                  key: `g-${g}`,
                  label: getGroupByLabel(g, language),
                  selected: filters.groupBy === g,
                  onSelect: () => set({ groupBy: g }),
                }))}
              />
            ) : null}
            {isActive ? (
              <Button
                variant="ghost"
                className="h-9 px-2"
                onClick={reset}
                data-testid="clear-filters"
              >
                {t('clearFilters', 'Clear filters')}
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
                `${t('priority', 'Priority')}: ${filters.priority ? getPriorityLabel(filters.priority, language) : (language === 'fa' ? 'همه' : 'All')}`,
                !!filters.priority,
              )}
              items={items(
                [
                  { value: '' as const, label: t('allPriorities', 'All priorities') },
                  ...PRIORITY.map((p) => ({
                    value: p,
                    label: getPriorityLabel(p, language),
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
                  `${t('status', 'Status')}: ${filters.status ? getStatusLabel(filters.status, language) : (language === 'fa' ? 'همه' : 'All')}`,
                  !!filters.status,
                )}
                items={items(
                  [
                    { value: '' as const, label: t('allStatuses', 'All statuses') },
                    ...TASK_STATUS.map((s) => ({ value: s, label: getStatusLabel(s, language) })),
                  ],
                  filters.status,
                  (v) => set({ status: v }),
                )}
              />
            ) : null}
            {tags.length ? (
              <DropdownMenu
                align="start"
                trigger={chip(filters.tag ? `Tag: #${filters.tag}` : (language === 'fa' ? 'برچسب‌ها: همه' : 'Tags: All'), !!filters.tag)}
                items={items(
                  [
                    { value: '', label: language === 'fa' ? 'همه برچسب‌ها' : 'All tags' },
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
                getPstatusLabel(filters.projectStatus),
                filters.projectStatus !== 'ACTIVE',
              )}
              items={items(
                PROJECT_STATUS_FILTER.map((v) => ({ value: v, label: getPstatusLabel(v) })),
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
                {language === 'fa' ? 'مخفی کردن تکمیل‌شده‌ها' : 'Hide completed'}
              </Button>
            ) : null}
            {showSort ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `${t('sortBy', 'Sort')}: ${getSortLabel(filters.sort)} ${filters.order === 'asc' ? '↑' : '↓'}`,
                  false,
                )}
                items={[
                  ...sortKeys.map((k) => ({
                    key: `s-${k}`,
                    label: getSortLabel(k),
                    selected: filters.sort === k,
                    onSelect: () => set({ sort: k }),
                  })),
                  {
                    key: 'asc',
                    label: t('orderAsc', 'Ascending'),
                    icon: 'up' as const,
                    selected: filters.order === 'asc',
                    onSelect: () => set({ order: 'asc' }),
                  },
                  {
                    key: 'desc',
                    label: t('orderDesc', 'Descending'),
                    icon: 'down' as const,
                    selected: filters.order === 'desc',
                    onSelect: () => set({ order: 'desc' }),
                  },
                ]}
              />
            ) : null}
            {showGroupBy ? (
              <DropdownMenu
                align="start"
                trigger={chip(
                  `${language === 'fa' ? 'گروه‌بندی' : 'Group'}: ${getGroupByLabel(filters.groupBy, language)}`,
                  false,
                )}
                items={groupKeys.map((g) => ({
                  key: `g-${g}`,
                  label: getGroupByLabel(g, language),
                  selected: filters.groupBy === g,
                  onSelect: () => set({ groupBy: g }),
                }))}
              />
            ) : null}
            {isActive ? (
              <Button
                variant="ghost"
                className="h-9 px-2"
                onClick={reset}
                data-testid="clear-filters"
              >
                {t('clearFilters', 'Clear filters')}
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
        title={language === 'fa' ? 'فیلتر کردن وظایف' : 'Filter your tasks'}
        actions={
          <>
            <Button onClick={reset}>{language === 'fa' ? 'پاک کردن همه' : 'Reset all'}</Button>
            <Button variant="primary" onClick={() => setSheet(false)} data-testid="show-results">
              {total !== undefined
                ? language === 'fa'
                  ? `نمایش ${total} وظیفه`
                  : `Show ${total} task${total === 1 ? '' : 's'}`
                : language === 'fa'
                  ? 'نمایش وظایف'
                  : 'Show tasks'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {showProject ? (
            <Select
              label={t('project', 'Project')}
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
            label={language === 'fa' ? 'وضعیت پروژه' : 'Project status'}
            value={filters.projectStatus}
            onChange={(e) => set({ projectStatus: e.target.value as ProjectStatusFilter })}
          >
            {PROJECT_STATUS_FILTER.map((v) => (
              <option key={v} value={v}>
                {getPstatusLabel(v)}
              </option>
            ))}
          </Select>
          <Select
            label={t('priority', 'Priority')}
            value={filters.priority}
            onChange={(e) => set({ priority: e.target.value as FilterState['priority'] })}
          >
            <option value="">{t('allPriorities', 'All priorities')}</option>
            {PRIORITY.map((p) => (
              <option key={p} value={p}>
                {getPriorityLabel(p, language)}
              </option>
            ))}
          </Select>
          {showStatus ? (
            <Select
              label={t('status', 'Status')}
              value={filters.status}
              onChange={(e) => set({ status: e.target.value as FilterState['status'] })}
            >
              <option value="">{t('allStatuses', 'All statuses')}</option>
              {TASK_STATUS.map((s) => (
                <option key={s} value={s}>
                  {getStatusLabel(s, language)}
                </option>
              ))}
            </Select>
          ) : null}
          {tags.length ? (
            <Select label={t('tags', 'Tag')} value={filters.tag} onChange={(e) => set({ tag: e.target.value })}>
              <option value="">{language === 'fa' ? 'همه برچسب‌ها' : 'All tags'}</option>
              {tags.map((t) => (
                <option key={t.id} value={t.slug}>
                  #{t.name}
                </option>
              ))}
            </Select>
          ) : null}
          {showGroupBy ? (
            <Select
              label={language === 'fa' ? 'گروه‌بندی بر اساس' : 'Group by'}
              value={filters.groupBy}
              onChange={(e) => set({ groupBy: e.target.value as TaskGroupBy })}
            >
              {groupKeys.map((g) => (
                <option key={g} value={g}>
                  {getGroupByLabel(g, language)}
                </option>
              ))}
            </Select>
          ) : null}
          {showSort ? (
            <div className="grid grid-cols-2 gap-3">
              <Select
                label={t('sortBy', 'Sort by')}
                value={filters.sort}
                onChange={(e) => set({ sort: e.target.value as TaskSort })}
              >
                {sortKeys.map((k) => (
                  <option key={k} value={k}>
                    {getSortLabel(k)}
                  </option>
                ))}
              </Select>
              <Select
                label={language === 'fa' ? 'ترتیب' : 'Order'}
                value={filters.order}
                onChange={(e) => set({ order: e.target.value as FilterState['order'] })}
              >
                <option value="asc">{t('orderAsc', 'Ascending')}</option>
                <option value="desc">{t('orderDesc', 'Descending')}</option>
              </Select>
            </div>
          ) : null}
          {showHide ? (
            <Checkbox
              label={language === 'fa' ? 'مخفی کردن تکمیل‌شده‌ها' : 'Hide completed'}
              checked={filters.hideCompleted}
              onChange={(e) => set({ hideCompleted: e.target.checked })}
            />
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
