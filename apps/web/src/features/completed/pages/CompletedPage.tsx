import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { formatEyebrowDate } from '@/shared/lib/date';
import { formatMid, formatShort, relativeDay, toPersianDigits } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import {
  Card,
  Checkbox,
  DropdownMenu,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListSkeleton,
} from '@/shared/ui';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { useT } from '@/shared/lib/i18n';
import { ConfirmDeleteDialog } from '@/features/tasks/components/ConfirmDeleteDialog';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { useTaskList } from '@/features/tasks/hooks/queries';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import {
  createTaskDragGhost,
  createTouchDragPill,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '@/features/tasks/lib/taskDrag';
import type { TaskDto } from '@wysp/shared';

function getCompletedDateKey(task: TaskDto): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCompletedTime(task: TaskDto, lang: string): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const raw = `${hours}:${mins}`;
  return lang === 'fa' ? toPersianDigits(raw) : raw;
}

const CompletedTaskRow = memo(function CompletedTaskRow({
  task,
  isSelected,
  onOpen,
  onToggleDone,
  onEdit,
  onDelete,
}: {
  task: TaskDto;
  isSelected: boolean;
  onOpen: (task: TaskDto) => void;
  onToggleDone: (task: TaskDto) => void;
  onEdit: (task: TaskDto) => void;
  onDelete: (task: TaskDto) => void;
}) {
  const { t, lang } = useT();
  const timeStr = getCompletedTime(task, lang);

  const rowRef = useRef<HTMLLIElement>(null);
  const startDrag = useTaskDragStore((s) => s.startDrag);
  const endDrag = useTaskDragStore((s) => s.endDrag);

  const [touchDragging, setTouchDragging] = useState(false);
  const touchStateRef = useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    startX: number;
    startY: number;
    active: boolean;
    pill: HTMLElement | null;
  }>({
    timer: null,
    startX: 0,
    startY: 0,
    active: false,
    pill: null,
  });

  const cleanupTouchDrag = () => {
    const ts = touchStateRef.current;
    if (ts.timer) {
      clearTimeout(ts.timer);
      ts.timer = null;
    }
    if (ts.pill) {
      ts.pill.remove();
      ts.pill = null;
    }
    ts.active = false;
    setTouchDragging(false);
  };

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;

    const handleTouchMoveNative = (e: TouchEvent) => {
      const ts = touchStateRef.current;
      const touch = e.touches[0];
      if (!touch) return;

      if (!ts.active) {
        const dx = touch.clientX - ts.startX;
        const dy = touch.clientY - ts.startY;
        if (Math.hypot(dx, dy) > 8 && ts.timer) {
          clearTimeout(ts.timer);
          ts.timer = null;
        }
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }
      if (ts.pill) {
        ts.pill.style.transform = `translate3d(${touch.clientX}px, ${touch.clientY}px, 0) translate(-50%, -120%)`;
      }
      emitTaskDragMove(touch.clientX, touch.clientY);
    };

    el.addEventListener('touchmove', handleTouchMoveNative, { passive: false });
    return () => {
      el.removeEventListener('touchmove', handleTouchMoveNative);
    };
  }, []);

  useEffect(() => cleanupTouchDrag, []);

  return (
    <li
      ref={rowRef}
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(e) => {
        startDrag(task);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
        const ghost = createTaskDragGhost(task.title);
        e.dataTransfer.setDragImage(ghost, 24, 16);
        setTimeout(() => ghost.remove(), 0);
      }}
      onDragEnd={() => {
        if (!useTaskDragStore.getState().isDropping) {
          endDrag();
        }
      }}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        if (!touch) return;
        const ts = touchStateRef.current;
        ts.startX = touch.clientX;
        ts.startY = touch.clientY;
        ts.active = false;
        ts.timer = setTimeout(() => {
          ts.active = true;
          setTouchDragging(true);
          if (navigator.vibrate) navigator.vibrate(25);
          startDrag(task);
          const pill = createTouchDragPill(task.title);
          pill.style.transform = `translate3d(${touch.clientX}px, ${touch.clientY}px, 0) translate(-50%, -120%)`;
          ts.pill = pill;
          emitTaskDragMove(touch.clientX, touch.clientY);
        }, 180);
      }}
      onTouchEnd={(e) => {
        const ts = touchStateRef.current;
        if (!ts.active) {
          if (ts.timer) {
            clearTimeout(ts.timer);
            ts.timer = null;
          }
          return;
        }
        const touch = e.changedTouches[0];
        if (touch) {
          emitTaskDragDrop(touch.clientX, touch.clientY);
        } else {
          emitTaskDragCancel();
          endDrag();
        }
        cleanupTouchDrag();
      }}
      onTouchCancel={() => {
        if (touchStateRef.current.active) {
          emitTaskDragCancel();
          endDrag();
        }
        cleanupTouchDrag();
      }}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(task);
        }
      }}
      className={cn(
        'hover:bg-surface flex cursor-pointer select-none items-center justify-between gap-3 px-4 py-3.5 transition-colors md:px-5',
        isSelected && 'bg-nav-active/20 ring-link ring-1',
        touchDragging && 'scale-[0.98] opacity-50',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          className="shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            shape="circle"
            className="shrink-0"
            checked={true}
            onChange={() => onToggleDone(task)}
            aria-label={
              lang === 'fa' ? `علامت «${task.title}» به عنوان انجام‌نشده` : `Mark “${task.title}” as not done`
            }
          />
        </div>
        <div className="min-w-0 flex-1 text-left rtl:text-right">
          <p className="text-body text-ink-muted truncate font-medium line-through">{task.title}</p>
          {task.description ? (
            <p className="text-caption text-ink-muted mt-0.5 truncate">{task.description}</p>
          ) : null}
          <p className="text-caption text-ink-subtle mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{timeStr}</span>
            <span aria-hidden="true">·</span>
            <span className="text-link">{t('tasks.filterCompleted')}</span>
          </p>
        </div>
      </div>

      <div
        className="flex shrink-0 items-center"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu
          align="end"
          trigger={
            <IconButton icon="more" label={t('common.actions')} variant="ghost" className="h-8 w-8" />
          }
          items={[
            {
              key: 'open',
              label: t('viewDetails', 'Open details'),
              icon: 'folderOpen',
              onSelect: () => onOpen(task),
            },
            {
              key: 'edit',
              label: t('editTask', 'Edit task'),
              icon: 'edit',
              onSelect: () => onEdit(task),
            },
            {
              key: 'restore',
              label: lang === 'fa' ? 'بازگردانی وظیفه' : 'Restore task',
              icon: 'retry',
              onSelect: () => onToggleDone(task),
            },
            {
              key: 'delete',
              label: lang === 'fa' ? 'حذف وظیفه…' : 'Delete task…',
              icon: 'delete',
              destructive: true,
              onSelect: () => onDelete(task),
            },
          ]}
        />
      </div>
    </li>
  );
});

