import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { formatLong, localToday } from '@/shared/lib/dates';
import { Badge, Button, DropdownMenu, EmptyState, Icon, Kbd, ListSkeleton } from '@/shared/ui';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { useProjectList } from '@/features/projects/hooks/queries';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { useProjects, useTags, useTaskList } from '@/features/tasks/hooks/queries';
import { useOpenTask } from '@/features/tasks/hooks/useOpenTask';
import type {
  DueFilter,
  Priority,
  ProjectDto,
  ProjectListItemDto,
  TaskDto,
  TaskSort,
  TaskStatus,
} from '@wysp/shared';

type EntityTab = 'all' | 'tasks' | 'projects';
type SearchResultItem =
  { type: 'task'; data: TaskDto } | { type: 'project'; data: ProjectListItemDto | ProjectDto };

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const todayLong = useMemo(() => formatLong(localToday()).toUpperCase(), []);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = params.get('q') ?? '';
  const tab = (params.get('type') as EntityTab) ?? 'all';
  const statusFilter = (params.get('status') as TaskStatus | 'all') ?? 'all';
  const priorityFilter = (params.get('priority') as Priority | 'all') ?? 'all';
  const projectFilter = params.get('project') ?? 'all';
  const tagFilter = params.get('tag') ?? 'all';
  const dateFilter = (params.get('date') as DueFilter | 'all') ?? 'all';
  const sortOption = params.get('sort') ?? 'relevance';

  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const { taskId, open, close } = useOpenTask();

  const setParam = (key: string, value: string | undefined) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === undefined || value === 'all' || value === '') {
          next.delete(key);
        } else {
          next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  };

  const handleQueryChange = (val: string) => {
    setParam('q', val);
    setSelectedIndex(-1);
  };

  // Queries
  const { data: allProjects = [] } = useProjects('ALL');
  const { data: allTags = [] } = useTags();

  // Task query sort mapping
  const taskSort: TaskSort =
    sortOption === 'due'
      ? 'due'
      : sortOption === 'created'
        ? 'created'
        : sortOption === 'title'
          ? 'title'
          : 'due';

  const { items: tasks, isPending: tasksPending } = useTaskList({
    q: q.trim() || undefined,
    status: statusFilter !== 'all' ? [statusFilter] : undefined,
    priority: priorityFilter !== 'all' ? [priorityFilter] : undefined,
    projectId: projectFilter !== 'all' ? projectFilter : undefined,
    tag: tagFilter !== 'all' ? [tagFilter] : undefined,
    due: dateFilter !== 'all' ? dateFilter : undefined,
    sort: taskSort,
    pageSize: 50,
  });

  const { data: projects = [], isPending: projectsPending } = useProjectList({
    q: q.trim() || undefined,
    status: 'ALL',
  });

  const pending = tasksPending || projectsPending;

  // Flatten results for keyboard navigation
  const results: SearchResultItem[] = useMemo(() => {
    const list: SearchResultItem[] = [];
    if (tab === 'all' || tab === 'tasks') {
      for (const t of tasks) list.push({ type: 'task', data: t });
    }
    if (tab === 'all' || tab === 'projects') {
      for (const p of projects) list.push({ type: 'project', data: p });
    }
    return list;
  }, [tab, tasks, projects]);

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < results.length) {
        const item = results[selectedIndex];
        if (item) {
          if (item.type === 'task') {
            open(item.data);
          } else {
            nav(`/projects/${item.data.id}`);
          }
        }
      }
    } else if (e.key === 'Escape') {
      if (q) {
        handleQueryChange('');
      } else {
        inputRef.current?.blur();
      }
    }
  };

  useEffect(() => {
    // Focus search input on mount
    inputRef.current?.focus();
  }, []);

  const totalCount = tasks.length + projects.length;
  const subtitle = q.trim()
    ? `${q} · ${totalCount} result${totalCount === 1 ? '' : 's'}`
    : 'Find a task, project, or a thought you captured.';

  const hasFilters =
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    projectFilter !== 'all' ||
    tagFilter !== 'all' ||
    dateFilter !== 'all' ||
    sortOption !== 'relevance';

  const clearFilters = () => {
    setParams(
      (prev) => {
        const next = new URLSearchParams();
        const existingQ = prev.get('q');
        if (existingQ) next.set('q', existingQ);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <PageContainer>
      <div className="flex items-center justify-between">
        <PageHeader eyebrow={todayLong} title="Search" subtitle={subtitle} />
        {/* Mobile cancel button */}
        <Button variant="ghost" className="md:hidden" onClick={() => nav(-1)}>
          Cancel
        </Button>
      </div>

      {/* Main search box */}
      <div className="relative mt-6">
        <Icon
          name="search"
          className="text-ink-muted pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
          size="md"
        />
        <input
          ref={inputRef}
          type="search"
          value={q}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search tasks, projects, tags, descriptions…"
          aria-label="Search"
          data-testid="search-main-input"
          className="border-line bg-surface text-heading text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus h-14 w-full rounded-full border pl-12 pr-12 shadow-sm outline-none transition-all focus:ring-2"
        />
        {q ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => handleQueryChange('')}
            className="text-ink-subtle hover:text-ink absolute right-4 top-1/2 -translate-y-1/2 p-1"
          >
            <Icon name="close" size="sm" />
          </button>
        ) : null}
      </div>

      {/* Result Tabs */}
      <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setParam('type', 'all')}
          className={`text-meta rounded-full px-4 py-1.5 font-medium transition-colors ${
            tab === 'all'
              ? 'bg-nav-active text-nav-active-fg'
              : 'bg-surface text-ink-muted hover:text-ink border-line border'
          }`}
          data-testid="search-tab-all"
        >
          All · {totalCount}
        </button>

        <button
          type="button"
          onClick={() => setParam('type', 'tasks')}
          className={`text-meta rounded-full px-4 py-1.5 font-medium transition-colors ${
            tab === 'tasks'
              ? 'bg-nav-active text-nav-active-fg'
              : 'bg-surface text-ink-muted hover:text-ink border-line border'
          }`}
          data-testid="search-tab-tasks"
        >
          Tasks · {tasks.length}
        </button>

        <button
          type="button"
          onClick={() => setParam('type', 'projects')}
          className={`text-meta rounded-full px-4 py-1.5 font-medium transition-colors ${
            tab === 'projects'
              ? 'bg-nav-active text-nav-active-fg'
              : 'bg-surface text-ink-muted hover:text-ink border-line border'
          }`}
          data-testid="search-tab-projects"
        >
          Projects · {projects.length}
        </button>
      </div>

      {/* Filter Row */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Status */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>
                Status:{' '}
                {statusFilter === 'all'
                  ? 'All'
                  : statusFilter === 'DONE'
                    ? 'Done'
                    : statusFilter === 'IN_PROGRESS'
                      ? 'In Progress'
                      : 'To Do'}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            { key: 'all', label: 'All statuses', onSelect: () => setParam('status', 'all') },
            { key: 'TODO', label: 'To Do', onSelect: () => setParam('status', 'TODO') },
            {
              key: 'IN_PROGRESS',
              label: 'In Progress',
              onSelect: () => setParam('status', 'IN_PROGRESS'),
            },
            { key: 'DONE', label: 'Done', onSelect: () => setParam('status', 'DONE') },
          ]}
        />

        {/* Priority */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>Priority: {priorityFilter === 'all' ? 'All' : priorityFilter}</span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            { key: 'all', label: 'All priorities', onSelect: () => setParam('priority', 'all') },
            { key: 'HIGH', label: 'High', onSelect: () => setParam('priority', 'HIGH') },
            { key: 'MEDIUM', label: 'Medium', onSelect: () => setParam('priority', 'MEDIUM') },
            { key: 'LOW', label: 'Low', onSelect: () => setParam('priority', 'LOW') },
          ]}
        />

        {/* Projects */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>
                Project:{' '}
                {projectFilter === 'all'
                  ? 'All'
                  : (allProjects.find((p) => p.id === projectFilter)?.name ?? 'Selected')}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            { key: 'all', label: 'All projects', onSelect: () => setParam('project', 'all') },
            ...allProjects.map((p) => ({
              key: p.id,
              label: p.name,
              onSelect: () => setParam('project', p.id),
            })),
          ]}
        />

        {/* Tags */}
        {allTags.length > 0 && (
          <DropdownMenu
            trigger={
              <button
                type="button"
                className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
              >
                <span>Tag: {tagFilter === 'all' ? 'All' : `#${tagFilter}`}</span>
                <Icon name="chevron-down" size="sm" />
              </button>
            }
            items={[
              { key: 'all', label: 'All tags', onSelect: () => setParam('tag', 'all') },
              ...allTags.map((t) => ({
                key: t.slug,
                label: `#${t.name}`,
                onSelect: () => setParam('tag', t.slug),
              })),
            ]}
          />
        )}

        {/* Date */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>Date: {dateFilter === 'all' ? 'All' : dateFilter}</span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            { key: 'all', label: 'All dates', onSelect: () => setParam('date', 'all') },
            { key: 'today', label: 'Due today', onSelect: () => setParam('date', 'today') },
            { key: 'overdue', label: 'Overdue', onSelect: () => setParam('date', 'overdue') },
            { key: 'upcoming', label: 'Upcoming', onSelect: () => setParam('date', 'upcoming') },
            { key: 'none', label: 'No due date', onSelect: () => setParam('date', 'none') },
          ]}
        />

        {/* Sort */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>
                Sort:{' '}
                {sortOption === 'relevance'
                  ? 'Relevance'
                  : sortOption === 'due'
                    ? 'Due date'
                    : sortOption === 'created'
                      ? 'Created'
                      : 'Title'}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            { key: 'relevance', label: 'Relevance', onSelect: () => setParam('sort', 'relevance') },
            { key: 'due', label: 'Due date', onSelect: () => setParam('sort', 'due') },
            { key: 'created', label: 'Created date', onSelect: () => setParam('sort', 'created') },
            { key: 'title', label: 'Title', onSelect: () => setParam('sort', 'title') },
          ]}
        />

        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {/* Results Section */}
      <div className="mt-8">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle="Task details"
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          {pending ? (
            <ListSkeleton rows={6} />
          ) : results.length === 0 ? (
            q.trim() ? (
              <EmptyState
                title={`No results found for “${q}”`}
                action={
                  hasFilters ? <Button onClick={clearFilters}>Clear filters</Button> : undefined
                }
              >
                Try checking for typos or removing filter restrictions to broaden your search.
              </EmptyState>
            ) : (
              <EmptyState title="Find what you need.">
                Search tasks by title, note, tag, or project name. Completed tasks are included.
              </EmptyState>
            )
          ) : (
            <div className="flex flex-col gap-8 pb-12">
              {/* TASKS GROUP */}
              {(tab === 'all' || tab === 'tasks') && tasks.length > 0 && (
                <div>
                  <h3 className="text-caption text-ink-subtle mb-3 font-semibold uppercase tracking-wider">
                    Tasks ({tasks.length})
                  </h3>
                  <div className="border-line bg-surface/50 rounded-card divide-line divide-y overflow-hidden border">
                    {tasks.map((task) => {
                      const itemIndex = results.findIndex(
                        (r) => r.type === 'task' && r.data.id === task.id,
                      );
                      const isHighlighted = itemIndex === selectedIndex;
                      const isDone = task.status === 'DONE';
                      const subtaskCount = task.subtasks.length;
                      const doneSubtasks = task.subtasks.filter((s) => s.done).length;

                      return (
                        <div
                          key={task.id}
                          onClick={() => open(task)}
                          className={`hover:bg-surface flex cursor-pointer items-center justify-between gap-4 p-4 transition-colors ${
                            isHighlighted ? 'bg-nav-active/20 ring-link ring-1' : ''
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <div className="mt-0.5 shrink-0">
                              {isDone ? (
                                <Icon name="completed" className="text-link" />
                              ) : (
                                <Icon name="circle" className="text-ink-subtle" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-body truncate font-medium ${
                                  isDone ? 'text-ink-muted line-through' : 'text-ink'
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="text-caption text-ink-subtle mt-1 flex flex-wrap items-center gap-2">
                                {task.dueTime && <span>{task.dueTime}</span>}
                                {task.project && (
                                  <>
                                    <span>·</span>
                                    <span>{task.project.name}</span>
                                  </>
                                )}
                                {subtaskCount > 0 && (
                                  <>
                                    <span>·</span>
                                    <span>
                                      {doneSubtasks}/{subtaskCount} subtasks
                                    </span>
                                  </>
                                )}
                                {task.tags.map((t) => (
                                  <Badge key={t.id} variant="neutral">
                                    #{t.name}
                                  </Badge>
                                ))}
                                {task.priority === 'HIGH' && <Badge variant="amber">High</Badge>}
                              </div>
                            </div>
                          </div>

                          <div className="text-ink-subtle flex shrink-0 items-center gap-2">
                            {isHighlighted && <Kbd>↵</Kbd>}
                            {task.project && <Icon name="folder" size="sm" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PROJECTS GROUP */}
              {(tab === 'all' || tab === 'projects') && projects.length > 0 && (
                <div>
                  <h3 className="text-caption text-ink-subtle mb-3 font-semibold uppercase tracking-wider">
                    Projects ({projects.length})
                  </h3>
                  <div className="border-line bg-surface/50 rounded-card divide-line divide-y overflow-hidden border">
                    {projects.map((project) => {
                      const itemIndex = results.findIndex(
                        (r) => r.type === 'project' && r.data.id === project.id,
                      );
                      const isHighlighted = itemIndex === selectedIndex;

                      return (
                        <div
                          key={project.id}
                          onClick={() => nav(`/projects/${project.id}`)}
                          className={`hover:bg-surface flex cursor-pointer items-center justify-between gap-4 p-4 transition-colors ${
                            isHighlighted ? 'bg-nav-active/20 ring-link ring-1' : ''
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <div className="text-ink-muted mt-0.5 shrink-0">
                              <Icon name="folder" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-body text-ink truncate font-medium">
                                {project.name}
                              </p>
                              <div className="text-caption text-ink-subtle mt-0.5 flex flex-wrap items-center gap-2">
                                {project.description && (
                                  <>
                                    <span className="max-w-sm truncate">{project.description}</span>
                                    <span>·</span>
                                  </>
                                )}
                                <span>{project.openTaskCount} open tasks</span>
                              </div>
                            </div>
                          </div>

                          <div className="text-ink-subtle flex shrink-0 items-center gap-2">
                            {isHighlighted && <Kbd>↵</Kbd>}
                            <Icon name="forward" size="sm" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Bottom keyboard guidance footer */}
              <div className="border-line bg-surface/30 text-caption text-ink-subtle rounded-card flex flex-col items-center justify-between gap-2 border p-4 md:flex-row">
                <div className="flex items-center gap-3">
                  <span>
                    <Kbd>↑</Kbd>
                    <Kbd>↓</Kbd> Navigate
                  </span>
                  <span>·</span>
                  <span>
                    <Kbd>↵</Kbd> Open result
                  </span>
                  <span>·</span>
                  <span>
                    <Kbd>Esc</Kbd> Clear
                  </span>
                </div>
                <div>Includes completed tasks</div>
              </div>
            </div>
          )}
        </SplitLayout>
      </div>
    </PageContainer>
  );
}
