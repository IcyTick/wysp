import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { formatLong, relativeDay } from '@/shared/lib/dates';
import { Button, EmptyState, ErrorState, ListSkeleton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList } from '../hooks/queries';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { groupTasks } from '../lib/grouping';

/**
 * Tasks page for v0.2: lists all tasks across all time, grouped by due date,
 * without sorting/searching/filtering or calendar view.
 */
export function TasksPage() {
  const today = useToday();
  const nav = useNavigate();
  const location = useLocation();
  const actions = useTaskActions();
  const { t, language } = useT();
  const { taskId, open, close } = useOpenTask();

  const list = useTaskList({ today, pageSize: 100 });
  const groups = useMemo(
    () => groupTasks(list.items, 'due', today, language),
    [list.items, today, language],
  );

  const currentReturnUrl = useMemo(
    () => location.pathname + location.search,
    [location.pathname, location.search],
  );

  const addTask = () =>
    nav(`/tasks/new?from=${encodeURIComponent(currentReturnUrl || '/tasks')}`);

  const rowFor = (task: (typeof list.items)[number]) => (
    <TaskRow
      key={task.id}
      task={task}
      today={today}
      context="upcoming"
      variant="plain"
      selected={task.id === taskId}
      onOpen={open}
      actions={actions}
    />
  );

  return (
    <PageContainer>
      <PageHeader
        title={t('tasks', 'Tasks')}
        subtitle={
          language === 'fa'
            ? 'همه وظایف در تمام زمان‌ها.'
            : 'All your tasks across all dates.'
        }
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={addTask}
            data-testid="add-task"
          >
            {t('addTask', 'Add task')}
          </Button>
        }
      />

      <div className="mt-8">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle={t('taskDetails', 'Task details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          {list.isPending ? (
            <ListSkeleton rows={4} />
          ) : list.isError ? (
            <ErrorState
              title={
                language === 'fa'
                  ? 'بارگذاری وظایف با خطا مواجه شد.'
                  : 'Couldn’t load tasks.'
              }
              onRetry={() => void list.refetch()}
            />
          ) : list.items.length === 0 ? (
            <EmptyState
              title={language === 'fa' ? 'هنوز وظیفه‌ای ثبت نشده است.' : 'No tasks yet.'}
              action={
                <Button variant="primary" leadingIcon="add" onClick={addTask}>
                  {t('addTask', 'Add a task')}
                </Button>
              }
            >
              {language === 'fa'
                ? 'وظایف ثبت‌شده شما از تمام زمان‌ها اینجا نمایش داده می‌شوند.'
                : 'Your tasks across all dates will appear here.'}
            </EmptyState>
          ) : (
            <>
              {groups.map((g) => (
                <TaskSection
                  key={g.key}
                  testId="tasks-group"
                  title={
                    g.date ? (
                      <>
                        <span className="max-md:hidden">{g.label}</span>
                        <span className="text-link md:hidden">
                          {relativeDay(g.date, today, language)
                            ? `${relativeDay(g.date, today, language)} · `
                            : ''}
                          {formatLong(g.date, language).replace(/, \d{4}$/, '')}
                        </span>
                      </>
                    ) : (
                      g.label
                    )
                  }
                  count={g.tasks.length}
                >
                  {g.tasks.map(rowFor)}
                </TaskSection>
              ))}
              {list.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    loading={list.isFetchingNextPage}
                    onClick={() => void list.fetchNextPage()}
                  >
                    {t('showMore', 'Show more')}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </SplitLayout>
      </div>
    </PageContainer>
  );
}

export const UpcomingPage = TasksPage;
