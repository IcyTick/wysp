import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { formatEyebrowDate } from '@/shared/lib/date';
import { toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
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
  const { t, lang } = useT();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const todayLong = useMemo(() => formatEyebrowDate(new Date(), lang).toUpperCase(), [lang]);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = params.get('q') ?? '';
  const [inputValue, setInputValue] = useState(q);

  useEffect(() => {
    setInputValue(q);
  }, [q]);

  const tab = (params.get('type') as EntityTab) ?? 'all';
  const statusFilter = (params.get('status') as TaskStatus | 'all') ?? 'all';
  const priorityFilter = (params.get('priority') as Priority | 'all') ?? 'all';
  const projectFilter = params.get('project') ?? 'all';
  const tagFilter = params.get('tag') ?? 'all';
  const dateFilter = (params.get('date') as DueFilter | 'all') ?? 'all';
  const sortOption = params.get('sort') ?? 'relevance';

  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const { taskId, open, close } = useOpenTask();

  const setParam = useCallback(
    (key: string, value: string | undefined) => {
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
    },
    [setParams],
  );

  useEffect(() => {
    if (inputValue === q) return;
    const t = setTimeout(() => {
      setParam('q', inputValue);
      setSelectedIndex(-1);
    }, 120);
    return () => clearTimeout(t);
  }, [inputValue, q, setParam]);

  const handleQueryChange = (val: string) => {
    setInputValue(val);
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
    ? lang === 'fa'
      ? `${q} · ${totalCount} نتیجه`
      : `${q} · ${totalCount} result${totalCount === 1 ? '' : 's'}`
    : lang === 'fa'
      ? 'یافتن وظیفه، پروژه، یا ایده‌ای که ثبت کرده‌اید.'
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
        <PageHeader eyebrow={todayLong} title={t('nav.search')} subtitle={subtitle} />
        {/* Mobile cancel button */}
        <Button variant="ghost" className="md:hidden" onClick={() => nav(-1)}>
          {lang === 'fa' ? 'لغو' : 'Cancel'}
        </Button>
      </div>

      {/* Main search box */}
      <div className="relative mt-6">
        <Icon
          name="search"
          className="text-ink-muted pointer-events-none absolute left-4 rtl:left-auto rtl:right-4 top-1/2 -translate-y-1/2"
          size="md"
        />
        <input
          ref={inputRef}
          type="search"
          value={inputValue}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            lang === 'fa'
              ? 'جستجوی وظایف، پروژه‌ها، برچسب‌ها، یادداشت‌ها…'
              : 'Search tasks, projects, tags, descriptions…'
          }
          aria-label={t('nav.search')}
          data-testid="search-main-input"
          className="border-line bg-surface text-heading text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus h-14 w-full rounded-full border pl-12 pr-12 shadow-sm outline-none transition-all focus:ring-2"
        />
        {inputValue ? (
          <button
            type="button"
            aria-label={lang === 'fa' ? 'پاک کردن جستجو' : 'Clear search'}
            onClick={() => handleQueryChange('')}
            className="text-ink-subtle hover:text-ink absolute right-4 rtl:right-auto rtl:left-4 top-1/2 -translate-y-1/2 p-1"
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
          {lang === 'fa' ? `همه · ${totalCount}` : `All · ${totalCount}`}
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
          {lang === 'fa' ? `وظایف · ${tasks.length}` : `Tasks · ${tasks.length}`}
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
          {lang === 'fa' ? `پروژه‌ها · ${projects.length}` : `Projects · ${projects.length}`}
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
                {lang === 'fa'
                  ? `وضعیت: ${
                      statusFilter === 'all'
                        ? 'همه'
                        : statusFilter === 'DONE'
                          ? 'انجام‌شده'
                          : statusFilter === 'IN_PROGRESS'
                            ? 'در حال انجام'
                            : 'برای انجام'
                    }`
                  : `Status: ${
                      statusFilter === 'all'
                        ? 'All'
                        : statusFilter === 'DONE'
                          ? 'Done'
                          : statusFilter === 'IN_PROGRESS'
                            ? 'In Progress'
                            : 'To Do'
                    }`}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            {
              key: 'all',
              label: lang === 'fa' ? 'همه وضعیت‌ها' : 'All statuses',
              onSelect: () => setParam('status', 'all'),
            },
            {
              key: 'TODO',
              label: lang === 'fa' ? 'برای انجام' : 'To Do',
              onSelect: () => setParam('status', 'TODO'),
            },
            {
              key: 'IN_PROGRESS',
              label: lang === 'fa' ? 'در حال انجام' : 'In Progress',
              onSelect: () => setParam('status', 'IN_PROGRESS'),
            },
            {
              key: 'DONE',
              label: lang === 'fa' ? 'انجام‌شده' : 'Done',
              onSelect: () => setParam('status', 'DONE'),
            },
          ]}
        />

        {/* Priority */}
        <DropdownMenu
          trigger={
            <button
              type="button"
              className="border-line bg-surface hover:bg-surface-raised rounded-control text-meta text-ink-muted flex items-center gap-1.5 border px-3 py-1.5"
            >
              <span>
                {lang === 'fa'
                  ? `اولویت: ${
                      priorityFilter === 'all'
                        ? 'همه'
                        : priorityFilter === 'HIGH'
                          ? 'فوری'
                          : priorityFilter === 'MEDIUM'
                            ? 'متوسط'
                            : 'عادی'
                    }`
                  : `Priority: ${priorityFilter === 'all' ? 'All' : priorityFilter}`}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            {
              key: 'all',
              label: lang === 'fa' ? 'همه اولویت‌ها' : 'All priorities',
              onSelect: () => setParam('priority', 'all'),
            },
            {
              key: 'HIGH',
              label: lang === 'fa' ? 'فوری' : 'High',
              onSelect: () => setParam('priority', 'HIGH'),
            },
            {
              key: 'MEDIUM',
              label: lang === 'fa' ? 'متوسط' : 'Medium',
              onSelect: () => setParam('priority', 'MEDIUM'),
            },
            {
              key: 'LOW',
              label: lang === 'fa' ? 'عادی' : 'Low',
              onSelect: () => setParam('priority', 'LOW'),
            },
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
                {lang === 'fa'
                  ? `پروژه: ${
                      projectFilter === 'all'
                        ? 'همه'
                        : (allProjects.find((p) => p.id === projectFilter)?.name ?? 'انتخاب‌شده')
                    }`
                  : `Project: ${
                      projectFilter === 'all'
                        ? 'All'
                        : (allProjects.find((p) => p.id === projectFilter)?.name ?? 'Selected')
                    }`}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            {
              key: 'all',
              label: lang === 'fa' ? 'همه پروژه‌ها' : 'All projects',
              onSelect: () => setParam('project', 'all'),
            },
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
                <span>
                  {lang === 'fa'
                    ? `برچسب: ${tagFilter === 'all' ? 'همه' : `#${tagFilter}`}`
                    : `Tag: ${tagFilter === 'all' ? 'All' : `#${tagFilter}`}`}
                </span>
                <Icon name="chevron-down" size="sm" />
              </button>
            }
            items={[
              {
                key: 'all',
                label: lang === 'fa' ? 'همه برچسب‌ها' : 'All tags',
                onSelect: () => setParam('tag', 'all'),
              },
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
              <span>
                {lang === 'fa'
                  ? `تاریخ: ${
                      dateFilter === 'all'
                        ? 'همه'
                        : dateFilter === 'today'
                          ? 'سررسید امروز'
                          : dateFilter === 'overdue'
                            ? 'گذشته'
                            : dateFilter === 'upcoming'
                              ? 'آینده'
                              : 'بدون تاریخ'
                    }`
                  : `Date: ${dateFilter === 'all' ? 'All' : dateFilter}`}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            {
              key: 'all',
              label: lang === 'fa' ? 'همه تاریخ‌ها' : 'All dates',
              onSelect: () => setParam('date', 'all'),
            },
            {
              key: 'today',
              label: lang === 'fa' ? 'سررسید امروز' : 'Due today',
              onSelect: () => setParam('date', 'today'),
            },
            {
              key: 'overdue',
              label: lang === 'fa' ? 'گذشته از موعد' : 'Overdue',
              onSelect: () => setParam('date', 'overdue'),
            },
            {
              key: 'upcoming',
              label: lang === 'fa' ? 'آینده' : 'Upcoming',
              onSelect: () => setParam('date', 'upcoming'),
            },
            {
              key: 'none',
              label: lang === 'fa' ? 'بدون سررسید' : 'No due date',
              onSelect: () => setParam('date', 'none'),
            },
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
                {lang === 'fa'
                  ? `مرتب‌سازی: ${
                      sortOption === 'relevance'
                        ? 'مرتبط‌ترین'
                        : sortOption === 'due'
                          ? 'تاریخ سررسید'
                          : sortOption === 'created'
                            ? 'تاریخ ایجاد'
                            : 'عنوان'
                    }`
                  : `Sort: ${
                      sortOption === 'relevance'
                        ? 'Relevance'
                        : sortOption === 'due'
                          ? 'Due date'
                          : sortOption === 'created'
                            ? 'Created'
                            : 'Title'
                    }`}
              </span>
              <Icon name="chevron-down" size="sm" />
            </button>
          }
          items={[
            {
              key: 'relevance',
              label: lang === 'fa' ? 'مرتبط‌ترین' : 'Relevance',
              onSelect: () => setParam('sort', 'relevance'),
            },
            {
              key: 'due',
              label: lang === 'fa' ? 'تاریخ سررسید' : 'Due date',
              onSelect: () => setParam('sort', 'due'),
            },
            {
              key: 'created',
              label: lang === 'fa' ? 'تاریخ ایجاد' : 'Created date',
              onSelect: () => setParam('sort', 'created'),
            },
            {
              key: 'title',
              label: lang === 'fa' ? 'عنوان' : 'Title',
              onSelect: () => setParam('sort', 'title'),
            },
          ]}
        />

        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            {lang === 'fa' ? 'پاک کردن فیلترها' : 'Clear filters'}
          </Button>
        )}
      </div>

      {/* Results Section */}
      <div className="mt-8">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle={t('tasks.details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          {pending ? (
            <ListSkeleton rows={6} />
          ) : results.length === 0 ? (
            q.trim() ? (
              <EmptyState
                title={lang === 'fa' ? `نتیجه‌ای برای «${q}» یافت نشد` : `No results found for “${q}”`}
                action={
                  hasFilters ? (
                    <Button onClick={clearFilters}>
                      {lang === 'fa' ? 'پاک کردن فیلترها' : 'Clear filters'}
                    </Button>
                  ) : undefined
                }
              >
                {lang === 'fa'
                  ? 'املا را بررسی کنید یا فیلترها را بردارید تا جستجوی شما گسترده‌تر شود.'
                  : 'Try checking for typos or removing filter restrictions to broaden your search.'}
              </EmptyState>
            ) : (
              <EmptyState
                title={lang === 'fa' ? 'آنچه نیاز دارید بیابید.' : 'Find what you need.'}
              >
                {lang === 'fa'
                  ? 'جستجوی وظایف با عنوان، یادداشت، برچسب یا نام پروژه. وظایف تکمیل‌شده نیز شامل می‌شوند.'
                  : 'Search tasks by title, note, tag, or project name. Completed tasks are included.'}
              </EmptyState>
            )
          ) : (
            <div className="flex flex-col gap-8 pb-12">
              {/* TASKS GROUP */}
              {(tab === 'all' || tab === 'tasks') && tasks.length > 0 && (
                <div>
                  <h3 className="text-caption text-ink-subtle mb-3 font-semibold uppercase tracking-wider">
                    {lang === 'fa' ? `وظایف (${tasks.length})` : `Tasks (${tasks.length})`}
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
                                {task.dueTime && <span>{lang === 'fa' ? toPersianDigits(task.dueTime) : task.dueTime}</span>}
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
                                      {lang === 'fa' ? `${toPersianDigits(doneSubtasks)}/${toPersianDigits(subtaskCount)}` : `${doneSubtasks}/${subtaskCount}`}{' '}
                                      {lang === 'fa' ? 'زیروظیفه' : 'subtasks'}
                                    </span>
                                  </>
                                )}
                                {task.tags.map((t) => (
                                  <Badge key={t.id} variant="neutral">
                                    #{t.name}
                                  </Badge>
                                ))}
                                {task.priority === 'HIGH' && (
                                  <Badge variant="amber">
                                    {lang === 'fa' ? 'فوری' : 'High'}
                                  </Badge>
                                )}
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
                    {lang === 'fa'
                      ? `پروژه‌ها (${projects.length})`
                      : `Projects (${projects.length})`}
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
                                <span>
                                  {lang === 'fa' ? toPersianDigits(project.openTaskCount) : project.openTaskCount} {lang === 'fa' ? 'وظیفه باز' : 'open tasks'}
                                </span>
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
                    <Kbd>↓</Kbd> {lang === 'fa' ? 'پیمایش' : 'Navigate'}
                  </span>
                  <span>·</span>
                  <span>
                    <Kbd>↵</Kbd> {lang === 'fa' ? 'باز کردن نتیجه' : 'Open result'}
                  </span>
                  <span>·</span>
                  <span>
                    <Kbd>Esc</Kbd> {lang === 'fa' ? 'پاک کردن' : 'Clear'}
                  </span>
                </div>
                <div>{lang === 'fa' ? 'شامل وظایف تکمیل‌شده' : 'Includes completed tasks'}</div>
              </div>
            </div>
          )}
        </SplitLayout>
      </div>
    </PageContainer>
  );
}
