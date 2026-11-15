import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { formatShort } from '@/shared/lib/dates';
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

/** Overdue + due today (+ completed today), with the details you need. */
export function TodayPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const { t, language } = useT();
  const { taskId, open, close } = useOpenTask();
  const { filters, set, reset, isActive, query } = useTaskFilters({ sort: 'due', order: 'asc' });

  const base = { ...query, today, pageSize: 100 };
  const overdue = useTaskList({ ...base, due: 'overdue' });
  const dueToday = useTaskList({ ...base, due: 'today' });
  const pending = overdue.isPending || dueToday.isPending;
  const failed = overdue.isError || dueToday.isError;
  const open_ = useMemo(() => dueToday.items.filter((t) => !isDone(t)), [dueToday.items]);
  const completed = useMemo(() => dueToday.items.filter(isDone), [dueToday.items]);
  const empty = !pending && !failed && overdue.items.length + dueToday.items.length === 0;
  const location = useLocation();
  const currentFrom = useMemo(
    () => encodeURIComponent(location.pathname + location.search),
    [location.pathname, location.search],
  );
  const addTask = () => nav(`/tasks/new?due=${today}&from=${currentFrom}`);

  const allTasks = useMemo(
    () => [...overdue.items, ...dueToday.items],
    [overdue.items, dueToday.items],
  );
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
          total={overdue.total + dueToday.total}
          show={{ status: true }}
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
          ) : (
            <>
              {overdue.items.length ? (
                <TaskSection testId="section-overdue" title={t('overdue', 'Overdue')} count={overdue.total}>
                  {overdue.items.map(row)}
                </TaskSection>
              ) : null}
              {open_.length ? (
                <TaskSection
                  testId="section-today"
                  title={<>{t('dueToday', 'Due today')} · {formatShort(today, language)}</>}
                  count={open_.length}
                >
                  {open_.map(row)}
                </TaskSection>
              ) : null}
              {completed.length ? (
                <TaskSection testId="section-completed" title={t('completed', 'Completed')} count={completed.length}>
                  {completed.map(row)}
                </TaskSection>
              ) : null}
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
