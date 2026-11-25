import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { TaskDto } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import {
  Card,
  Checkbox,
  DropdownMenu,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
} from '@/shared/ui';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { useT } from '@/shared/lib/i18n';
import { ConfirmDeleteDialog } from '@/features/tasks/components/ConfirmDeleteDialog';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { TaskSection } from '@/features/tasks/components/TaskSection';
import { useTaskList } from '@/features/tasks/hooks/queries';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { formatTimestampTime, getStatusLabel, taskDateText } from '@/features/tasks/lib/display';
import { formatDayGroupLabel, getLocalDateKey } from '@/features/tasks/lib/grouping';
import {
  createTaskDragGhost,
  createTouchDragPill,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '@/features/tasks/lib/taskDrag';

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
  const timeStr = formatTimestampTime(task.completedAt ?? task.updatedAt, lang);
  const dateSpan = taskDateText(task, lang);
  const completedLabel = timeStr
    ? lang === 'fa'
      ? `تکمیل در ${timeStr}`
      : `Completed at ${timeStr}`
    : getStatusLabel('DONE', lang);

  const rowRef = useRef<HTMLDivElement>(null);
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
      data-testid="task-row"
      data-task-id={task.id}
      data-status={task.status}
      className="list-none px-1"
    >
      <div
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
          'group/row bg-surface border-line rounded-card flex cursor-pointer select-none items-center gap-3 border px-4 py-3.5 transition-all md:px-5',
          isSelected && 'border-focus ring-focus ring-1',
          touchDragging && 'scale-[0.98] opacity-50',
        )}
      >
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
              lang === 'fa'
                ? `علامت «${task.title}» به عنوان انجام‌نشده`
                : `Mark “${task.title}” as not done`
            }
          />
        </div>

        <div className="rounded-chip min-w-0 flex-1 text-left rtl:text-right" aria-label={task.title}>
          <span className="text-row text-ink-muted block break-words line-through">
            {task.title}
          </span>
          {task.description ? (
            <span className="text-meta text-ink-muted mt-0.5 line-clamp-1 block">
              {task.description}
            </span>
          ) : null}
          <div className="text-meta text-ink-muted mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>{completedLabel}</span>
            {dateSpan ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{dateSpan}</span>
              </>
            ) : null}
          </div>
        </div>

        <div
          className="flex shrink-0 items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-caption w-24 shrink-0 text-right rtl:text-left leading-5 max-md:hidden">
            <p className="text-link">{getStatusLabel('DONE', lang)}</p>
          </div>

          <DropdownMenu
            align="end"
            trigger={
              <IconButton
                icon="more"
                label={t('common.actions')}
                variant="ghost"
                tooltip={false}
                className="-my-1 -mr-2 rtl:-mr-0 rtl:-ml-2 size-9"
              />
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
      </div>
    </li>
  );
});

export function CompletedPage() {
  const { t, lang } = useT();
  const today = useToday();
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();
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
    const map = new Map<string, TaskDto[]>();
    for (const task of tasks) {
      const key = getLocalDateKey(task.completedAt ?? task.updatedAt) ?? today;
      const arr = map.get(key) ?? [];
      arr.push(task);
      map.set(key, arr);
    }

    return [...map.entries()].map(([dateKey, groupTasks]) => ({
      dateKey,
      label: formatDayGroupLabel(dateKey, today, lang),
      tasks: groupTasks,
    }));
  }, [tasks, today, lang]);

  return (
    <PageContainer>
      <PageHeader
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
            <div className="min-w-0">
              {isPending ? (
                <ListSkeleton rows={6} />
              ) : isError ? (
                <ErrorState onRetry={() => void refetch()} />
              ) : groupedTasks.length === 0 ? (
                <EmptyState
                  title={
                    lang === 'fa' ? 'هنوز وظیفه تکمیل‌شده‌ای وجود ندارد.' : 'No completed tasks yet.'
                  }
                >
                  {lang === 'fa'
                    ? 'وظایف انجام‌شده اینجا باقی می‌مانند تا بتوانید کارهای پایان‌یافته را بررسی کنید.'
                    : 'Completed tasks will stay here so you can review finished work.'}
                </EmptyState>
              ) : (
                groupedTasks.map((group) => (
                  <TaskSection
                    key={group.dateKey}
                    testId="completed-group"
                    title={group.label}
                    count={group.tasks.length}
                  >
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
                  </TaskSection>
                ))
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
