import { memo, useState } from 'react';
import type { TaskDto } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { Button, Checkbox, DropdownMenu, Icon, IconButton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import type { useTaskActions } from '../hooks/useTaskActions';
import {
  getStatusLabel,
  isDone,
  isOverdue,
  metaParts,
  type RowContext,
} from '../lib/display';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

interface Props {
  task: TaskDto;
  today: string;
  context: RowContext;
  /** card = bordered surface (Today) · plain = divider rows (Upcoming) */
  variant?: 'card' | 'plain';
  selected?: boolean;
  onOpen: (task: TaskDto) => void;
  actions: ReturnType<typeof useTaskActions>;
}

/** Task row for v0.2: title, description (optional), start-end date-time, status, and add/edit/delete/view actions. */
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

  return (
    <li
      data-testid="task-row"
      data-task-id={task.id}
      data-status={task.status}
      className="list-none px-1"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(task)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(task);
          }
        }}
        className={cn(
          'group/row flex cursor-pointer select-none items-start gap-3 transition-all',
          variant === 'card'
            ? 'bg-surface border-line rounded-card border px-4 py-3.5 md:px-5'
            : 'border-line rounded-lg border-b px-3 py-3.5 md:px-4',
          selected && variant === 'card' && 'border-focus ring-focus ring-1',
        )}
      >
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            shape="circle"
            className="mt-0.5 shrink-0"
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
            <span className={cn('text-meta mt-1 block', tone)}>
              {overdue ? (
                <span className="mr-1 inline-flex items-center gap-1">
                  <Icon name="warning" size="sm" className="size-3.5" />
                  {t('overdue', 'Overdue')}
                  {meta ? ' · ' : ''}
                </span>
              ) : null}
              {meta}
            </span>
          ) : null}
        </div>

        <div
          className="flex shrink-0 items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {variant === 'card' ? (
            done ? (
              <Button
                variant="ghost"
                className="h-8 px-2 max-md:hidden"
                onClick={() => actions.toggleDone(task)}
              >
                {t('restore', 'Restore')}
              </Button>
            ) : (
              <div className="text-caption w-24 shrink-0 text-right rtl:text-left leading-5 max-md:hidden">
                <p className={task.status === 'IN_PROGRESS' ? 'text-lavender' : 'text-ink-muted'}>
                  {getStatusLabel(task.status, language)}
                </p>
              </div>
            )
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
