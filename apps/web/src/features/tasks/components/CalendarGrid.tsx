import { useEffect, useMemo, useRef, useState } from 'react';
import type { TaskDto } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { addDays, formatDayNumber, formatLong, monthGrid, getWeekdayLabels, toPersianDigits } from '@/shared/lib/dates';
import { Icon } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { PRIORITY_BG, isDone, isOverdue, projectTone } from '../lib/display';

interface Props {
  month: string; // YYYY-MM
  tasks: TaskDto[];
  today: string;
  selected: string;
  onSelect: (iso: string) => void;
  selectedTaskId?: string | null;
  onSelectTask?: (task: TaskDto) => void;
}

interface WeekTaskSlot {
  task: TaskDto;
  isMultiDay: boolean;
  isStart: boolean;
  isEnd: boolean;
  isFirstDayInWeek: boolean;
  spanInWeek: number;
}

const PRIORITY_RANK: Record<string, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

function getSegmentClasses(
  isMultiDay: boolean,
  isStart: boolean,
  isEnd: boolean,
  colIndex: number,
  isRtl: boolean,
): string {
  if (!isMultiDay || (isStart && isEnd)) {
    return 'rounded-[6px] mx-1 md:mx-1.5 border border-current/25';
  }

  if (isRtl) {
    // In RTL, column 0 is on the right, column 6 is on the left.
    // Tasks flow from right (earlier day) to left (later day).
    if (isStart && !isEnd) {
      return cn(
        'rounded-r-[6px] rounded-l-none mr-1 md:mr-1.5 border-r border-y border-l-0 border-current/25',
        colIndex < 6 ? 'ml-0 -ml-[1px]' : 'ml-0',
      );
    }
    if (!isStart && !isEnd) {
      return cn(
        'rounded-none mr-0 border-x-0 border-y border-current/25',
        colIndex < 6 ? 'ml-0 -ml-[1px]' : 'ml-0',
      );
    }
    if (!isStart && isEnd) {
      return 'rounded-l-[6px] rounded-r-none mr-0 ml-1 md:ml-1.5 border-l border-y border-r-0 border-current/25';
    }
  } else {
    // In LTR, column 0 is on the left, column 6 is on the right.
    if (isStart && !isEnd) {
      return cn(
        'rounded-l-[6px] rounded-r-none ml-1 md:ml-1.5 border-l border-y border-r-0 border-current/25',
        colIndex < 6 ? 'mr-0 -mr-[1px]' : 'mr-0',
      );
    }
    if (!isStart && !isEnd) {
      return cn(
        'rounded-none ml-0 border-x-0 border-y border-current/25',
        colIndex < 6 ? 'mr-0 -mr-[1px]' : 'mr-0',
      );
    }
    if (!isStart && isEnd) {
      return 'rounded-r-[6px] rounded-l-none ml-0 mr-1 md:mr-1.5 border-r border-y border-l-0 border-current/25';
    }
  }
  return '';
}

