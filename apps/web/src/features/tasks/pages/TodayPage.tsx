import { useNavigate } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { formatShort } from '@/shared/lib/dates';
import { Button, EmptyState, ErrorState, ListSkeleton } from '@/shared/ui';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskFilterBar } from '../components/TaskFilterBar';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList } from '../hooks/queries';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { isDone } from '../lib/display';
import { useTaskFilters } from '../lib/filters';

/** Overdue + due today (+ completed today), with the details you need. */
export function TodayPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();
  const { filters, set, reset, isActive, query } = useTaskFilters({ sort: 'due', order: 'asc' });

  const base = { ...query, today, pageSize: 100 };
  const overdue = useTaskList({ ...base, due: 'overdue' });
  const dueToday = useTaskList({ ...base, due: 'today' });
  const pending = overdue.isPending || dueToday.isPending;
  const failed = overdue.isError || dueToday.isError;
  const open_ = dueToday.items.filter((t) => !isDone(t));
  const completed = dueToday.items.filter(isDone);
  const empty = !pending && !failed && overdue.items.length + dueToday.items.length === 0;
  const addTask = () => nav(`/tasks/new?due=${today}&from=${encodeURIComponent('/today')}`);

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
        title="Today"
        subtitle="Overdue and due today, with the details you need."
        actions={
          <Button variant="primary" leadingIcon="add" onClick={addTask} data-testid="add-task">
            Add task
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
        />
      </div>
      <div className="mt-6">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle="Task details"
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
                title="Nothing matches those filters."
                action={<Button onClick={reset}>Clear filters</Button>}
              >
                Try a different search or clear the filters to see today’s tasks.
              </EmptyState>
            ) : (
              <EmptyState
                title="A little room to breathe."
                action={
                  <Button variant="primary" leadingIcon="add" onClick={addTask}>
                    Add your first task
                  </Button>
                }
              >
                No tasks due today. Capture a thought when it comes, and find its next step later.
              </EmptyState>
            )
          ) : (
            <>
              {overdue.items.length ? (
                <TaskSection testId="section-overdue" title="Overdue" count={overdue.total}>
                  {overdue.items.map(row)}
                </TaskSection>
              ) : null}
              {open_.length ? (
                <TaskSection
                  testId="section-today"
                  title={<>Due today · {formatShort(today)}</>}
                  count={open_.length}
                >
                  {open_.map(row)}
                </TaskSection>
              ) : null}
              {completed.length ? (
                <TaskSection testId="section-completed" title="Completed" count={completed.length}>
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
                    Show more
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