export function CompletedPage() {
  const { t, lang } = useT();
  const today = useToday();
  const todayDate = useMemo(() => new Date(), []);
  const todayLong = useMemo(() => formatEyebrowDate(todayDate, lang).toUpperCase(), [todayDate, lang]);
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [taskToDelete, setTaskToDelete] = useState<TaskDto | null>(null);

  const {
    items: tasks,
    isPending,
    isError,
    refetch,
  } = useTaskList({
    status: ['DONE'],
    pageSize: 150,
  });

  // Group tasks by completion day
  const groupedTasks = useMemo(() => {
    const groups: { dateKey: string; label: string; tasks: TaskDto[] }[] = [];
    const map = new Map<string, TaskDto[]>();

    for (const task of tasks) {
      const key = getCompletedDateKey(task);
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(task);
    }

    for (const [dateKey, groupTasks] of map.entries()) {
      const rel = relativeDay(dateKey, today, lang);
      let label: string;
      if (rel === (lang === 'fa' ? 'امروز' : 'Today')) {
        label = `${lang === 'fa' ? 'امروز' : 'Today'} · ${formatShort(dateKey, lang)}`;
      } else if (rel === (lang === 'fa' ? 'دیروز' : 'Yesterday')) {
        label = `${lang === 'fa' ? 'دیروز' : 'Yesterday'} · ${formatMid(dateKey, lang)}`;
      } else {
        label = formatMid(dateKey, lang);
      }
      groups.push({ dateKey, label, tasks: groupTasks });
    }

    return groups;
  }, [tasks, today, lang]);

  const toggleGroup = (dateKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  return (
    <PageContainer>
      <PageHeader
        eyebrow={todayLong}
        title={t('nav.completed')}
        subtitle={
          lang === 'fa'
            ? 'بررسی وظایف تکمیل‌شده، یا بازگردانی آن‌ها.'
            : 'Review completed tasks, or restore them to To Do.'
        }
      />

      <div className="mt-8">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle={t('tasks.details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          <div
            className={
              taskId
                ? 'grid grid-cols-1 items-start gap-8'
                : 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px]'
            }
          >
            {/* Main completed list */}
            <div className="flex min-w-0 flex-col gap-6">
              {isPending ? (
                <ListSkeleton rows={6} />
              ) : isError ? (
                <ErrorState onRetry={() => void refetch()} />
              ) : groupedTasks.length === 0 ? (
                <EmptyState
                  title={lang === 'fa' ? 'هنوز وظیفه تکمیل‌شده‌ای وجود ندارد.' : 'No completed tasks yet.'}
                >
                  {lang === 'fa'
                    ? 'وظایف انجام‌شده اینجا باقی می‌مانند تا بتوانید کارهای پایان‌یافته را بررسی کنید.'
                    : 'Completed tasks will stay here so you can review finished work.'}
                </EmptyState>
              ) : (
                groupedTasks.map((group) => {
                  const collapsed = !!collapsedGroups[group.dateKey];
                  return (
                    <div
                      key={group.dateKey}
                      className="border-line bg-surface/50 rounded-card overflow-hidden border"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.dateKey)}
                        className="hover:bg-surface-raised flex w-full items-center justify-between px-4 py-3 text-left rtl:text-right transition-colors"
                        aria-expanded={!collapsed}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            name={collapsed ? 'chevron-right' : 'chevron-down'}
                            size="sm"
                            className="text-ink-muted"
                          />
                          <span className="text-body text-ink font-medium">{group.label}</span>
                          <span className="text-meta text-ink-subtle ml-1 rtl:ml-0 rtl:mr-1 font-mono">
                            {lang === 'fa' ? toPersianDigits(group.tasks.length) : group.tasks.length}
                          </span>
                        </div>
                      </button>

                      {!collapsed && (
                        <ul className="border-line divide-line divide-y border-t">
                          {group.tasks.map((task) => (
                            <CompletedTaskRow
                              key={task.id}
                              task={task}
                              isSelected={task.id === taskId}
                              onOpen={open}
                              onToggleDone={actions.toggleDone}
                              onEdit={actions.edit}
                              onDelete={setTaskToDelete}
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop right aside (hidden when detail panel is open) */}
            {!taskId && (
              <div className="sticky top-20 hidden lg:block">
                <Card padding="lg" className="flex flex-col gap-3">
                  <h2 className="text-heading text-ink font-medium">
                    {lang === 'fa' ? 'بازگردانی وظیفه' : 'Restore a task'}
                  </h2>
                  <p className="text-body text-ink-muted leading-relaxed">
                    {lang === 'fa'
                      ? 'وظایف تکمیل‌شده اینجا می‌مانند. برای بازگردانی هر وظیفه به حالت در انتظار، دایره تکمیل کنار آن را بزنید.'
                      : 'Completed tasks stay here. Click the filled circle next to any task to move it back to To Do.'}
                  </p>
                </Card>
              </div>
            )}
          </div>
        </SplitLayout>
      </div>

      {taskToDelete && (
        <ConfirmDeleteDialog
          task={taskToDelete}
          open={!!taskToDelete}
          onClose={() => setTaskToDelete(null)}
          onConfirm={() => {
            actions.deleteTask(taskToDelete);
            setTaskToDelete(null);
          }}
        />
      )}
    </PageContainer>
  );
}
