import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { addDays, formatMedium, fromISO } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { useToast } from '@/shared/ui';
import { verifyTaskAccess } from '../lib/task-access';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from '../lib/task-errors';
import {
  invalidateTaskLists,
  removeTaskFromCaches,
  taskKeys,
  useDeleteTask,
  useSetDone,
  useUndeleteTask,
  useUpdateTask,
} from './queries';
import { useOpenTask } from './useOpenTask';

const reason = (e: unknown, lang: string) =>
  e instanceof ApiError
    ? e.message
    : lang === 'fa'
      ? 'لطفاً دوباره تلاش کنید.'
      : 'Please try again.';

/**
 * Every row/panel/menu action in one place: calls the API, shows the success toast with Undo (or the
 * error toast), and lets the cache refresh. UI components never talk to the API directly.
 */
export function useTaskActions() {
  const toast = useToast();
  const nav = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { lang } = useT();
  const { taskId: openTaskId, close: closeOpenTask } = useOpenTask();
  const setDone = useSetDone();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();

  const undoLabel = lang === 'fa' ? 'واگرد' : 'Undo';

  const fail = useCallback(
    (fallbackTitle: string, taskId?: string) => (e: unknown) => {
      if (isTaskDeletedError(e) || isTaskStaleError(e)) {
        const copy = getTaskErrorCopy(e, lang);
        if (taskId) {
          if (isTaskDeletedError(e)) {
            removeTaskFromCaches(qc, taskId);
          } else {
            void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
          }
          invalidateTaskLists(qc);
        }
        if (
          isTaskDeletedError(e) &&
          taskId &&
          (openTaskId === taskId || new URLSearchParams(window.location.search).get('task') === taskId)
        ) {
          closeOpenTask();
        }
        toast.show({ tone: 'error', title: copy.title, description: copy.message });
        return;
      }
      toast.show({ tone: 'error', title: fallbackTitle, description: reason(e, lang) });
    },
    [toast, lang, qc, openTaskId, closeOpenTask],
  );

  const toggleDone = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'status' | 'updatedAt'>) => {
      const done = task.status !== 'DONE';
      const isFa = lang === 'fa';
      setDone.mutate(
        { id: task.id, done, expectedUpdatedAt: task.updatedAt },
        {
          onSuccess: (updated) =>
            toast.show({
              title: done
                ? isFa
                  ? `«${task.title}» تکمیل شد`
                  : `${task.title} completed`
                : isFa
                  ? `«${task.title}» بازگردانی شد`
                  : `${task.title} restored`,
              description: done
                ? isFa
                  ? 'پیشرفت شما ذخیره شد.'
                  : 'A little progress, saved.'
                : isFa
                  ? 'به حالت در انتظار بازگشت.'
                  : 'Moved back to To Do.',
              action: {
                label: undoLabel,
                onClick: () =>
                  setDone.mutate(
                    { id: task.id, done: !done, expectedUpdatedAt: updated.updatedAt },
                    {
                      onError: fail(
                        isFa ? 'بازگردانی تغییر وضعیت ناموفق بود' : 'Couldn’t undo',
                        task.id,
                      ),
                    },
                  ),
              },
            }),
          onError: fail(
            done
              ? isFa
                ? 'تکمیل وظیفه ناموفق بود'
                : 'Couldn’t complete the task'
              : isFa
                ? 'بازگردانی وظیفه ناموفق بود'
                : 'Couldn’t restore the task',
            task.id,
          ),
        },
      );
    },
    [setDone, toast, fail, lang, undoLabel],
  );

  const setPriority = useCallback(
    (task: Pick<TaskDto, 'id' | 'updatedAt'>, priority: Priority) =>
      update.mutate(
        { id: task.id, input: { priority, expectedUpdatedAt: task.updatedAt } },
        {
          onError: fail(
            lang === 'fa' ? 'تغییر اولویت ناموفق بود' : 'Couldn’t change the priority',
            task.id,
          ),
        },
      ),
    [update, fail, lang],
  );

  const setStatus = useCallback(
    (task: Pick<TaskDto, 'id' | 'updatedAt'>, status: TaskStatus) =>
      update.mutate(
        { id: task.id, input: { status, expectedUpdatedAt: task.updatedAt } },
        {
          onError: fail(
            lang === 'fa' ? 'تغییر وضعیت ناموفق بود' : 'Couldn’t change the status',
            task.id,
          ),
        },
      ),
    [update, fail, lang],
  );

  const deleteTask = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'updatedAt'>, after?: () => void) => {
      const isFa = lang === 'fa';
      return remove.mutate(
        { id: task.id, expectedUpdatedAt: task.updatedAt },
        {
          onSuccess: () => {
            const curParam = new URLSearchParams(window.location.search).get('task');
            if (openTaskId === task.id || curParam === task.id) {
              closeOpenTask();
            }
            after?.();
            toast.show({
              title: isFa ? 'وظیفه حذف شد' : 'Task deleted',
              description: isFa ? `وظیفه «${task.title}» حذف شد.` : `${task.title} was removed.`,
              action: {
                label: undoLabel,
                onClick: () =>
                  undelete.mutate(task.id, {
                    onError: fail(
                      isFa ? 'بازگردانی وظیفه ناموفق بود' : 'Couldn’t restore the task',
                      task.id,
                    ),
                  }),
              },
            });
          },
          onError: fail(isFa ? 'حذف وظیفه ناموفق بود' : 'Couldn’t delete the task', task.id),
        },
      );
    },
    [remove, openTaskId, closeOpenTask, toast, undelete, fail, lang, undoLabel],
  );

  const edit = useCallback(
    async (task: Pick<TaskDto, 'id' | 'updatedAt'>) => {
      const verified = await verifyTaskAccess({
        qc,
        taskId: task.id,
        expectedUpdatedAt: task.updatedAt,
        lang,
        toast,
        onDeleted: () => {
          const curParam = new URLSearchParams(window.location.search).get('task');
          if (openTaskId === task.id || curParam === task.id) {
            closeOpenTask();
          }
        },
      });
      if (!verified) return;

      const currentFrom = encodeURIComponent(location.pathname + location.search);
      nav(`/tasks/${verified.id}/edit?from=${currentFrom}`, {
        state: { expectedUpdatedAt: verified.updatedAt },
      });
    },
    [qc, lang, toast, openTaskId, closeOpenTask, nav, location.pathname, location.search],
  );

  const rescheduleTask = useCallback(
    (
      task: Pick<TaskDto, 'id' | 'title' | 'startDate' | 'dueDate' | 'updatedAt'>,
      targetDate: string,
    ) => {
      const isFa = lang === 'fa';
      let input: { startDate?: string | null; dueDate?: string | null; expectedUpdatedAt?: string } =
        { expectedUpdatedAt: task.updatedAt };
      if (task.startDate && task.dueDate) {
        const startMs = fromISO(task.startDate).getTime();
        const dueMs = fromISO(task.dueDate).getTime();
        const diffDays = Math.max(0, Math.round((dueMs - startMs) / 86400000));
        const newDue = addDays(targetDate, diffDays);
        input = { ...input, startDate: targetDate, dueDate: newDue };
      } else if (task.startDate) {
        input = { ...input, startDate: targetDate };
      } else {
        input = { ...input, dueDate: targetDate };
      }
      const prevStartDate = task.startDate;
      const prevDueDate = task.dueDate;
      const targetFormatted = formatMedium(targetDate, lang);
      update.mutate(
        { id: task.id, input },
        {
          onSuccess: (updated) =>
            toast.show({
              title: isFa ? 'زمان وظیفه تغییر یافت' : 'Task rescheduled',
              description: isFa
                ? `«${task.title}» به ${targetFormatted} منتقل شد.`
                : `${task.title} moved to ${targetFormatted}.`,
              action: {
                label: undoLabel,
                onClick: () =>
                  update.mutate(
                    {
                      id: task.id,
                      input: {
                        startDate: prevStartDate,
                        dueDate: prevDueDate,
                        expectedUpdatedAt: updated.updatedAt,
                      },
                    },
                    {
                      onError: fail(
                        isFa ? 'بازگردانی تغییر زمان ناموفق بود' : 'Couldn’t undo reschedule',
                        task.id,
                      ),
                    },
                  ),
              },
            }),
          onError: fail(isFa ? 'تغییر زمان وظیفه ناموفق بود' : 'Couldn’t reschedule task', task.id),
        },
      );
    },
    [update, toast, fail, lang, undoLabel],
  );

  const isBusy = setDone.isPending || update.isPending || remove.isPending;

  return useMemo(
    () => ({
      toggleDone,
      setPriority,
      setStatus,
      deleteTask,
      rescheduleTask,
      edit,
      busy: isBusy,
    }),
    [toggleDone, setPriority, setStatus, deleteTask, rescheduleTask, edit, isBusy],
  );
}