function allocateWeekSlots(week: string[], tasks: TaskDto[]): (WeekTaskSlot | null)[][] {
  const wStart = week[0]!;
  const wEnd = week[6]!;

  const weekTasks: {
    task: TaskDto;
    startCol: number;
    endCol: number;
    isMultiDay: boolean;
    spanInWeek: number;
  }[] = [];

  for (const t of tasks) {
    const start = t.startDate ?? t.dueDate;
    const end = t.dueDate ?? t.startDate;
    if (!start || !end) continue;
    if (start > wEnd || end < wStart) continue;

    const isMultiDay = Boolean(t.startDate && t.dueDate && t.startDate < t.dueDate);
    let startCol = start < wStart ? 0 : week.indexOf(start);
    let endCol = end > wEnd ? 6 : week.indexOf(end);
    if (startCol === -1) startCol = 0;
    if (endCol === -1) endCol = 6;
    if (startCol > endCol) continue;

    weekTasks.push({
      task: t,
      startCol,
      endCol,
      isMultiDay,
      spanInWeek: endCol - startCol + 1,
    });
  }

  // Priority order: HIGH (0) top to LOW (2) bottom, then multi-day, longer spans first
  weekTasks.sort((a, b) => {
    const rankA = PRIORITY_RANK[a.task.priority] ?? 1;
    const rankB = PRIORITY_RANK[b.task.priority] ?? 1;
    if (rankA !== rankB) {
      return rankA - rankB;
    }

    if (a.isMultiDay !== b.isMultiDay) {
      return a.isMultiDay ? -1 : 1;
    }
    if (a.spanInWeek !== b.spanInWeek) {
      return b.spanInWeek - a.spanInWeek;
    }

    const startA = a.task.startDate ?? a.task.dueDate ?? '';
    const startB = b.task.startDate ?? b.task.dueDate ?? '';
    if (startA !== startB) {
      return startA.localeCompare(startB);
    }

    const endA = a.task.dueDate ?? a.task.startDate ?? '';
    const endB = b.task.dueDate ?? b.task.startDate ?? '';
    if (endA !== endB) {
      return endA.localeCompare(endB);
    }

    return a.task.id.localeCompare(b.task.id);
  });

  const tracks: (WeekTaskSlot | null)[][] = [];

  for (const item of weekTasks) {
    const { task, startCol, endCol, isMultiDay } = item;
    const taskRank = PRIORITY_RANK[task.priority] ?? 1;

    // Minimum slot: in every column from startCol to endCol, if there is already a higher priority task,
    // this task must be placed BELOW it (slot > existing slot).
    let minSlot = 0;
    for (let c = startCol; c <= endCol; c++) {
      for (let s = 0; s < tracks.length; s++) {
        const existing = tracks[s]?.[c];
        if (existing) {
          const exRank = PRIORITY_RANK[existing.task.priority] ?? 1;
          if (exRank < taskRank && s + 1 > minSlot) {
            minSlot = s + 1;
          }
        }
      }
    }

    let slotIndex = minSlot;
    while (true) {
      if (slotIndex >= tracks.length) {
        tracks.push(new Array(7).fill(null));
      }
      let fits = true;
      for (let c = startCol; c <= endCol; c++) {
        if (tracks[slotIndex]![c] !== null) {
          fits = false;
          break;
        }
        // Also ensure no existing task above slotIndex in column c has lower priority than this task
        for (let s = 0; s < slotIndex; s++) {
          const existingAbove = tracks[s]?.[c];
          if (existingAbove) {
            const exRank = PRIORITY_RANK[existingAbove.task.priority] ?? 1;
            if (exRank > taskRank) {
              fits = false;
              break;
            }
          }
        }
        if (!fits) break;
      }
      if (fits) break;
      slotIndex++;
    }

    for (let c = startCol; c <= endCol; c++) {
      const iso = week[c]!;
      const isStart = iso === task.startDate;
      const isEnd = iso === task.dueDate;
      const isFirstDayInWeek = c === startCol;
      const remainingSpan = endCol - c + 1;

      tracks[slotIndex]![c] = {
        task,
        isMultiDay,
        isStart,
        isEnd,
        isFirstDayInWeek,
        spanInWeek: remainingSpan,
      };
    }
  }

  return tracks;
}

/**
 * Month view, Saturday-first.
 * - At most 3 tasks displayed per cell in priority order (high at top to low at bottom).
 * - Lower tasks sit under upper tasks in the column, moving over on hover to reveal the title.
 * - Multi-day tasks form continuous horizontal bands across cells, with title flowing horizontally.
 */
