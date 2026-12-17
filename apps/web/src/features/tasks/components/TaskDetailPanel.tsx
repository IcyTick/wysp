import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { PRIORITY, TASK_STATUS, type Priority, type TaskStatus } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { formatMedium, toPersianDigits } from '@/shared/lib/dates';
import { Button, Card, ErrorState, IconButton, SegmentedControl, Skeleton, useToast } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import {
  invalidateTaskLists,
  removeTaskFromCaches,
  subscribeLocalTaskUpdates,
  taskKeys,
  useTask,
} from '../hooks/queries';
import { useTaskActions } from '../hooks/useTaskActions';
import { getPriorityLabel, getStatusLabel, isDone, PRIORITY_COLOR } from '../lib/display';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from '../lib/task-errors';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

/** The 400px panel (≥1280) / bottom sheet (below): task details, status, and priority controls. */
export function TaskDetailPanel({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { t, language } = useT();
  const location = useLocation();
  const qc = useQueryClient();
  const toast = useToast();
  const actions = useTaskActions();
  const [confirm, setConfirm] = useState(false);

  const stateExpectedUpdatedAt = (location.state as { expectedUpdatedAt?: string } | null)
    ?.expectedUpdatedAt;
  const [localUpdatedAt, setLocalUpdatedAt] = useState<string | null>(null);
  const [staleDetected, setStaleDetected] = useState(false);
  const loadedRef = useRef<{ id: string; updatedAt: string } | null>(null);
  const handledInvalidRef = useRef(false);

  const effectiveExpectedUpdatedAt = localUpdatedAt ?? stateExpectedUpdatedAt;
  const { data: task, isPending, isFetching, isError, error, refetch } = useTask(
    taskId,
    effectiveExpectedUpdatedAt,
  );

  useEffect(() => {
    loadedRef.current = null;
    handledInvalidRef.current = false;
    setLocalUpdatedAt(null);
    setStaleDetected(false);
  }, [taskId, stateExpectedUpdatedAt]);

  useEffect(
    () =>
      subscribeLocalTaskUpdates((updated) => {
        if (updated.id === taskId) {
          loadedRef.current = { id: updated.id, updatedAt: updated.updatedAt };
          setLocalUpdatedAt(updated.updatedAt);
        }
      }),
    [taskId],
  );

  const versionMismatch = Boolean(
    task && effectiveExpectedUpdatedAt && task.updatedAt !== effectiveExpectedUpdatedAt,
  );
  const invalidError = isError && (isTaskDeletedError(error) || isTaskStaleError(error));
  const isBlocked = invalidError || staleDetected || versionMismatch;

  useEffect(() => {
    if (!task || isBlocked) return;
    if (
      loadedRef.current &&
      loadedRef.current.id === task.id &&
      loadedRef.current.updatedAt !== task.updatedAt &&
      localUpdatedAt !== task.updatedAt
    ) {
      setStaleDetected(true);
      return;
    }
    loadedRef.current = { id: task.id, updatedAt: task.updatedAt };
  }, [task, isBlocked, localUpdatedAt]);

  useEffect(() => {
    if (!isBlocked || handledInvalidRef.current) return;
    handledInvalidRef.current = true;

    if (isError && isTaskDeletedError(error)) {
      removeTaskFromCaches(qc, taskId);
      invalidateTaskLists(qc);
      const copy = getTaskErrorCopy(error, language);
      toast.show({ tone: 'error', title: copy.title, description: copy.message });
    } else {
      void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      invalidateTaskLists(qc);
      const staleCopy = isError
        ? getTaskErrorCopy(error, language)
        : {
            title: language === 'fa' ? 'نسخه قدیمی وظیفه' : 'Outdated task version',
            message:
              language === 'fa'
                ? 'این وظیفه ویرایش شده است. امکان نمایش یا دسترسی به نسخه قبلی وجود ندارد.'
                : 'This task was edited to a newer version. Previous versions cannot be viewed or accessed.',
          };
      toast.show({ tone: 'error', title: staleCopy.title, description: staleCopy.message });
    }
    onClose();
  }, [isBlocked, isError, error, qc, taskId, language, toast, onClose]);

  const awaitingInitialVerify = !loadedRef.current && (isPending || isFetching);

  if (awaitingInitialVerify || isBlocked) {
    return (
      <Card padding="lg" aria-busy="true" data-testid="detail-loading">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-7 w-4/5" />
        <Skeleton className="mt-6 h-16 w-full" />
      </Card>
    );
  }

  if (isError || !task) {
    const copy = getTaskErrorCopy(error, language);
    return (
      <ErrorState
        title={copy.title}
        message={copy.message}
        onRetry={() => void refetch()}
        action={<Button onClick={onClose}>{t('close', 'Close')}</Button>}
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
        <p className="text-caption text-link uppercase tracking-[0.04em]">
          {t('taskDetails', 'Task details')}
        </p>
        <IconButton
          icon="close"
          label={t('closeDetails', 'Close details')}
          variant="ghost"
          tooltip={false}
          className="-mr-2 rtl:-mr-0 rtl:-ml-2 size-9 max-xl:hidden"
          onClick={onClose}
        />
      </div>
      <h2 className={cn('text-title break-words font-normal', done && 'text-ink-muted line-through')}>
        {task.title}
      </h2>
      {task.description ? (
        <p className="text-body text-ink-muted whitespace-pre-wrap">{task.description}</p>
      ) : null}

      <dl className="text-body divide-line border-line divide-y border-y">
        {task.startDate ? (
          <Row label={t('start', 'Start')}>
            {`${formatMedium(task.startDate, language)}${task.startTime ? ` · ${language === 'fa' ? toPersianDigits(task.startTime) : task.startTime}` : ''}`}
          </Row>
        ) : null}
        <Row label={language === 'fa' ? 'پایان' : 'End'}>
          {task.dueDate ? (
            `${formatMedium(task.dueDate, language)}${task.dueTime ? ` · ${language === 'fa' ? toPersianDigits(task.dueTime) : task.dueTime}` : ''}`
          ) : (
            <span className="text-ink-muted">{t('noDate', 'No date')}</span>
          )}
        </Row>
        <Row label={t('status', 'Status')}>
          <SegmentedControl
            compact
            label="Status"
            value={task.status}
            onChange={(s: TaskStatus) =>
              s === 'DONE' && !done ? actions.toggleDone(task) : actions.setStatus(task, s)
            }
            options={TASK_STATUS.map((s) => ({ value: s, label: getStatusLabel(s, language) }))}
          />
        </Row>
        <Row label={t('priority', 'Priority')}>
          <SegmentedControl
            compact
            label={t('priority', 'Priority')}
            value={task.priority}
            onChange={(priority: Priority) => actions.setPriority(task, priority)}
            options={PRIORITY.map((priority) => ({
              value: priority,
              label: getPriorityLabel(priority, language),
            }))}
          />
        </Row>
      </dl>

      <div className="flex gap-3">
        <Button className="flex-1" leadingIcon="edit" onClick={() => actions.edit(task)}>
          {t('editTask', 'Edit task')}
        </Button>
        <Button variant="danger" leadingIcon="delete" onClick={() => setConfirm(true)}>
          {t('delete', 'Delete')}
        </Button>
      </div>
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
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-ink-muted shrink-0">{label}</dt>
      <dd className="min-w-0 text-right rtl:text-left">{children}</dd>
    </div>
  );
}
