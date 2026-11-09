import { useState } from 'react';
import type { Priority, TaskDto } from '@wysp/shared';
import { PRIORITY } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { timeAgo } from '@/shared/lib/dates';
import { Button, Checkbox, DropdownMenu, Icon, IconButton } from '@/shared/ui';
import { useTaskAccess } from '@/features/groups/hooks/useWorkspaceRole';
import type { useTaskActions } from '../hooks/useTaskActions';
import {
  PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  isDone,
  isOverdue,
  metaParts,
  projectTone,
  type RowContext,
} from '../lib/display';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

interface Props {
  task: TaskDto;
  today: string;
  context: RowContext;
  /** card = bordered surface (Today) · plain = divider rows (Upcoming, Inbox) */
  variant?: 'card' | 'plain';
  selected?: boolean;
  onOpen: (task: TaskDto) => void;
  actions: ReturnType<typeof useTaskActions>;
}

/**
 * One row for every list, desktop and mobile. Layout differences are CSS only (right-hand status/priority
 * columns appear from 768px; the mobile Inbox shows "8 min ago · Unsorted"), business logic lives in useTaskActions.
 */
export function TaskRow({
  task,
  today,
  context,
  variant = 'card',
  selected,
  onOpen,
  actions,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const access = useTaskAccess(task);
  const done = isDone(task);
  const overdue = isOverdue(task, today);
  const meta = metaParts(task, context, today).join(' · ');
  const tone = overdue
    ? 'text-amber'
    : task.project
      ? projectTone[task.project.color]
      : 'text-ink-muted';

  return (
    <li
      data-testid="task-row"
      data-task-id={task.id}
      data-status={task.status}
      className="list-none"
    >
      <div
        className={cn(
          'flex items-start gap-3',
          variant === 'card'
            ? 'bg-surface border-line rounded-card border px-4 py-3.5'
            : 'border-line border-b py-4',
          selected && variant === 'card' && 'border-focus ring-focus ring-1',
        )}
      >
        <Checkbox
          shape="circle"
          className="mt-0.5"
          checked={done}
          disabled={!access.canChangeStatus}
          onChange={() => actions.toggleDone(task)}
          aria-label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
        />
        <button
          type="button"
          onClick={() => onOpen(task)}
          className="rounded-chip min-w-0 flex-1 text-left"
          aria-label={`Open ${task.title}`}
        >
          <span
            data-testid="task-title"
            className={cn(
              'text-row block break-words',
              done ? 'text-ink-muted line-through' : 'text-ink',
            )}
          >
            {task.title}
          </span>
          {context === 'inbox' && task.description ? (
            <span className="text-meta text-ink-muted mt-0.5 block">{task.description}</span>
          ) : null}
          <span className={cn('text-meta mt-1 block', tone)}>
            {overdue ? (
              <span className="mr-1 inline-flex items-center gap-1">
                <Icon name="warning" size="sm" className="size-3.5" />
                Overdue ·
              </span>
            ) : null}
            {context === 'inbox' ? (
              <>
                <span className="hidden md:inline">{meta}</span>
                <span className="md:hidden">
                  {timeAgo(task.createdAt)} · {task.project ? task.project.name : 'Unsorted'}
                </span>
              </>
            ) : (
              meta
            )}
          </span>
        </button>

        {variant === 'card' ? (
          done ? (
            <Button
              variant="ghost"
              className="h-8 px-2 max-md:hidden"
              onClick={() => actions.toggleDone(task)}
            >
              Restore
            </Button>
          ) : (
            <div className="text-caption w-24 shrink-0 text-right leading-5 max-md:hidden">
              <p className={task.status === 'IN_PROGRESS' ? 'text-lavender' : 'text-ink-muted'}>
                {TASK_STATUS_LABEL[task.status]}
              </p>
              <p className={task.priority === 'HIGH' ? 'text-lavender' : 'text-ink-muted'}>
                {PRIORITY_LABEL[task.priority]}
              </p>
            </div>
          )
        ) : task.priority === 'HIGH' && !done ? (
          <Icon
            name="flag"
            size="sm"
            className="text-lavender mt-1 shrink-0 max-md:hidden"
            label="High priority"
          />
        ) : null}

        <DropdownMenu
          trigger={
            <IconButton
              icon="more"
              label={`Actions for ${task.title}`}
              variant="ghost"
              tooltip={false}
              className="-my-1 -mr-2 size-9"
            />
          }
          items={[
            {
              key: 'open',
              label: 'Open details',
              icon: 'folderOpen',
              onSelect: () => onOpen(task),
            },
            {
              key: 'edit',
              label: 'Edit task',
              icon: 'edit',
              disabled: !access.canEdit,
              onSelect: () => actions.edit(task),
            },
            {
              key: 'done',
              label: done ? 'Mark as not done' : 'Mark as done',
              icon: 'completed',
              disabled: !access.canChangeStatus,
              onSelect: () => actions.toggleDone(task),
            },
            ...(PRIORITY as readonly Priority[]).map((p) => ({
              key: `p-${p}`,
              label: `Priority: ${PRIORITY_LABEL[p]}`,
              icon: 'flag' as const,
              selected: task.priority === p,
              disabled: !access.canEdit,
              onSelect: () => actions.setPriority(task, p),
            })),
            {
              key: 'delete',
              label: 'Delete task…',
              icon: 'delete',
              destructive: true,
              disabled: !access.canDelete,
              onSelect: () => setConfirmDelete(true),
            },
          ]}
        />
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
