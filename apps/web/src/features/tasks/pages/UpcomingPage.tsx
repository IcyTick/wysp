import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { TaskDto } from '@wysp/shared';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import {
  addMonths,
  formatLong,
  formatMonth,
  monthGrid,
  monthOf,
  relativeDay,
  toPersianDigits,
} from '@/shared/lib/dates';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  SegmentedControl,
} from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { CalendarGrid } from '../components/CalendarGrid';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskRow } from '../components/TaskRow';
import { TaskSection } from '../components/TaskSection';
import { useTaskList, useTasks } from '../hooks/queries';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { isTaskOnDate } from '../lib/display';

type View = 'list' | 'calendar';

/** Upcoming representative tasks in list or calendar view, without sorting/searching/filtering. */
export function UpcomingPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const { t, language } = useT();
  const [sp, setSp] = useSearchParams();
  const view: View = sp.get('view') === 'calendar' ? 'calendar' : 'list';
  const { taskId, open, close } = useOpenTask();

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

  // ── list view ──
  const list = useTaskList({ from: today, today, hideCompleted: true, pageSize: 100 }, view === 'list');
  const groups = useMemo(() => {
    const m = new Map<string, TaskDto[]>();
    for (const t of list.items) {
      const d = t.startDate ? (t.startDate >= today ? t.startDate : today) : (t.dueDate ?? today);
      if (d) {
        let arr = m.get(d);
        if (!arr) {
          arr = [];
          m.set(d, arr);
        }
        arr.push(t);
      }
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [list.items, today]);

  // ── calendar view ──
  const rawMonth = sp.get('month');
  const month = rawMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : monthOf(today);
  const selected =
    sp.get('date') && sp.get('date')!.startsWith(month)
      ? sp.get('date')!
      : month === monthOf(today)
        ? today
        : `${month}-01`;

  const currentReturnUrl = useMemo(() => {
    const p = new URLSearchParams(sp);
    if (view === 'calendar') {
      p.set('view', 'calendar');
      p.set('month', month);
      p.set('date', selected);
    }
    const qs = p.toString();
    return `/upcoming${qs ? `?${qs}` : ''}`;
  }, [sp, view, month, selected]);

  const addTask = (due?: string) =>
    nav(`/tasks/new?${due ? `due=${due}&` : ''}from=${encodeURIComponent(currentReturnUrl)}`);
  const grid = useMemo(() => monthGrid(month), [month]);
  const cal = useTasks(
    {
      today,
      from: grid[0]![0],
      to: grid[5]![6],
      pageSize: 200,
    },
    view === 'calendar',
  );
  const dayTasks = useMemo(
    () => (cal.data?.items ?? []).filter((t) => isTaskOnDate(t, selected)),
    [cal.data?.items, selected],
  );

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

  return (
    <PageContainer>
      <PageHeader
        title={t('upcomingTitle', 'Upcoming')}
        subtitle={t('upcomingSubtitle', 'Scheduled for tomorrow and beyond.')}
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => addTask(view === 'calendar' ? selected : undefined)}
            data-testid="add-task"
          >
            {t('addTask', 'Add task')}
          </Button>
        }
      />
      <div className="mt-6">
        <SegmentedControl
          label="View"
          value={view}
          onChange={(v: View) => setParam('view', v === 'list' ? null : v)}
          options={[
            { value: 'calendar', label: t('viewCalendar', 'Calendar') },
            { value: 'list', label: t('viewList', 'List') },
          ]}
          className="max-md:flex max-md:w-full [&>label]:max-md:flex-1"
        />
      </div>

      <div className="mt-6">
        {view === 'list' ? (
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
                    : 'Couldn’t load upcoming tasks.'
                }
                onRetry={() => void list.refetch()}
              />
            ) : list.items.length === 0 ? (
              <EmptyState
                title={t('emptyUpcomingTitle', 'Nothing coming up.')}
                action={
                  <Button variant="primary" leadingIcon="add" onClick={() => addTask()}>
                    {t('addTask', 'Add a task')}
                  </Button>
                }
              >
                {t('emptyUpcomingMsg', 'Tasks scheduled for today or later will appear here.')}
              </EmptyState>
            ) : (
              <>
                {groups.map(([date, tasks]) => (
                  <TaskSection
                    key={date}
                    testId="upcoming-group"
                    title={
                      <>
                        <span className="max-md:hidden">
                          {relativeDay(date, today, language)
                            ? `${relativeDay(date, today, language)} · `
                            : ''}
                          {formatLong(date, language)}
                        </span>
                        <span className="text-link md:hidden">
                          {formatLong(date, language).replace(/, \d{4}$/, '')}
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
                      {t('showMore', 'Show more')}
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
            panelTitle={t('taskDetails', 'Task details')}
            panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
          >
            <div className="mb-4 flex items-center gap-2" data-testid="calendar-nav">
              <IconButton
                icon="back"
                label={language === 'fa' ? 'ماه قبل' : 'Previous month'}
                onClick={() => goMonth(addMonths(month, -1))}
              />
              <h2
                className="text-heading min-w-40 text-center font-medium"
                aria-live="polite"
                data-testid="calendar-title"
              >
                {formatMonth(month, language)}
              </h2>
              <IconButton
                icon="forward"
                label={language === 'fa' ? 'ماه بعد' : 'Next month'}
                onClick={() => goMonth(addMonths(month, 1))}
              />
              {selected !== today ? (
                <Button
                  className="ml-auto rtl:ml-0 rtl:mr-auto"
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
                >
                  {t('today', 'Today')}
                </Button>
              ) : null}
            </div>
            {cal.isError ? (
              <ErrorState
                title={
                  language === 'fa'
                    ? 'بارگذاری تقویم با خطا مواجه شد.'
                    : 'Couldn’t load the calendar.'
                }
                onRetry={() => void cal.refetch()}
              />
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
                    selectedTaskId={taskId}
                    onSelectTask={(task) => open(task)}
                  />
                  <p className="text-caption text-ink-muted mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      <b className="text-amber">!</b> {t('overdue', 'Overdue')}
                    </span>
                    <span>✓ {t('statusDone', 'Completed')}</span>
                    <span>{language === 'fa' ? 'تاریخ فیروزه‌ای: امروز' : 'Cyan date: today'}</span>
                    <span>
                      {language === 'fa' ? 'کادر: تاریخ انتخاب شده' : 'Outline: selected date'}
                    </span>
                  </p>
                </div>
                <aside
                  className="lg:w-80 lg:shrink-0"
                  aria-label="Selected day"
                  data-testid="day-panel"
                >
                  <h3 className="text-heading font-medium">{formatLong(selected, language)}</h3>
                  <p className="text-meta text-ink-muted mt-1">
                    {cal.isPending
                      ? t('loading', 'Loading…')
                      : `${language === 'fa' ? `${toPersianDigits(dayTasks.length)} وظیفه` : `${dayTasks.length} task${dayTasks.length === 1 ? '' : 's'}`}${dayTasks.length ? (language === 'fa' ? ' · یک وظیفه را انتخاب کنید' : ' · Select a task for details') : ''}`}
                  </p>
                  {cal.isPending ? (
                    <ListSkeleton rows={2} className="mt-3" />
                  ) : dayTasks.length === 0 ? (
                    <div className="mt-3">
                      <Button leadingIcon="add" onClick={() => addTask(selected)}>
                        {language === 'fa' ? 'افزودن وظیفه برای این روز' : 'Add a task for this day'}
                      </Button>
                    </div>
                  ) : (
                    <ul className="m-0 mt-2 flex list-none flex-col p-0 px-1">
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
