import { useMemo } from 'react';
import type { TaskDto } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { formatLong, monthGrid, weekdayLabel } from '@/shared/lib/dates';
import { Icon } from '@/shared/ui';
import { isDone, isOverdue, projectTone } from '../lib/display';

interface Props {
  month: string; // YYYY-MM
  tasks: TaskDto[];
  today: string;
  selected: string;
  onSelect: (iso: string) => void;
}

const MON = '2026-10-19'; // any Monday: used only to get the localized weekday names
const weekdays = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(2026, 9, 19 + i);
  return weekdayLabel(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  );
});
void MON;

/**
 * Month view, Monday-first. ≥768px: each day lists up to 2 task chips (+n more). <768px: compact numbers with
 * indicators (! overdue · ✓ completed · dots for tasks) and the chosen day's tasks are listed below the grid.
 * Due-date states are never colour-only: overdue has "!", completed has ✓ and strike-through.
 */
export function CalendarGrid({ month, tasks, today, selected, onSelect }: Props) {
  const weeks = useMemo(() => monthGrid(month), [month]);
  const byDay = useMemo(() => {
    const m = new Map<string, TaskDto[]>();
    for (const t of tasks) if (t.dueDate) m.set(t.dueDate, [...(m.get(t.dueDate) ?? []), t]);
    return m;
  }, [tasks]);

  return (
    <table
      className="border-line rounded-card w-full table-fixed border-separate border-spacing-0 overflow-hidden border"
      data-testid="calendar-grid"
      aria-label={`Calendar, ${month}`}
    >
      <thead>
        <tr>
          {weekdays.map((w) => (
            <th
              key={w}
              scope="col"
              className="text-caption text-ink-muted bg-surface border-line border-b py-2 font-medium"
            >
              <span className="md:hidden">{w.slice(0, 1)}</span>
              <span className="max-md:hidden">{w}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]}>
            {week.map((iso, i) => {
              const inMonth = iso.startsWith(month);
              const list = byDay.get(iso) ?? [];
              const open = list.filter((t) => !isDone(t));
              const overdue = list.some((t) => isOverdue(t, today));
              const allDone = list.length > 0 && open.length === 0;
              const isToday = iso === today;
              const isSel = iso === selected;
              const day = Number(iso.slice(8));
              return (
                <td
                  key={iso}
                  className={cn('border-line p-0 align-top', i < 6 && 'border-r', 'border-b')}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(iso)}
                    aria-pressed={isSel}
                    aria-label={`${formatLong(iso)}${isToday ? ', today' : ''}, ${list.length} task${list.length === 1 ? '' : 's'}${overdue ? ', has overdue' : ''}`}
                    data-date={iso}
                    data-testid="calendar-day"
                    className={cn(
                      'flex w-full flex-col items-stretch gap-1 p-1.5 text-left transition-colors max-md:h-14 max-md:items-center md:min-h-28 md:p-2',
                      inMonth
                        ? 'bg-surface hover:bg-surface-raised'
                        : 'bg-bg text-ink-subtle hover:bg-surface',
                      isSel && 'outline-focus outline-2 -outline-offset-2',
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'text-caption inline-flex size-6 items-center justify-center rounded-full font-medium',
                          isToday
                            ? 'bg-primary text-primary-fg'
                            : inMonth
                              ? 'text-ink'
                              : 'text-ink-subtle',
                        )}
                      >
                        {day}
                      </span>
                      {isToday ? (
                        <span className="text-caption text-link max-md:hidden">Today</span>
                      ) : null}
                    </span>
                    {/* mobile indicators */}
                    <span className="flex h-3 items-center gap-0.5 md:hidden" aria-hidden="true">
                      {overdue ? (
                        <span className="text-amber text-[10px] font-bold leading-none">!</span>
                      ) : null}
                      {allDone ? (
                        <Icon name="check" size="sm" className="text-accent size-3" />
                      ) : list.length ? (
                        Array.from({ length: Math.min(list.length, 3) }, (_, k) => (
                          <span key={k} className="bg-primary size-1.5 rounded-full" />
                        ))
                      ) : null}
                    </span>
                    {/* desktop chips */}
                    <span className="flex min-w-0 flex-col gap-1 max-md:hidden">
                      {list.slice(0, 2).map((t) => (
                        <span
                          key={t.id}
                          className={cn(
                            'text-caption bg-nav-active/60 flex items-center gap-1 truncate rounded-[6px] px-1.5 py-0.5',
                            t.project ? projectTone[t.project.color] : 'text-ink-muted',
                            isDone(t) && 'line-through opacity-70',
                          )}
                        >
                          {isOverdue(t, today) ? (
                            <span className="text-amber font-bold">!</span>
                          ) : isDone(t) ? (
                            <Icon name="check" size="sm" className="size-3 shrink-0" />
                          ) : null}
                          <span className="truncate">{t.title}</span>
                        </span>
                      ))}
                      {list.length > 2 ? (
                        <span className="text-caption text-ink-muted px-1.5">
                          +{list.length - 2} more
                        </span>
                      ) : null}
                    </span>
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
