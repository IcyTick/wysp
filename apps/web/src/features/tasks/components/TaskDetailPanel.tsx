import { useEffect, useState } from 'react';
import { PRIORITY, TASK_STATUS, type Priority, type TaskStatus } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { formatMedium } from '@/shared/lib/dates';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  IconButton,
  SegmentedControl,
  Skeleton,
} from '@/shared/ui';
import { ApiError } from '@/shared/api/client';
import { useTaskAccess } from '@/features/groups/hooks/useWorkspaceRole';
import { useTask } from '../hooks/queries';
import { useTaskActions } from '../hooks/useTaskActions';
import {
  PRIORITY_COLOR,
  PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  isDone,
  projectTone,
} from '../lib/display';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { SubtaskList } from './SubtaskList';

/** The 400px panel (≥1280) / bottom sheet (below): same component, same controls. */
export function TaskDetailPanel({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { data: task, isPending, isError, error, refetch } = useTask(taskId);
  const actions = useTaskActions();
  const [confirm, setConfirm] = useState(false);
  const access = useTaskAccess({ groupId: task?.groupId, assigneeId: task?.assigneeId });

  useEffect(() => {
    if (isError) {
      const gone = error instanceof ApiError && error.status === 404;
      if (gone) {
        onClose();
      }
    }
  }, [isError, error, onClose]);

  if (isPending) {
    return (
      <Card padding="lg" aria-busy="true" data-testid="detail-loading">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-7 w-4/5" />
        <Skeleton className="mt-6 h-16 w-full" />
      </Card>
    );
  }
  if (isError) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <ErrorState
        title={gone ? 'This task is gone.' : 'Couldn’t load this task.'}
        message={gone ? 'It may have been deleted.' : undefined}
        onRetry={gone ? onClose : () => void refetch()}
      />
    );
  }

  const done = isDone(task);
  return (
    <Card
      padding="lg"
      data-testid="task-detail"
      className="in-[dialog]:border-0 in-[dialog]:bg-transparent in-[dialog]:p-0 flex flex-col gap-5"
    >
      <div className="in-[dialog]:hidden flex items-center justify-between">
        <p className="text-caption text-link uppercase tracking-[0.04em]">Task details</p>
        <IconButton
          icon="close"
          label="Close details"
          variant="ghost"
          tooltip={false}
          className="-mr-2 size-9 max-xl:hidden"
          onClick={onClose}
        />
      </div>
      <h2
        className={cn('text-title break-words font-normal', done && 'text-ink-muted line-through')}
      >
        {task.title}
      </h2>
      {task.description ? (
        <p className="text-body text-ink-muted whitespace-pre-wrap">{task.description}</p>
      ) : null}

      <dl className="text-body divide-line border-line divide-y border-y">
        <Row label="Project">
          <span className={task.project ? projectTone[task.project.color] : 'text-ink-muted'}>
            {task.project ? `• ${task.project.name}` : 'Inbox'}
            {task.project?.status === 'ARCHIVED' ? ' (archived)' : ''}
          </span>
        </Row>
        {task.startDate ? (
          <Row label="Start">
            {`${formatMedium(task.startDate)}${task.startTime ? ` · ${task.startTime}` : ''}`}
          </Row>
        ) : null}
        <Row label="Due">
          {task.dueDate ? (
            `${formatMedium(task.dueDate)}${task.dueTime ? ` · ${task.dueTime}` : ''}`
          ) : (
            <span className="text-ink-muted">No date</span>
          )}
        </Row>
        <Row label="Status">
          {access.canChangeStatus ? (
            <SegmentedControl
              compact
              label="Status"
              value={task.status}
              onChange={(s: TaskStatus) =>
                s === 'DONE' && !done ? actions.toggleDone(task) : actions.setStatus(task, s)
              }
              options={TASK_STATUS.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] }))}
            />
          ) : (
            <span>{TASK_STATUS_LABEL[task.status]}</span>
          )}
        </Row>
        <Row label="Priority">
          {access.canEdit ? (
            <SegmentedControl
              compact
              label="Priority"
              value={task.priority}
              onChange={(p: Priority) => actions.setPriority(task, p)}
              options={PRIORITY.map((p) => ({
                value: p,
                label: PRIORITY_LABEL[p],
              }))}
            />
          ) : (
            <span className={PRIORITY_COLOR[task.priority]}>{PRIORITY_LABEL[task.priority]}</span>
          )}
        </Row>
        {task.category ? <Row label="Category">{task.category}</Row> : null}
      </dl>

      {task.tags.length ? (
        <div className="flex flex-wrap gap-2">
          {task.tags.map((t) => (
            <Badge key={t.id} variant="primary" icon="tag">
              {t.name}
            </Badge>
          ))}
        </div>
      ) : null}

      <SubtaskList task={task} canEdit={access.canEdit} canTick={access.canTickSubtasks} />

      {access.canEdit ? (
        <div className="flex gap-3">
          <Button className="flex-1" leadingIcon="edit" onClick={() => actions.edit(task)}>
            Edit task
          </Button>
          <Button variant="danger" leadingIcon="delete" onClick={() => setConfirm(true)}>
            Delete
          </Button>
        </div>
      ) : (
        <p className="text-meta text-ink-muted">
          {access.canChangeStatus
            ? 'You can update the status and tick small steps on tasks assigned to you.'
            : 'Only the assignee or a group admin can change this task.'}
        </p>
      )}
      <ConfirmDeleteDialog
        task={task}
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          actions.deleteTask(task, onClose);
        }}
      />
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="m-0 text-right">{children}</dd>
    </div>
  );
}
