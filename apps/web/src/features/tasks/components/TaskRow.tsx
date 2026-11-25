import { memo, useEffect, useRef, useState } from 'react';
import type { Priority, TaskDto } from '@wysp/shared';
import { PRIORITY } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { timeAgo } from '@/shared/lib/dates';
import { useLongPress } from '@/shared/hooks/useLongPress';
import { Checkbox, DropdownMenu, Icon, IconButton } from '@/shared/ui';
import { useTaskAccess } from '@/features/groups/hooks/useWorkspaceRole';
import { useT } from '@/shared/lib/i18n';
import type { useTaskActions } from '../hooks/useTaskActions';
import {
  PRIORITY_COLOR,
  getPriorityLabel,
  getStatusLabel,
  isDone,
  isOverdue,
  metaParts,
  projectTone,
  type RowContext,
} from '../lib/display';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import {
  createTaskDragGhost,
  createTouchDragPill,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '../lib/taskDrag';

interface Props {
  task: TaskDto;
  today: string;
  context: RowContext;
  /** card = bordered surface (Today) · plain = divider rows (Upcoming, Inbox) */
  variant?: 'card' | 'plain';
  selected?: boolean;
  onOpen: (task: TaskDto) => void;
  actions: ReturnType<typeof useTaskActions>;
  isBatchSelected?: boolean;
  onToggleBatchSelect?: (task: TaskDto) => void;
  onStartBatchSelect?: (task: TaskDto) => void;
  selectionMode?: boolean;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent, task: TaskDto) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  isDragging?: boolean;
}

/**
 * One row for every list, desktop and mobile. Layout differences are CSS only (right-hand status/priority
 * columns appear from 768px; the mobile Inbox shows "8 min ago · Unsorted"), business logic lives in useTaskActions.
 */
