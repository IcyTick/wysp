import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { addDays, formatMedium, fromISO } from '@/shared/lib/dates';
import { useToast } from '@/shared/ui';
import { useDeleteTask, useSetDone, useUndeleteTask, useUpdateTask } from './queries';
import { useOpenTask } from './useOpenTask';

const reason = (e: unknown) => (e instanceof ApiError ? e.message : 'Please try again.');

/**
 * Every row/panel/menu action in one place: calls the API, shows the success toast with Undo (or the
 * error toast), and lets the cache refresh. UI components never talk to the API directly.
 */
export function useTaskActions() {
  const toast = useToast();
  const nav = useNavigate();
  const { taskId: openTaskId, close: closeOpenTask } = useOpenTask();
  const setDone = useSetDone();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();

  const fail = useCallback(
    (title: string) => (e: unknown) => toast.show({ tone: 'error', title, description: reason(e) }),
    [toast],
  );

  const toggleDone = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'status'>) => {
      const done = task.status !== 'DONE';
      setDone.mutate(
        { id: task.id, done },
        {
          onSuccess: () =>
            toast.show({
              title: done ? `${task.title} completed` : `${task.title} restored`,
              description: done ? 'A little progress, saved.' : 'Moved back to To Do.',
              action: {
                label: 'Undo',
                onClick: () =>
                  setDone.mutate({ id: task.id, done: !done }, { onError: fail('Couldn’t undo') }),
              },
            }),
          onError: fail(done ? 'Couldn’t complete the task' : 'Couldn’t restore the task'),
        },
      );
    },
    [setDone, toast, fail],
  );

  const setPriority = useCallback(
    (task: Pick<TaskDto, 'id'>, priority: Priority) =>
      update.mutate(
        { id: task.id, input: { priority } },
        { onError: fail('Couldn’t change the priority') },
      ),
    [update, fail],
  );

  const setStatus = useCallback(
    (task: Pick<TaskDto, 'id'>, status: TaskStatus) =>
      update.mutate(
        { id: task.id, input: { status } },
        { onError: fail('Couldn’t change the status') },
      ),
    [update, fail],
  );

  const deleteTask = useCallback(
    (task: Pick<TaskDto, 'id' | 'title'>, after?: () => void) =>
      remove.mutate(task.id, {
        onSuccess: () => {
          const curParam = new URLSearchParams(window.location.search).get('task');
          if (openTaskId === task.id || curParam === task.id) {
            closeOpenTask();
          }
          after?.();
          toast.show({
            title: 'Task deleted',
            description: `${task.title} was removed.`,
            action: {
              label: 'Undo',
              onClick: () =>
                undelete.mutate(task.id, { onError: fail('Couldn’t restore the task') }),
            },
          });
        },
        onError: fail('Couldn’t delete the task'),
      }),
    [remove, openTaskId, closeOpenTask, toast, undelete, fail],
  );

  const edit = useCallback((task: Pick<TaskDto, 'id'>) => nav(`/tasks/${task.id}/edit`), [nav]);

  const rescheduleTask = useCallback(
    (task: Pick<TaskDto, 'id' | 'title' | 'startDate' | 'dueDate'>, targetDate: string) => {
      let input: { startDate?: string | null; dueDate?: string | null } = {};
      if (task.startDate && task.dueDate) {
        const startMs = fromISO(task.startDate).getTime();
        const dueMs = fromISO(task.dueDate).getTime();
        const diffDays = Math.max(0, Math.round((dueMs - startMs) / 86400000));
        const newDue = addDays(targetDate, diffDays);
        input = { startDate: targetDate, dueDate: newDue };
      } else if (task.startDate) {
        input = { startDate: targetDate };
      } else {
        input = { dueDate: targetDate };
      }
      const prevStartDate = task.startDate;
      const prevDueDate = task.dueDate;
      update.mutate(
        { id: task.id, input },
        {
          onSuccess: () =>
            toast.show({
              title: 'Task rescheduled',
              description: `${task.title} moved to ${formatMedium(targetDate)}.`,
              action: {
                label: 'Undo',
                onClick: () =>
                  update.mutate({
                    id: task.id,
                    input: { startDate: prevStartDate, dueDate: prevDueDate },
                  }),
              },
            }),
          onError: fail('Couldn’t reschedule task'),
        },
      );
    },
    [update, toast, fail],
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
