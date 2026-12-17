import { memo, useEffect, useRef, useState } from 'react';
import { PRIORITY, type Priority, type TaskDto } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { Checkbox, DropdownMenu, Icon, IconButton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import type { useTaskActions } from '../hooks/useTaskActions';
import {
  PRIORITY_COLOR,
  getPriorityLabel,
  getStatusLabel,
  isDone,
  isOverdue,
  metaParts,
  type RowContext,
} from '../lib/display';
import {
  createTaskDragGhost,
  createTouchDragPill,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '../lib/taskDrag';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

interface Props {
  task: TaskDto;
  today: string;
  context: RowContext;
  /** card = bordered surface (Today) · plain = divider rows (Tasks) */
  variant?: 'card' | 'plain';
  selected?: boolean;
  onOpen: (task: TaskDto) => void;
  actions: ReturnType<typeof useTaskActions>;
}

/** Task row for v0.2: title, description (optional), start-end date-time, status, drag-to-delete, and add/edit/delete/view actions. */
function TaskRowBase({
  task,
  today,
  context,
  variant = 'card',
  selected,
  onOpen,
  actions,
}: Props) {
  const { t, language } = useT();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const done = isDone(task);
  const overdue = isOverdue(task, today);
  const meta = metaParts(task, context, today, language).join(' · ');
  const tone = overdue ? 'text-amber' : 'text-ink-muted';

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
          'group/row flex cursor-pointer select-none items-center gap-3 transition-all',
          variant === 'card'
            ? 'bg-surface border-line rounded-card border px-4 py-3.5 md:px-5'
            : 'border-line rounded-lg border-b px-3 py-3.5 md:px-4',
          selected && variant === 'card' && 'border-focus ring-focus ring-1',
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
            checked={done}
            onChange={() => actions.toggleDone(task)}
            aria-label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
          />
        </div>
        <div className="rounded-chip min-w-0 flex-1 text-left rtl:text-right" aria-label={task.title}>
          <span
            data-testid="task-title"
            className={cn(
              'text-row block break-words',
              done ? 'text-ink-muted line-through' : 'text-ink',
            )}
          >
            {task.title}
          </span>
          {task.description ? (
            <span className="text-meta text-ink-muted mt-0.5 line-clamp-1 block">
              {task.description}
            </span>
          ) : null}
          {meta || overdue ? (
            <div className={cn('text-meta mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5', tone)}>
              {overdue ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="warning" size="sm" className="size-3.5 shrink-0" />
                  <span>{t('overdue', 'Overdue')}</span>
                  {meta ? <span aria-hidden="true">·</span> : null}
                </span>
              ) : null}
              {meta ? <span>{meta}</span> : null}
            </div>
          ) : null}
        </div>

        <div
          className="flex shrink-0 items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {variant === 'card' ? (
            <div className="text-caption w-24 shrink-0 text-right leading-5 rtl:text-left max-md:hidden">
              <p
                className={
                  done
                    ? 'text-link'
                    : task.status === 'IN_PROGRESS'
                      ? 'text-lavender'
                      : 'text-ink-muted'
                }
              >
                {getStatusLabel(task.status, language)}
              </p>
              {!done ? (
                <p className={PRIORITY_COLOR[task.priority]}>
                  {getPriorityLabel(task.priority, language)}
                </p>
              ) : null}
            </div>
          ) : !done ? (
            <Icon
              name="flag"
              size="sm"
              className={cn(PRIORITY_COLOR[task.priority], 'shrink-0 max-md:hidden')}
              label={`${getPriorityLabel(task.priority, language)} ${t('priority', 'priority')}`}
            />
          ) : null}

          <DropdownMenu
            trigger={
              <IconButton
                icon="more"
                label={`Actions for ${task.title}`}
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
                onSelect: () => actions.edit(task),
              },
              {
                key: 'done',
                label: done
                  ? language === 'fa'
                    ? 'علامت به عنوان انجام‌نشده'
                    : 'Mark as not done'
                  : language === 'fa'
                    ? 'علامت به عنوان انجام‌شده'
                    : 'Mark as done',
                icon: 'completed',
                onSelect: () => actions.toggleDone(task),
              },
              ...(PRIORITY as readonly Priority[]).map((priority) => ({
                key: `priority-${priority}`,
                label: `${t('priority', 'Priority')}: ${getPriorityLabel(priority, language)}`,
                icon: 'flag' as const,
                iconClassName: PRIORITY_COLOR[priority],
                selected: task.priority === priority,
                onSelect: () => actions.setPriority(task, priority),
              })),
              {
                key: 'delete',
                label: t('deleteTask', 'Delete task'),
                icon: 'delete',
                destructive: true,
                onSelect: () => setConfirmDelete(true),
              },
            ]}
          />
        </div>
      </div>
      <ConfirmDeleteDialog
        task={task}
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => actions.deleteTask(task)}
      />
    </li>
  );
}

export const TaskRow = memo(TaskRowBase, (prev, next) => {
  return (
    prev.task === next.task &&
    prev.selected === next.selected &&
    prev.variant === next.variant &&
    prev.context === next.context &&
    prev.today === next.today &&
    prev.onOpen === next.onOpen &&
    prev.actions === next.actions
  );
});