export function CalendarGrid({
  month,
  tasks,
  today,
  selected,
  onSelect,
  selectedTaskId,
  onSelectTask,
}: Props) {
  const { language, isRtl } = useT();
  const weekdays = useMemo(() => getWeekdayLabels(language), [language]);
  const [hoveredTaskId, setHoveredTaskId] = useState<string | null>(null);
  const hoverTimeoutRef = useRef<number | null>(null);

  const handleMouseEnterTask = (taskId: string) => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setHoveredTaskId(taskId);
  };

  const handleMouseLeaveTask = (taskId: string) => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredTaskId((cur) => (cur === taskId ? null : cur));
    }, 40);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        window.clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const weeks = useMemo(() => monthGrid(month), [month]);
  const byDay = useMemo(() => {
    const m = new Map<string, TaskDto[]>();
    const pushTask = (d: string, t: TaskDto) => {
      let arr = m.get(d);
      if (!arr) {
        arr = [];
        m.set(d, arr);
      }
      arr.push(t);
    };

    for (const t of tasks) {
      if (t.startDate && t.dueDate) {
        let cur = t.startDate;
        if (cur <= t.dueDate) {
          while (cur <= t.dueDate) {
            pushTask(cur, t);
            cur = addDays(cur, 1);
          }
        } else {
          pushTask(t.startDate, t);
        }
      } else if (t.startDate) {
        pushTask(t.startDate, t);
      } else if (t.dueDate) {
        pushTask(t.dueDate, t);
      }
    }
    return m;
  }, [tasks]);

  const weekAllocations = useMemo(() => {
    return weeks.map((week) => allocateWeekSlots(week, tasks));
  }, [weeks, tasks]);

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
        {weeks.map((week, wIdx) => {
          const tracks = weekAllocations[wIdx] ?? [];
          return (
            <tr key={week[0]}>
              {week.map((iso, i) => {
                const inMonth = iso.startsWith(month);
                const list = byDay.get(iso) ?? [];
                const open = list.filter((t) => !isDone(t));
                const overdue = list.some((t) => isOverdue(t, today));
                const allDone = list.length > 0 && open.length === 0;
                const isToday = iso === today;
                const isSel = iso === selected;

                // Compute slots for column i
                const daySlots = tracks.map((track) => track[i] ?? null);
                const totalDayTasks = daySlots.filter(Boolean).length;

                // At most 3 tasks rendered in the cell
                let renderedTaskCount = 0;
                const slotsToRender: (WeekTaskSlot | null)[] = [];
                for (let s = 0; s < daySlots.length; s++) {
                  const item = daySlots[s] ?? null;
                  if (item !== null) {
                    if (renderedTaskCount >= 3) break;
                    renderedTaskCount++;
                  }
                  slotsToRender.push(item);
                }
                while (
                  slotsToRender.length > 0 &&
                  slotsToRender[slotsToRender.length - 1] === null
                ) {
                  slotsToRender.pop();
                }

                const hiddenCount = totalDayTasks - renderedTaskCount;

                return (
                  <td
                    key={iso}
                    className={cn(
                      'border-line relative p-0 align-top',
                      i < 6 && (isRtl ? 'border-l' : 'border-r'),
                      'border-b',
                    )}
                  >
                    {/* Underlying cell button: only hovers and selects on empty cell space */}
                    <button
                      type="button"
                      onClick={() => onSelect(iso)}
                      aria-pressed={isSel}
                      aria-label={`${formatLong(iso, language)}${isToday ? (isRtl ? '، امروز' : ', today') : ''}, ${language === 'fa' ? `${toPersianDigits(list.length)} وظیفه` : `${list.length} task${list.length === 1 ? '' : 's'}`}${overdue ? (isRtl ? '، دارای وظیفه گذشته از موعد' : ', has overdue') : ''}`}
                      data-date={iso}
                      data-testid="calendar-day"
                      className={cn(
                        'absolute inset-0 size-full text-left rtl:text-right transition-colors',
                        inMonth
                          ? 'bg-surface hover:bg-surface-raised'
                          : 'bg-bg text-ink-subtle hover:bg-surface',
                        isSel && 'outline-focus outline-2 -outline-offset-2',
                      )}
                    />

                    {/* Foreground content: pointer-events-none so empty space clicks/hovers the underlying button */}
                    <div className="pointer-events-none relative flex w-full flex-col items-stretch gap-1 p-1.5 text-left rtl:text-right max-md:h-14 max-md:items-center md:min-h-28 md:p-2">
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
                          {formatDayNumber(iso, language)}
                        </span>
                        {isToday ? (
                          <span className="text-caption text-link max-md:hidden">
                            {isRtl ? 'امروز' : 'Today'}
                          </span>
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

                      {/* desktop chips: pointer-events-none container, task chips have pointer-events-auto */}
                      <span className="pointer-events-none -mx-1.5 flex min-w-0 flex-col max-md:hidden md:-mx-2">
                        {slotsToRender.map((slotItem, slotIndex) => {
                          if (!slotItem) {
                            return (
                              <div
                                key={`spacer-${slotIndex}`}
                                className={cn('h-6', slotIndex > 0 && '-mt-2')}
                                aria-hidden="true"
                              />
                            );
                          }
                          const {
                            task: t,
                            isMultiDay,
                            isStart,
                            isEnd,
                            isFirstDayInWeek,
                            spanInWeek,
                          } = slotItem;
                          const taskOverdue = isOverdue(t, today);
                          const taskDone = isDone(t);

                          const segmentClasses = getSegmentClasses(
                            isMultiDay,
                            isStart,
                            isEnd,
                            i,
                            isRtl,
                          );

                          // Priority stacking: Track 0 is highest, Track 1 middle, Track 2 bottom.
                          // Within the same track, earlier days have slightly higher z-index (7 - i)
                          // so overflowing text from earlier days renders above later days' backgrounds.
                          const trackBaseZ = slotIndex === 0 ? 30 : slotIndex === 1 ? 20 : 10;
                          const stackingZ = trackBaseZ + (7 - i);

                          const isTaskHovered = hoveredTaskId === t.id;
                          const isTaskSelected = selectedTaskId === t.id;
                          const isActive = isTaskHovered || isTaskSelected;

                          return (
                            <span
                              key={t.id}
                              role="button"
                              tabIndex={0}
                              data-task-id={t.id}
                              title={`${t.title}${t.startDate && t.dueDate ? ` (${t.startDate} – ${t.dueDate})` : ''}`}
                              style={{ ['--slot-z' as string]: stackingZ }}
                              onMouseEnter={() => handleMouseEnterTask(t.id)}
                              onMouseLeave={() => handleMouseLeaveTask(t.id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTask?.(t);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onSelectTask?.(t);
                                }
                              }}
                              className={cn(
                                'group/chip text-caption bg-surface-raised shadow-xs pointer-events-auto relative flex h-6 cursor-pointer select-none items-center px-1.5 py-0.5 transition-all duration-150',
                                'z-[var(--slot-z)]',
                                slotIndex > 0 && '-mt-2',
                                // Active / Hover / Selected states:
                                isActive && [
                                  '!z-50 -translate-y-1 shadow-md',
                                  !isMultiDay && (isRtl ? '-translate-x-1.5' : 'translate-x-1.5'),
                                  isMultiDay && 'border-current/50',
                                ],
                                isTaskSelected &&
                                  'ring-focus border-focus/80 font-semibold shadow-lg ring-2',
                                !isActive && [
                                  !isMultiDay &&
                                    (isRtl
                                      ? 'hover:ring-focus/40 hover:!z-50 hover:-translate-y-1 hover:-translate-x-1.5 hover:shadow-md hover:ring-1'
                                      : 'hover:ring-focus/40 hover:!z-50 hover:-translate-y-1 hover:translate-x-1.5 hover:shadow-md hover:ring-1'),
                                  isMultiDay &&
                                    'hover:border-current/50 hover:!z-50 hover:-translate-y-1 hover:shadow-md',
                                ],
                                t.project ? projectTone[t.project.color] : 'text-ink',
                                taskDone && 'line-through opacity-70',
                                segmentClasses,
                              )}
                            >
                              {isFirstDayInWeek ? (
                                <span
                                  className={cn(
                                    'pointer-events-none relative flex min-w-0 items-center gap-1',
                                    spanInWeek > 1 && 'shrink-0',
                                  )}
                                  style={
                                    spanInWeek > 1
                                      ? {
                                          width: `calc(${spanInWeek * 100}% + ${(spanInWeek - 1) * 2}px - 10px)`,
                                          maxWidth: `calc(${spanInWeek * 100}% + ${(spanInWeek - 1) * 2}px - 10px)`,
                                        }
                                      : undefined
                                  }
                                >
                                  {taskOverdue ? (
                                    <span className="text-amber shrink-0 font-bold">!</span>
                                  ) : taskDone ? (
                                    <Icon name="check" size="sm" className="size-3 shrink-0" />
                                  ) : (
                                    <span
                                      className={cn(
                                        PRIORITY_BG[t.priority],
                                        'size-1.5 shrink-0 rounded-full',
                                      )}
                                    />
                                  )}
                                  <span className="truncate font-medium">{t.title}</span>
                                </span>
                              ) : null}
                            </span>
                          );
                        })}
                        {hiddenCount > 0 ? (
                          <span
                            key="overflow"
                            className="text-caption text-ink-muted pointer-events-none truncate px-2 py-0.5 font-medium"
                          >
                            +{isRtl ? `${toPersianDigits(hiddenCount)} بیشتر` : `${hiddenCount} more`}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
