import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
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

const reason = (e: unknown) => (e instanceof ApiError ? e.message : 'Please try again.');

/**
 * Row/panel actions for v0.2: add/edit/delete/status only, with Undo unavailable.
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
          (openTaskId === taskId ||
            new URLSearchParams(window.location.search).get('task') === taskId)
        ) {
          closeOpenTask();
        }
        toast.show({ tone: 'error', title: copy.title, description: copy.message });
        return;
      }
      toast.show({ tone: 'error', title: fallbackTitle, description: reason(e) });
    },
    [toast, lang, qc, openTaskId, closeOpenTask],
  );

  const toggleDone = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'status' | 'updatedAt'>) => {
      const done = task.status !== 'DONE';
      setDone.mutate(
        { id: task.id, done, expectedUpdatedAt: task.updatedAt },
        {
          onSuccess: () =>
            toast.show({
              title: done
                ? lang === 'fa'
                  ? `«${task.title}» تکمیل شد`
                  : `${task.title} completed`
                : lang === 'fa'
                  ? `«${task.title}» بازگردانی شد`
                  : `${task.title} restored`,
              description: done
                ? lang === 'fa'
                  ? 'تغییرات ذخیره شد.'
                  : 'Progress saved.'
                : lang === 'fa'
                  ? 'به حالت در انتظار بازگشت.'
                  : 'Moved back to To Do.',
            }),
          onError: fail(done ? 'Couldn’t complete the task' : 'Couldn’t restore the task', task.id),
        },
      );
    },
    [setDone, toast, fail, lang],
  );

  const setStatus = useCallback(
    (task: Pick<TaskDto, 'id' | 'updatedAt'>, status: TaskStatus) =>
      update.mutate(
        { id: task.id, input: { status, expectedUpdatedAt: task.updatedAt } },
        { onError: fail('Couldn’t change the status', task.id) },
      ),
    [update, fail],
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

  const deleteTask = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'updatedAt'>, after?: () => void) =>
      remove.mutate(
        { id: task.id, expectedUpdatedAt: task.updatedAt },
        {
          onSuccess: () => {
            const curParam = new URLSearchParams(window.location.search).get('task');
            if (openTaskId === task.id || curParam === task.id) {
              closeOpenTask();
            }
            after?.();
            toast.show({
              title: lang === 'fa' ? 'وظیفه حذف شد' : 'Task deleted',
              description:
                lang === 'fa' ? `وظیفه «${task.title}» حذف شد.` : `${task.title} was removed.`,
              action: {
                label: undoLabel,
                onClick: () =>
                  undelete.mutate(task.id, {
                    onError: fail(
                      lang === 'fa' ? 'بازگردانی وظیفه ناموفق بود' : 'Couldn’t restore the task',
                      task.id,
                    ),
                  }),
              },
            });
          },
          onError: fail('Couldn’t delete the task', task.id),
        },
      ),
    [remove, openTaskId, closeOpenTask, toast, fail, lang, undoLabel, undelete],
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

  const isBusy = setDone.isPending || update.isPending || remove.isPending;

  return useMemo(
    () => ({
      toggleDone,
      setPriority,
      setStatus,
      deleteTask,
      edit,
      busy: isBusy,
    }),
    [toggleDone, setPriority, setStatus, deleteTask, edit, isBusy],
  );
}