function TaskRowBase({
  task,
  today,
  context,
  variant = 'card',
  selected,
  onOpen,
  actions,
  isBatchSelected = false,
  onToggleBatchSelect,
  onStartBatchSelect,
  selectionMode = false,
  draggable = true,
  onDragStart,
  onDragEnd,
  isDragging = false,
}: Props) {
  const { t, language } = useT();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isLocalDragging, setIsLocalDragging] = useState(false);
  const rowElementRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const access = useTaskAccess(task);
  const isRowDragging = isLocalDragging || isDragging;
  const done = isDone(task);
  const overdue = isOverdue(task, today);
  const meta = metaParts(task, context, today, language).join(' · ');
  const tone = overdue
    ? 'text-amber'
    : task.project
      ? projectTone[task.project.color]
      : 'text-ink-muted';

  const handleStartSelect = () => {
    if (onStartBatchSelect) {
      onStartBatchSelect(task);
    } else if (onToggleBatchSelect) {
      onToggleBatchSelect(task);
    }
  };

  const longPress = useLongPress({
    threshold: 1000,
    moveTolerance: 10,
    disabled: !onToggleBatchSelect,
    onLongPress: handleStartSelect,
    onClick: () => {
      if (isDraggingRef.current) return;
      if (selectionMode) {
        onToggleBatchSelect?.(task);
      } else {
        onOpen(task);
      }
    },
  });

  const touchStateRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    pill: HTMLElement | null;
    isDragging: boolean;
    timer: ReturnType<typeof setTimeout> | null;
    selectionTimer: ReturnType<typeof setTimeout> | null;
    didMove: boolean;
  }>({
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pill: null,
    isDragging: false,
    timer: null,
    selectionTimer: null,
    didMove: false,
  });

  // Non-passive native listener prevents viewport scroll during touch dragging
  useEffect(() => {
    const el = rowElementRef.current;
    if (!el) return;

    const onNativeTouchMove = (e: TouchEvent) => {
      if (touchStateRef.current.isDragging) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
      if (touchStateRef.current.timer) clearTimeout(touchStateRef.current.timer);
      if (touchStateRef.current.selectionTimer) clearTimeout(touchStateRef.current.selectionTimer);
      if (touchStateRef.current.pill) touchStateRef.current.pill.remove();
    };
  }, []);

  return (
    <li
      data-testid="task-row"
      data-task-id={task.id}
      data-status={task.status}
      className={cn('list-none px-1', isRowDragging && 'opacity-40')}
    >
      <div
        ref={rowElementRef}
        role="button"
        tabIndex={0}
        aria-selected={isBatchSelected}
        draggable={draggable}
        onDragStart={(e) => {
          if (!draggable) return;
          const target = e.target as HTMLElement;
          if (target.closest('button, [role=menu], input, a')) {
            e.preventDefault();
            return;
          }
          isDraggingRef.current = true;
          setIsLocalDragging(true);
          const ghost = createTaskDragGhost(task.title);
          e.dataTransfer.setDragImage(ghost, 20, 16);
          setTimeout(() => {
            if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
          }, 0);
          e.dataTransfer.setData('text/plain', task.id);
          e.dataTransfer.setData(
            'application/json',
            JSON.stringify({ id: task.id, title: task.title }),
          );
          e.dataTransfer.effectAllowed = 'move';
          useTaskDragStore.getState().startDrag(task);
          onDragStart?.(e, task);
        }}
        onDragEnd={(e) => {
          setIsLocalDragging(false);
          if (!useTaskDragStore.getState().isDropping) {
            useTaskDragStore.getState().endDrag();
          }
          onDragEnd?.(e);
          setTimeout(() => {
            isDraggingRef.current = false;
          }, 100);
        }}
        onTouchStart={(e) => {
          if (!draggable) return;
          const target = e.target as HTMLElement;
          if (target.closest('button, [role=menu], input, a, [role=checkbox]')) return;

          const touch = e.touches[0];
          if (!touch) return;
          const startX = touch.clientX;
          const startY = touch.clientY;

          if (touchStateRef.current.timer) clearTimeout(touchStateRef.current.timer);
          if (touchStateRef.current.selectionTimer)
            clearTimeout(touchStateRef.current.selectionTimer);

          touchStateRef.current = {
            startX,
            startY,
            lastX: startX,
            lastY: startY,
            pill: null,
            isDragging: false,
            didMove: false,
            timer: setTimeout(() => {
              const state = touchStateRef.current;
              state.isDragging = true;
              isDraggingRef.current = true;
              setIsLocalDragging(true);

              try {
                if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                  navigator.vibrate(25);
                }
              } catch {
                // Ignore vibration errors if not supported or allowed
              }

              const pill = createTouchDragPill(task.title);
              pill.style.transform = `translate3d(${startX - 30}px, ${startY - 40}px, 0)`;
              state.pill = pill;
              useTaskDragStore.getState().startDrag(task);
              emitTaskDragMove(startX, startY);
            }, 260),
            selectionTimer: setTimeout(() => {
              const state = touchStateRef.current;
              if (!state.didMove && state.isDragging) {
                if (state.pill) {
                  state.pill.remove();
                  state.pill = null;
                }
                state.isDragging = false;
                setIsLocalDragging(false);
                useTaskDragStore.getState().endDrag();
                emitTaskDragCancel();

                try {
                  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                    navigator.vibrate([40, 40, 40]);
                  }
                } catch {
                  // Ignore vibration errors if not supported or allowed
                }

                handleStartSelect();
              }
            }, 850),
          };
        }}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (!touch) return;
          const state = touchStateRef.current;
          state.lastX = touch.clientX;
          state.lastY = touch.clientY;

          const dist = Math.hypot(touch.clientX - state.startX, touch.clientY - state.startY);
          if (dist > 8) {
            state.didMove = true;
            if (state.timer && !state.isDragging) {
              clearTimeout(state.timer);
              state.timer = null;
            }
            if (state.selectionTimer) {
              clearTimeout(state.selectionTimer);
              state.selectionTimer = null;
            }
          }

          if (state.isDragging) {
            if (state.pill) {
              state.pill.style.transform = `translate3d(${touch.clientX - 30}px, ${touch.clientY - 40}px, 0)`;
            }
            emitTaskDragMove(touch.clientX, touch.clientY);
          }
        }}
        onTouchEnd={(e) => {
          const state = touchStateRef.current;
          if (state.timer) clearTimeout(state.timer);
          if (state.selectionTimer) clearTimeout(state.selectionTimer);

          if (state.isDragging) {
            if (state.pill) {
              state.pill.remove();
              state.pill = null;
            }
            state.isDragging = false;
            setIsLocalDragging(false);
            const endTouch = e.changedTouches[0];
            const endX = endTouch ? endTouch.clientX : state.lastX;
            const endY = endTouch ? endTouch.clientY : state.lastY;
            emitTaskDragDrop(endX, endY);
            setTimeout(() => {
              isDraggingRef.current = false;
            }, 100);
          }
        }}
        onTouchCancel={() => {
          const state = touchStateRef.current;
          if (state.timer) clearTimeout(state.timer);
          if (state.selectionTimer) clearTimeout(state.selectionTimer);
          if (state.isDragging) {
            if (state.pill) {
              state.pill.remove();
              state.pill = null;
            }
            state.isDragging = false;
            setIsLocalDragging(false);
            useTaskDragStore.getState().endDrag();
            emitTaskDragCancel();
            setTimeout(() => {
              isDraggingRef.current = false;
            }, 100);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (selectionMode) {
              onToggleBatchSelect?.(task);
            } else {
              onOpen(task);
            }
          }
        }}
        onPointerDown={longPress.onPointerDown}
        onPointerMove={longPress.onPointerMove}
        onPointerUp={longPress.onPointerUp}
        onPointerCancel={longPress.onPointerCancel}
        onContextMenu={longPress.onContextMenu}
        onClick={longPress.onClick}
        className={cn(
          'group/row flex cursor-pointer touch-pan-y select-none items-center gap-3 transition-all',
          draggable && 'cursor-grab active:cursor-grabbing',
          isDragging && 'border-primary ring-primary scale-[0.98] border-dashed ring-1',
          variant === 'card'
            ? 'bg-surface border-line rounded-card border px-4 py-3.5 md:px-5'
            : 'border-line rounded-lg border-b px-3 py-3.5 md:px-4',
          isBatchSelected &&
            variant === 'card' &&
            'bg-primary/10 border-primary ring-primary/40 shadow-sm ring-1',
          isBatchSelected &&
            variant === 'plain' &&
            'bg-primary/10 border-primary/40 ring-primary/20 rounded-lg ring-1',
          selected && !isBatchSelected && variant === 'card' && 'border-focus ring-focus ring-1',
          longPress.isPressing && 'scale-[0.99] transition-transform duration-200',
        )}
      >
        <div
          onPointerDown={(e) => {
            if (!selectionMode) e.stopPropagation();
          }}
          onClick={(e) => {
            if (!selectionMode) {
              e.stopPropagation();
            }
          }}
        >
          <Checkbox
            shape="circle"
            className={cn('shrink-0', selectionMode && 'pointer-events-none')}
            checked={done}
            disabled={!access.canChangeStatus}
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
            <span className={cn('text-meta mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5', tone)}>
              {overdue ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="warning" size="sm" className="size-3.5" />
                  {t('overdue', 'Overdue')}
                  {meta ? ' ·' : ''}
                </span>
              ) : null}
              {context === 'inbox' ? (
                <>
                  <span className="hidden md:inline">{meta}</span>
                  <span className="md:hidden">
                    {timeAgo(task.createdAt, undefined, language)} ·{' '}
                    {task.project ? task.project.name : language === 'fa' ? 'دسته‌بندی‌نشده' : 'Unsorted'}
                  </span>
                </>
              ) : (
                <span>{meta}</span>
              )}
            </span>
          ) : null}
        </div>

        <div
          className="flex shrink-0 items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {variant === 'card' ? (
            <div className="text-caption w-24 shrink-0 text-right rtl:text-left leading-5 max-md:hidden">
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
                <p className={PRIORITY_COLOR[task.priority]}>{getPriorityLabel(task.priority, language)}</p>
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
              ...(onToggleBatchSelect
                ? [
                    {
                      key: 'select',
                      label: isBatchSelected
                        ? language === 'fa'
                          ? 'لغو انتخاب'
                          : 'Deselect task'
                        : language === 'fa'
                          ? 'انتخاب'
                          : 'Select task',
                      icon: 'check' as const,
                      onSelect: () => onToggleBatchSelect(task),
                    },
                  ]
                : []),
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
                disabled: !access.canEdit,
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
                disabled: !access.canChangeStatus,
                onSelect: () => actions.toggleDone(task),
              },
              ...(PRIORITY as readonly Priority[]).map((p) => ({
                key: `p-${p}`,
                label: `${t('priority', 'Priority')}: ${getPriorityLabel(p, language)}`,
                icon: 'flag' as const,
                iconClassName: PRIORITY_COLOR[p],
                selected: task.priority === p,
                disabled: !access.canEdit,
                onSelect: () => actions.setPriority(task, p),
              })),
              {
                key: 'delete',
                label: t('deleteTask', 'Delete task'),
                icon: 'delete',
                destructive: true,
                disabled: !access.canDelete,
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
    prev.isBatchSelected === next.isBatchSelected &&
    prev.selectionMode === next.selectionMode &&
    prev.isDragging === next.isDragging &&
    prev.draggable === next.draggable &&
    prev.variant === next.variant &&
    prev.context === next.context &&
    prev.today === next.today &&
    prev.onOpen === next.onOpen &&
    prev.onToggleBatchSelect === next.onToggleBatchSelect &&
    prev.onStartBatchSelect === next.onStartBatchSelect &&
    prev.onDragStart === next.onDragStart &&
    prev.onDragEnd === next.onDragEnd &&
    prev.actions === next.actions
  );
});
