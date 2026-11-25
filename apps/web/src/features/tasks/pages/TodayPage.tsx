import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { Button, EmptyState, ErrorState, ListSkeleton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList } from '../hooks/queries';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { isDone } from '../lib/display';
import { getLocalDateKey, groupTasks } from '../lib/grouping';

/** Overdue + due today + tasks completed today, grouped by completion without sorting/filtering. */
export function TodayPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const { t, language } = useT();
  const { taskId, open, close } = useOpenTask();

  const base = { today, pageSize: 100 };
  const overdue = useTaskList({ ...base, due: 'overdue' });
  const dueToday = useTaskList({ ...base, due: 'today' });
  const completedPool = useTaskList({ ...base, status: ['DONE'] });

  const pending = overdue.isPending || dueToday.isPending || completedPool.isPending;
  const failed = overdue.isError || dueToday.isError || completedPool.isError;

  const allTasks = useMemo(() => {
    const map = new Map<string, (typeof overdue.items)[number]>();
    for (const item of overdue.items) map.set(item.id, item);
    for (const item of dueToday.items) map.set(item.id, item);
    for (const item of completedPool.items) {
      if (isDone(item) && getLocalDateKey(item.completedAt ?? item.updatedAt) === today) {
        map.set(item.id, item);
      }
    }
    return [...map.values()];
  }, [overdue.items, dueToday.items, completedPool.items, today]);

  const groups = useMemo(
    () => groupTasks(allTasks, 'completion', today, language),
    [allTasks, today, language],
  );

  const empty = !pending && !failed && allTasks.length === 0;
  const location = useLocation();
  const currentFrom = useMemo(
    () => encodeURIComponent(location.pathname + location.search),
    [location.pathname, location.search],
  );
  const addTask = () => nav(`/tasks/new?due=${today}&from=${currentFrom}`);

  const row = (t: (typeof overdue.items)[number]) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      context="today"
      selected={t.id === taskId}
      onOpen={open}
      actions={actions}
    />
  );

  return (
    <PageContainer>
      <PageHeader
        title={t('todayTitle', 'Today')}
        subtitle={t('todaySubtitle', 'Overdue and due today, with the details you need.')}
        actions={
          <Button variant="primary" leadingIcon="add" onClick={addTask} data-testid="add-task">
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
          {pending ? (
            <ListSkeleton rows={5} />
          ) : failed ? (
            <ErrorState
              onRetry={() => {
                void overdue.refetch();
                void dueToday.refetch();
                void completedPool.refetch();
              }}
            />
          ) : empty ? (
            <EmptyState
              title={t('emptyTodayTitle', 'A little room to breathe.')}
              action={
                <Button variant="primary" leadingIcon="add" onClick={addTask}>
                  {t('addFirstTask', 'Add your first task')}
                </Button>
              }
            >
              {t(
                'emptyTodayMsg',
                'No tasks due today. Capture a thought when it comes, and find its next step later.',
              )}
            </EmptyState>
          ) : (
            <>
              {groups.map((g) => (
                <TaskSection
                  key={g.key}
                  testId={`section-${g.key}`}
                  title={g.label}
                  count={g.tasks.length}
                >
                  {g.tasks.map(row)}
                </TaskSection>
              ))}
              {overdue.hasNextPage || dueToday.hasNextPage || completedPool.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    onClick={() => {
                      if (overdue.hasNextPage) void overdue.fetchNextPage();
                      if (dueToday.hasNextPage) void dueToday.fetchNextPage();
                      if (completedPool.hasNextPage) void completedPool.fetchNextPage();
                    }}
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
