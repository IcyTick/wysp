import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PRIORITY, TASK_STATUS, type Priority, type TaskStatus } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { formatMedium, toPersianDigits } from '@/shared/lib/dates';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  IconButton,
  SegmentedControl,
  Skeleton,
} from '@/shared/ui';
import { useTaskAccess } from '@/features/groups/hooks/useWorkspaceRole';
import { useT } from '@/shared/lib/i18n';
import { subscribeLocalTaskUpdates, useTask } from '../hooks/queries';
import { useTaskActions } from '../hooks/useTaskActions';
import {
  PRIORITY_COLOR,
  getPriorityLabel,
  getStatusLabel,
  isDone,
  projectTone,
} from '../lib/display';
import { getTaskErrorCopy, isTaskDeletedError } from '../lib/task-errors';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { SubtaskList } from './SubtaskList';

/** The 400px panel (≥1280) / bottom sheet (below): same component, same controls. */
export function TaskDetailPanel({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { data: task, isPending, isError, error, refetch } = useTask(taskId);
  const actions = useTaskActions();
  const { t, language } = useT();
  const location = useLocation();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [staleDetected, setStaleDetected] = useState(false);
  const loadedRef = useRef<{ id: string; updatedAt: string } | null>(null);
  const localUpdatedAtRef = useRef<string | null>(null);
  const access = useTaskAccess({ groupId: task?.groupId, assigneeId: task?.assigneeId });

  const expectedUpdatedAt = (location.state as { expectedUpdatedAt?: string } | null)
    ?.expectedUpdatedAt;

  useEffect(() => {
    loadedRef.current = null;
    localUpdatedAtRef.current = null;
    setStaleDetected(false);
  }, [taskId]);

  useEffect(
    () =>
      subscribeLocalTaskUpdates((updated) => {
        if (updated.id === taskId) {
          localUpdatedAtRef.current = updated.updatedAt;
          loadedRef.current = { id: updated.id, updatedAt: updated.updatedAt };
        }
      }),
    [taskId],
  );

  useEffect(() => {
    if (!task) return;
    if (
      expectedUpdatedAt &&
      expectedUpdatedAt !== task.updatedAt &&
      localUpdatedAtRef.current !== task.updatedAt
    ) {
      setStaleDetected(true);
      return;
    }
    if (
      loadedRef.current &&
      loadedRef.current.id === task.id &&
      loadedRef.current.updatedAt !== task.updatedAt &&
      localUpdatedAtRef.current !== task.updatedAt
    ) {
      setStaleDetected(true);
      return;
    }
    loadedRef.current = { id: task.id, updatedAt: task.updatedAt };
  }, [task, expectedUpdatedAt]);

  if (isPending) {
    return (
      <Card padding="lg" aria-busy="true" data-testid="detail-loading">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-7 w-4/5" />
        <Skeleton className="mt-6 h-16 w-full" />
      </Card>
    );
  }
  if (isError || !task) {
    const gone = isTaskDeletedError(error);
    const copy = getTaskErrorCopy(error, language);
    return (
      <ErrorState
        title={copy.title}
        message={copy.message}
        onRetry={gone ? undefined : () => void refetch()}
        action={
          gone ? (
            <Button onClick={onClose} data-testid="close-deleted-detail">
              {t('close', 'Close')}
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (staleDetected) {
    return (
      <ErrorState
        title={language === 'fa' ? 'نسخه قدیمی وظیفه' : 'Outdated task version'}
        message={
          language === 'fa'
            ? 'این وظیفه ویرایش شده است. امکان مشاهده یا انجام عملیات روی نسخه قبلی وجود ندارد.'
            : 'This task was edited to a newer version. Previous versions cannot be viewed or modified.'
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="primary"
              onClick={() => {
                loadedRef.current = null;
                localUpdatedAtRef.current = null;
                setStaleDetected(false);
                nav(location.pathname + location.search, { replace: true, state: null });
                void refetch();
              }}
              data-testid="load-latest-detail"
            >
              {language === 'fa' ? 'بارگذاری آخرین نسخه' : 'Load latest version'}
            </Button>
            <Button onClick={onClose}>{t('close', 'Close')}</Button>
          </div>
        }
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
        <p className="text-caption text-link uppercase tracking-[0.04em]">{t('taskDetails', 'Task details')}</p>
        <IconButton
          icon="close"
          label={t('closeDetails', 'Close details')}
          variant="ghost"
          tooltip={false}
          className="-mr-2 rtl:-mr-0 rtl:-ml-2 size-9 max-xl:hidden"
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
        <Row label={t('project', 'Project')}>
          <span className={task.project ? projectTone[task.project.color] : 'text-ink-muted'}>
            {task.project ? `• ${task.project.name}` : t('inbox', 'Inbox')}
            {task.project?.status === 'ARCHIVED' ? (language === 'fa' ? ' (بایگانی‌شده)' : ' (archived)') : ''}
          </span>
        </Row>
        {task.startDate ? (
          <Row label={t('start', 'Start')}>
            {`${formatMedium(task.startDate, language)}${task.startTime ? ` · ${language === 'fa' ? toPersianDigits(task.startTime) : task.startTime}` : ''}`}
          </Row>
        ) : null}
        <Row label={t('due', 'Due')}>
          {task.dueDate ? (
            `${formatMedium(task.dueDate, language)}${task.dueTime ? ` · ${language === 'fa' ? toPersianDigits(task.dueTime) : task.dueTime}` : ''}`
          ) : (
            <span className="text-ink-muted">{t('noDate', 'No date')}</span>
          )}
        </Row>
        <Row label={t('status', 'Status')}>
          {access.canChangeStatus ? (
            <SegmentedControl
              compact
              label="Status"
              value={task.status}
              onChange={(s: TaskStatus) =>
                s === 'DONE' && !done ? actions.toggleDone(task) : actions.setStatus(task, s)
              }
              options={TASK_STATUS.map((s) => ({ value: s, label: getStatusLabel(s, language) }))}
            />
          ) : (
            <span>{getStatusLabel(task.status, language)}</span>
          )}
        </Row>
        <Row label={t('priority', 'Priority')}>
          {access.canEdit ? (
            <SegmentedControl
              compact
              label="Priority"
              value={task.priority}
              onChange={(p: Priority) => actions.setPriority(task, p)}
              options={PRIORITY.map((p) => ({
                value: p,
                label: getPriorityLabel(p, language),
              }))}
            />
          ) : (
            <span className={PRIORITY_COLOR[task.priority]}>{getPriorityLabel(task.priority, language)}</span>
          )}
        </Row>
        {task.category ? <Row label={t('category', 'Category')}>{task.category}</Row> : null}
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
            {t('editTask', 'Edit task')}
          </Button>
          <Button variant="danger" leadingIcon="delete" onClick={() => setConfirm(true)}>
            {t('delete', 'Delete')}
          </Button>
        </div>
      ) : (
        <p className="text-meta text-ink-muted">
          {access.canChangeStatus
            ? language === 'fa'
              ? 'می‌توانید وضعیت و مراحل کوچک کارهای واگذار شده به خود را تغییر دهید.'
              : 'You can update the status and tick small steps on tasks assigned to you.'
            : language === 'fa'
              ? 'تنها فرد مسئول یا مدیر گروه می‌تواند این کار را تغییر دهد.'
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
      <dd className="m-0 text-right rtl:text-left">{children}</dd>
    </div>
  );
}
