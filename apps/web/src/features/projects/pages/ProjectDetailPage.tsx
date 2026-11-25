import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import type { TaskDto } from '@wysp/shared';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { formatMedium, toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import {
  Badge,
  Button,
  DropdownMenu,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListSkeleton,
  Progress,
  Skeleton,
  useToast,
} from '@/shared/ui';
import { useWorkspaceRole } from '@/features/groups/hooks/useWorkspaceRole';
import { BatchActionBar } from '@/features/tasks/components/BatchActionBar';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { TaskFilterBar } from '@/features/tasks/components/TaskFilterBar';
import { TaskRow } from '@/features/tasks/components/TaskRow';
import { TaskSection } from '@/features/tasks/components/TaskSection';
import { useTaskList } from '@/features/tasks/hooks/queries';
import { useBatchSelection } from '@/features/tasks/hooks/useBatchSelection';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { useTaskFilters } from '@/features/tasks/lib/filters';
import { swatchBg } from '../lib/colors';
import { ProjectDeleteDialog } from '../components/ProjectDeleteDialog';
import { useDeleteProject, useProject, useUpdateProject } from '../hooks/queries';

/** A project's tasks (grouped by category), progress and metadata, with the task panel beside them. */
export function ProjectDetailPage() {
  const { t, lang } = useT();
  const { projectId = '' } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  const from = encodeURIComponent(location.pathname + location.search);
  const toast = useToast();
  const today = useToday();
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();
  const { data: project, isPending, isError, error, refetch } = useProject(projectId);
  const role = useWorkspaceRole(project?.groupId);
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const [confirm, setConfirm] = useState(false);
  const { filters, set, reset, isActive, query } = useTaskFilters({ sort: 'due', order: 'asc' });

  const scope = { projectId, groupId: project?.groupId, projectStatus: 'ALL' as const, today };
  const openList = useTaskList(
    { ...query, ...scope, hideCompleted: true, pageSize: 100 },
    !!project,
  );
  const doneList = useTaskList(
    {
      ...scope,
      status: ['DONE'],
      sort: 'completed',
      order: 'desc',
      pageSize: 50,
      q: query.q,
      tag: query.tag,
      priority: query.priority,
    },
    !!project,
  );
  const [showDone, setShowDone] = useState(false);

  const allVisibleTasks = useMemo(
    () => (showDone ? [...openList.items, ...doneList.items] : openList.items),
    [showDone, openList.items, doneList.items],
  );
  const batch = useBatchSelection(allVisibleTasks);

  const groups = useMemo(() => {
    const m = new Map<string, TaskDto[]>();
    for (const t of openList.items)
      m.set(t.category ?? '', [...(m.get(t.category ?? '') ?? []), t]);
    return [...m.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  }, [openList.items]);

  if (isPending) {
    return (
      <PageContainer aria-busy="true">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-10 w-72" />
        <Skeleton className="mt-6 h-2 w-full" />
        <ListSkeleton className="mt-8" rows={3} />
      </PageContainer>
    );
  }
  if (isError || !project) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <PageContainer>
        <ErrorState
          title={
            gone
              ? lang === 'fa'
                ? 'پروژه مورد نظر یافت نشد.'
                : 'We couldn’t find that project.'
              : lang === 'fa'
                ? 'بارگیری این پروژه امکان‌پذیر نبود.'
                : 'Couldn’t load this project.'
          }
          message={
            gone
              ? lang === 'fa'
                ? 'ممکن است حذف شده باشد.'
                : 'It may have been deleted.'
              : undefined
          }
          onRetry={gone ? () => nav('/projects') : () => void refetch()}
        />
      </PageContainer>
    );
  }

  const addTask = () =>
    nav(
      `/tasks/new?project=${project.id}${!role.isPersonal ? `&groupId=${project.groupId}` : ''}&from=${from}`,
    );
  const row = (t: TaskDto) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      context="today"
      variant="plain"
      selected={t.id === taskId}
      onOpen={open}
      actions={actions}
      isBatchSelected={batch.selectedIds.has(t.id)}
      onToggleBatchSelect={batch.toggleSelect}
      onStartBatchSelect={batch.startSelectionWith}
      selectionMode={batch.selectionMode}
    />
  );
  const toggleArchive = () =>
    update.mutate(
      { id: project.id, input: { status: project.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE' } },
      {
        onSuccess: (p) =>
          toast.show({
            title:
              p.status === 'ARCHIVED'
                ? lang === 'fa'
                  ? 'پروژه آرشیو شد'
                  : 'Project archived'
                : lang === 'fa'
                  ? 'پروژه بازگردانی شد'
                  : 'Project restored',
            description:
              p.status === 'ARCHIVED'
                ? lang === 'fa'
                  ? 'وظایف آن از لیست‌های فعال پنهان شدند.'
                  : 'Its tasks are hidden from Active lists.'
                : lang === 'fa'
                  ? `${p.name} دوباره فعال است.`
                  : `${p.name} is active again.`,
          }),
        onError: (e) =>
          toast.show({
            tone: 'error',
            title: lang === 'fa' ? 'به‌روزرسانی پروژه ناموفق بود' : 'Couldn’t update the project',
            description: e instanceof ApiError ? e.message : undefined,
          }),
      },
    );

  return (
    <PageContainer>
      <Link
        to="/projects"
        className="text-meta text-link rounded-chip mb-4 inline-flex items-center gap-1 font-medium md:hidden"
      >
        <Icon name="back" size="sm" /> {t('nav.projects')}
      </Link>
      <PageHeader
        eyebrow={lang === 'fa' ? 'پروژه' : 'Project'}
        title={project.name}
        titleAdornment={
          <span
            className={`size-3 shrink-0 rounded-full ${swatchBg[project.color]}`}
            aria-hidden="true"
          />
        }
        subtitle={project.description ?? undefined}
        actions={
          role.isAdmin ? (
            <div className="flex w-full items-center gap-2 md:w-auto">
              <Button
                className="max-md:flex-1"
                leadingIcon="edit"
                onClick={() => nav(`/projects/${project.id}/edit?from=${from}`)}
                data-testid="project-edit"
              >
                {lang === 'fa' ? 'ویرایش پروژه' : 'Edit project'}
              </Button>
              <Button
                className="max-md:flex-1"
                variant="primary"
                leadingIcon="add"
                onClick={addTask}
                data-testid="add-task"
              >
                {t('tasks.add')}
              </Button>
              <DropdownMenu
                trigger={
                  <IconButton
                    icon="more"
                    label={t('common.actions')}
                    variant="outline"
                    tooltip={false}
                  />
                }
                items={[
                  {
                    key: 'archive',
                    label:
                      project.status === 'ACTIVE'
                        ? lang === 'fa'
                          ? 'آرشیو پروژه'
                          : 'Archive project'
                        : lang === 'fa'
                          ? 'بازگردانی پروژه'
                          : 'Restore project',
                    icon: 'folder',
                    onSelect: toggleArchive,
                  },
                  {
                    key: 'delete',
                    label: lang === 'fa' ? 'حذف پروژه…' : 'Delete project…',
                    icon: 'delete',
                    destructive: true,
                    onSelect: () => setConfirm(true),
                  },
                ]}
              />
            </div>
          ) : undefined
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-2" data-testid="project-meta">
        <Badge variant={project.status === 'ACTIVE' ? 'primary' : 'neutral'} icon="folder">
          {project.status === 'ACTIVE'
            ? lang === 'fa'
              ? 'فعال'
              : 'Active'
            : lang === 'fa'
              ? 'آرشیو شده'
              : 'Archived'}
        </Badge>
        {project.stats.inProgress ? (
          <Badge variant="lavender">
            {lang === 'fa'
              ? `${toPersianDigits(project.stats.inProgress)} در حال انجام`
              : `${project.stats.inProgress} in progress`}
          </Badge>
        ) : null}
        {project.stats.nextDueDate ? (
          <Badge variant="amber" icon="upcoming">
            {lang === 'fa'
              ? `سررسید بعدی ${formatMedium(project.stats.nextDueDate, lang)}`
              : `Next due ${formatMedium(project.stats.nextDueDate)}`}
          </Badge>
        ) : null}
        <span className="text-caption text-ink-subtle">
          {lang === 'fa'
            ? `ایجاد شده در ${formatMedium(project.createdAt.slice(0, 10), lang)}${
                project.createdBy ? ` توسط ${project.createdBy.name}` : ''
              }`
            : `Created ${formatMedium(project.createdAt.slice(0, 10))}${
                project.createdBy ? ` by ${project.createdBy.name}` : ''
              }`}
        </span>
      </div>

      <div className="mt-6" data-testid="project-progress">
        <Progress
          value={project.doneCount}
          max={project.taskCount}
          label={
            lang === 'fa'
              ? `${project.doneCount} از ${project.taskCount} وظیفه انجام شده · ${project.openTaskCount} باز`
              : `${project.doneCount} of ${project.taskCount} tasks complete · ${project.openTaskCount} open`
          }
        />
      </div>

      <div className="mt-6">
        <TaskFilterBar
          filters={filters}
          set={set}
          reset={reset}
          isActive={isActive}
          total={openList.total}
          compact
          show={{ project: false, hideCompleted: false }}
          sortKeys={['due', 'priority', 'title', 'created']}
          selectionProps={{
            selectionMode: batch.selectionMode,
            onToggleSelectionMode: batch.toggleSelectionMode,
            isAllSelected: batch.isAllSelected,
            onToggleSelectAll: batch.toggleSelectAll,
            selectedCount: batch.selectedCount,
          }}
        />
      </div>

      <div className="mt-6">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle={t('tasks.details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          {openList.isPending ? (
            <ListSkeleton rows={4} />
          ) : openList.isError ? (
            <ErrorState
              title={
                lang === 'fa'
                  ? 'بارگیری وظایف این پروژه ممکن نبود.'
                  : 'Couldn’t load this project’s tasks.'
              }
              onRetry={() => void openList.refetch()}
            />
          ) : openList.items.length === 0 && doneList.total === 0 ? (
            <EmptyState
              title={lang === 'fa' ? 'هنوز وظیفه‌ای وجود ندارد.' : 'No tasks yet.'}
              action={
                role.isAdmin ? (
                  <Button variant="primary" leadingIcon="add" onClick={addTask}>
                    {lang === 'fa' ? 'اولین وظیفه را اضافه کنید' : 'Add the first task'}
                  </Button>
                ) : undefined
              }
            >
              {role.isAdmin
                ? lang === 'fa'
                  ? 'برای شروع این پروژه یک وظیفه اضافه کنید.'
                  : 'Add a task to start this project.'
                : lang === 'fa'
                  ? 'مدیران گروه به این پروژه وظیفه اضافه می‌کنند.'
                  : 'Group admins add tasks to this project.'}
            </EmptyState>
          ) : (
            <>
              {groups.map(([cat, tasks]) => (
                <TaskSection
                  key={cat || 'none'}
                  testId="project-category"
                  title={cat || (lang === 'fa' ? 'وظایف' : 'Tasks')}
                  count={tasks.length}
                >
                  {tasks.map(row)}
                </TaskSection>
              ))}
              {openList.items.length === 0 ? (
                <p className="text-body text-ink-muted">
                  {lang === 'fa'
                    ? 'وظیفه‌ای باز نیست. تمام وظایف این پروژه تکمیل شده‌اند.'
                    : 'Nothing open. Every task in this project is complete.'}
                </p>
              ) : null}
              {openList.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    loading={openList.isFetchingNextPage}
                    onClick={() => void openList.fetchNextPage()}
                  >
                    {lang === 'fa' ? 'نمایش بیشتر' : 'Show more'}
                  </Button>
                </div>
              ) : null}
              {role.isAdmin ? (
                <button
                  type="button"
                  onClick={addTask}
                  className="text-meta text-link rounded-chip mt-6 inline-flex items-center gap-2 font-medium"
                  data-testid="add-task-inline"
                >
                  <Icon name="add" size="sm" />{' '}
                  {lang === 'fa' ? 'افزودن وظیفه به این پروژه' : 'Add a task to this project'}
                </button>
              ) : null}
              {doneList.total > 0 ? (
                <section className="mt-10" data-testid="project-completed">
                  <button
                    type="button"
                    aria-expanded={showDone}
                    onClick={() => setShowDone((s) => !s)}
                    className="text-body rounded-chip flex items-center gap-2 font-semibold"
                  >
                    <Icon
                      name={showDone ? 'down' : 'forward'}
                      size="sm"
                    />{' '}
                    {lang === 'fa' ? 'وظایف انجام‌شده' : 'Completed tasks'}{' '}
                    <span className="text-ink-muted font-normal">
                      {lang === 'fa' ? toPersianDigits(doneList.total) : doneList.total}
                    </span>
                  </button>
                  {showDone ? (
                    <ul className="m-0 mt-3 flex list-none flex-col p-0 px-1">
                      {doneList.items.map(row)}
                    </ul>
                  ) : null}
                </section>
              ) : null}
            </>
          )}
        </SplitLayout>
      </div>

      <ProjectDeleteDialog
        project={project}
        open={confirm}
        busy={remove.isPending}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(project.id, {
            onSuccess: (r) => {
              setConfirm(false);
              nav('/projects', {
                replace: true,
                state: {
                  notice: {
                    title: lang === 'fa' ? 'پروژه حذف شد' : 'Project deleted',
                    body:
                      lang === 'fa'
                        ? `پروژه «${project.name}» حذف شد. ${r.movedToInbox} وظیفه به صندوق ورودی منتقل شد.`
                        : `${project.name} was deleted. ${r.movedToInbox} task${r.movedToInbox === 1 ? '' : 's'} moved to your Inbox.`,
                  },
                },
              });
            },
            onError: (e) => {
              setConfirm(false);
              toast.show({
                tone: 'error',
                title: lang === 'fa' ? 'حذف پروژه ناموفق بود' : 'Couldn’t delete the project',
                description: e instanceof ApiError ? e.message : undefined,
              });
            },
          })
        }
      />
      <BatchActionBar selectedTasks={batch.selectedItems} onClearSelection={batch.clearSelection} />
    </PageContainer>
  );
}
