import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import {
  addMonths,
  formatLong,
  formatMonth,
  localToday,
  monthGrid,
  monthOf,
  relativeDay,
} from '@/shared/lib/dates';
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  SegmentedControl,
} from '@/shared/ui';
import { CalendarGrid } from '../components/CalendarGrid';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskFilterBar } from '../components/TaskFilterBar';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList, useTasks } from '../hooks/queries';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { useTaskFilters } from '../lib/filters';

type View = 'list' | 'calendar';

/** Future tasks only (list) or the whole month by due date (calendar). One page, two views, one set of filters. */
export function UpcomingPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const [sp, setSp] = useSearchParams();
  const view: View = sp.get('view') === 'calendar' ? 'calendar' : 'list';
  const { taskId, open, close } = useOpenTask();
  const { filters, set, reset, isActive, query } = useTaskFilters({
    sort: 'due',
    order: 'asc',
    hideCompleted: view === 'list',
  });

  const setParam = (k: string, v: string | null) =>
    setSp(
      (p) => {
        const n = new URLSearchParams(p);
        if (v === null) n.delete(k);
        else n.set(k, v);
        return n;
      },
      { replace: true },
    );
  const addTask = (due?: string) =>
    nav(
      `/tasks/new?${due ? `due=${due}&` : ''}from=${encodeURIComponent('/upcoming' + (view === 'calendar' ? '?view=calendar' : ''))}`,
    );

  // ── list view ──
  const list = useTaskList({ ...query, due: 'upcoming', today, pageSize: 100 }, view === 'list');
  const groups = useMemo(() => {
    const m = new Map<string, typeof list.items>();
    for (const t of list.items) if (t.dueDate) m.set(t.dueDate, [...(m.get(t.dueDate) ?? []), t]);
    return [...m.entries()];
  }, [list]);
  const groupByDate = filters.sort === 'due';

  // ── calendar view ──
  const rawMonth = sp.get('month');
  const month = rawMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : monthOf(today);
  const selected =
    sp.get('date') && sp.get('date')!.startsWith(month)
      ? sp.get('date')!
      : month === monthOf(today)
        ? today
        : `${month}-01`;
  const grid = monthGrid(month);
  const cal = useTasks(
    {
      ...query,
      today,
      dueFrom: grid[0]![0],
      dueTo: grid[5]![6],
      pageSize: 200,
      sort: 'due',
      order: 'asc',
    },
    view === 'calendar',
  );
  const dayTasks = (cal.data?.items ?? []).filter((t) => t.dueDate === selected);
  const goMonth = (ym: string) =>
    setSp(
      (p) => {
        const n = new URLSearchParams(p);
        n.set('month', ym);
        n.delete('date');
        return n;
      },
      { replace: true },
    );

  const rowFor = (t: (typeof list.items)[number]) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      context="upcoming"
      variant="plain"
      selected={t.id === taskId}
      onOpen={open}
      actions={actions}
    />
  );
  const total = view === 'list' ? list.total : (cal.data?.total ?? 0);

  return (
    <PageContainer>
      <PageHeader
        title="Upcoming"
        subtitle="Future tasks grouped by date, with status, priority, and project context."
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => addTask(view === 'calendar' ? selected : undefined)}
            data-testid="add-task"
          >
            Add task
          </Button>
        }
      />
      <div className="mt-6">
        <SegmentedControl
          label="View"
          value={view}
          onChange={(v: View) => setParam('view', v === 'list' ? null : v)}
          options={[
            { value: 'calendar', label: 'Calendar' },
            { value: 'list', label: 'List' },
          ]}
          className="max-md:flex max-md:w-full [&>label]:max-md:flex-1"
        />
      </div>
      <div className="mt-5">
        <TaskFilterBar
          filters={filters}
          set={set}
          reset={reset}
          isActive={isActive}
          total={total}
          show={{ sort: view === 'list' }}
        />
      </div>

      <div className="mt-6">
        {view === 'list' ? (
          <SplitLayout
            panelOpen={!!taskId}
            onClosePanel={close}
            panelTitle="Task details"
            panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
          >
            {list.isPending ? (
              <ListSkeleton rows={4} />
            ) : list.isError ? (
              <ErrorState
                title="Couldn’t load upcoming tasks."
                onRetry={() => void list.refetch()}
              />
            ) : list.items.length === 0 ? (
              isActive ? (
                <EmptyState
                  title="Nothing matches those filters."
                  action={<Button onClick={reset}>Clear filters</Button>}
                />
              ) : (
                <EmptyState
                  title="Nothing coming up."
                  action={
                    <Button variant="primary" leadingIcon="add" onClick={() => addTask()}>
                      Add a task
                    </Button>
                  }
                >
                  Future tasks with a due date will appear here — no current-day or overdue items.
                </EmptyState>
              )
            ) : groupByDate ? (
              <>
                {groups.map(([date, tasks]) => (
                  <TaskSection
                    key={date}
                    testId="upcoming-group"
                    title={
                      <>
                        <span className="max-md:hidden">
                          {relativeDay(date, today) ? `${relativeDay(date, today)} · ` : ''}
                          {formatLong(date)}
                        </span>
                        <span className="text-link md:hidden">
                          {formatLong(date).replace(/, \d{4}$/, '')}
                        </span>
                      </>
                    }
                    count={tasks.length}
                  >
                    {tasks.map(rowFor)}
                  </TaskSection>
                ))}
                {list.hasNextPage ? (
                  <div className="mt-6 text-center">
                    <Button
                      loading={list.isFetchingNextPage}
                      onClick={() => void list.fetchNextPage()}
                    >
                      Show more
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <ul className="m-0 flex list-none flex-col p-0">{list.items.map(rowFor)}</ul>
                {list.hasNextPage ? (
                  <div className="mt-6 text-center">
                    <Button
                      loading={list.isFetchingNextPage}
                      onClick={() => void list.fetchNextPage()}
                    >
                      Show more
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </SplitLayout>
        ) : (
          <SplitLayout
            inline={false}
            panelOpen={!!taskId}
            onClosePanel={close}
            panelTitle="Task details"
            panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
          >
            <div className="mb-4 flex items-center gap-2" data-testid="calendar-nav">
              <IconButton
                icon="back"
                label="Previous month"
                onClick={() => goMonth(addMonths(month, -1))}
              />
              <h2
                className="text-heading min-w-40 text-center font-medium"
                aria-live="polite"
                data-testid="calendar-title"
              >
                {formatMonth(month)}
              </h2>
              <IconButton
                icon="forward"
                label="Next month"
                onClick={() => goMonth(addMonths(month, 1))}
              />
              <Button
                className="ml-auto"
                onClick={() =>
                  setSp(
                    (p) => {
                      const n = new URLSearchParams(p);
                      n.delete('month');
                      n.delete('date');
                      return n;
                    },
                    { replace: true },
                  )
                }
                disabled={month === monthOf(localToday()) && selected === today}
              >
                Today
              </Button>
            </div>
            {cal.isError ? (
              <ErrorState title="Couldn’t load the calendar." onRetry={() => void cal.refetch()} />
            ) : (
              <div
                className="flex flex-col gap-6 lg:flex-row lg:items-start"
                aria-busy={cal.isFetching}
              >
                <div className="min-w-0 flex-1">
                  <CalendarGrid
                    month={month}
                    tasks={cal.data?.items ?? []}
                    today={today}
                    selected={selected}
                    onSelect={(d) => setParam('date', d)}
                  />
                  <p className="text-caption text-ink-muted mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      <b className="text-amber">!</b> Overdue
                    </span>
                    <span>✓ Completed</span>
                    <span>Cyan date: today</span>
                    <span>Outline: selected date</span>
                  </p>
                  {cal.data && cal.data.total > cal.data.items.length ? (
                    <Alert tone="info" title="Showing the first 200 tasks" className="mt-4">
                      Narrow the filters to see everything in this month.
                    </Alert>
                  ) : null}
                </div>
                <aside
                  className="lg:w-80 lg:shrink-0"
                  aria-label="Selected day"
                  data-testid="day-panel"
                >
                  <h3 className="text-heading font-medium">{formatLong(selected)}</h3>
                  <p className="text-meta text-ink-muted mt-1">
                    {cal.isPending
                      ? 'Loading…'
                      : `${dayTasks.length} task${dayTasks.length === 1 ? '' : 's'}${dayTasks.length ? ' · Select a task for details' : ''}`}
                  </p>
                  {cal.isPending ? (
                    <ListSkeleton rows={2} className="mt-3" />
                  ) : dayTasks.length === 0 ? (
                    <div className="mt-3">
                      <Button leadingIcon="add" onClick={() => addTask(selected)}>
                        Add a task for this day
                      </Button>
                    </div>
                  ) : (
                    <ul className="m-0 mt-2 flex list-none flex-col p-0">
                      {dayTasks.map((t) => (
                        <TaskRow
                          key={t.id}
                          task={t}
                          today={today}
                          context="upcoming"
                          variant="plain"
                          selected={t.id === taskId}
                          onOpen={open}
                          actions={actions}
                        />
                      ))}
                    </ul>
                  )}
                </aside>
              </div>
            )}
          </SplitLayout>
        )}
      </div>
    </PageContainer>
  );
}
