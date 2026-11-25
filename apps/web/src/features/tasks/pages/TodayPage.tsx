import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { Button, EmptyState, ErrorState, ListSkeleton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { BatchActionBar } from '../components/BatchActionBar';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskFilterBar } from '../components/TaskFilterBar';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList } from '../hooks/queries';
import { useBatchSelection } from '../hooks/useBatchSelection';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { isDone } from '../lib/display';
import { useTaskFilters } from '../lib/filters';
import { getLocalDateKey, groupTasks } from '../lib/grouping';

/** Overdue + due today + completed today, grouped by completion by default with full grouping options. */
export function TodayPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const { t, language } = useT();
  const { taskId, open, close } = useOpenTask();
  const { filters, set, reset, isActive, query } = useTaskFilters({
    sort: 'due',
    order: 'asc',
    groupBy: 'completion',
  });

  const base = { ...query, today, pageSize: 100 };
  const overdue = useTaskList({ ...base, due: 'overdue' });
  const dueToday = useTaskList({ ...base, due: 'today' });
  const includeCompleted =
    !filters.hideCompleted && (!filters.status || filters.status === 'DONE');
  const completedPool = useTaskList(
    { ...query, status: ['DONE'], today, pageSize: 100 },
    includeCompleted,
  );

  const pending = overdue.isPending || dueToday.isPending || (includeCompleted && completedPool.isPending);
  const failed = overdue.isError || dueToday.isError || (includeCompleted && completedPool.isError);

  const allTasks = useMemo(() => {
    const map = new Map<string, (typeof overdue.items)[number]>();
    for (const item of overdue.items) map.set(item.id, item);
    for (const item of dueToday.items) map.set(item.id, item);
    if (includeCompleted) {
      for (const item of completedPool.items) {
        if (isDone(item) && getLocalDateKey(item.completedAt ?? item.updatedAt) === today) {
          map.set(item.id, item);
        }
      }
    }
    return [...map.values()];
  }, [overdue.items, dueToday.items, completedPool.items, includeCompleted, today]);

  const groups = useMemo(
    () => groupTasks(allTasks, filters.groupBy, today, language),
    [allTasks, filters.groupBy, today, language],
  );

  const empty = !pending && !failed && allTasks.length === 0;
  const location = useLocation();
  const currentFrom = useMemo(
    () => encodeURIComponent(location.pathname + location.search),
    [location.pathname, location.search],
  );
  const addTask = () => nav(`/tasks/new?due=${today}&from=${currentFrom}`);
  const batch = useBatchSelection(allTasks);

  const row = (t: (typeof overdue.items)[number]) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      context="today"
      selected={t.id === taskId}
      onOpen={open}
      actions={actions}
      isBatchSelected={batch.selectedIds.has(t.id)}
      onToggleBatchSelect={batch.toggleSelect}
      onStartBatchSelect={batch.startSelectionWith}
      selectionMode={batch.selectionMode}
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
        <TaskFilterBar
          filters={filters}
          set={set}
          reset={reset}
          isActive={isActive}
          total={allTasks.length}
          show={{ status: true, groupBy: true }}
          compact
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
                if (includeCompleted) void completedPool.refetch();
              }}
            />
          ) : empty ? (
            isActive ? (
              <EmptyState
                title={t('emptyFiltersTitle', 'Nothing matches those filters.')}
                action={<Button onClick={reset}>{t('clearFilters', 'Clear filters')}</Button>}
              >
                {t('emptyFiltersMsg', 'Try a different search or clear the filters to see tasks.')}
              </EmptyState>
            ) : (
              <EmptyState
                title={t('emptyTodayTitle', 'A little room to breathe.')}
                action={
                  <Button variant="primary" leadingIcon="add" onClick={addTask}>
                    {t('addFirstTask', 'Add your first task')}
                  </Button>
                }
              >
                {t('emptyTodayMsg', 'No tasks due today. Capture a thought when it comes, and find its next step later.')}
              </EmptyState>
            )
          ) : filters.groupBy === 'none' ? (
            <>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">{allTasks.map(row)}</ul>
              {overdue.hasNextPage || dueToday.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    onClick={() => {
                      if (overdue.hasNextPage) void overdue.fetchNextPage();
                      if (dueToday.hasNextPage) void dueToday.fetchNextPage();
                    }}
                  >
                    {t('showMore', 'Show more')}
                  </Button>
                </div>
              ) : null}
            </>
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
              {overdue.hasNextPage || dueToday.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    onClick={() => {
                      if (overdue.hasNextPage) void overdue.fetchNextPage();
                      if (dueToday.hasNextPage) void dueToday.fetchNextPage();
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
      <BatchActionBar selectedTasks={batch.selectedItems} onClearSelection={batch.clearSelection} />
    </PageContainer>
  );
}
