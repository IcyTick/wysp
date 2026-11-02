import { useNavigate } from 'react-router';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { useToast } from '@/shared/ui';
import { useDeleteTask, useSetDone, useUndeleteTask, useUpdateTask } from './queries';

const reason = (e: unknown) => (e instanceof ApiError ? e.message : 'Please try again.');

/**
 * Every row/panel/menu action in one place: calls the API, shows the success toast with Undo (or the
 * error toast), and lets the cache refresh. UI components never talk to the API directly.
 */
export function useTaskActions() {
  const toast = useToast();
  const nav = useNavigate();
  const setDone = useSetDone();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();

  const fail = (title: string) => (e: unknown) =>
    toast.show({ tone: 'error', title, description: reason(e) });

  const toggleDone = (task: Pick<TaskDto, 'id' | 'title' | 'status'>) => {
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
  };

  const setPriority = (task: Pick<TaskDto, 'id'>, priority: Priority) =>
    update.mutate(
      { id: task.id, input: { priority } },
      { onError: fail('Couldn’t change the priority') },
    );

  const setStatus = (task: Pick<TaskDto, 'id'>, status: TaskStatus) =>
    update.mutate(
      { id: task.id, input: { status } },
      { onError: fail('Couldn’t change the status') },
    );

  const deleteTask = (task: Pick<TaskDto, 'id' | 'title'>, after?: () => void) =>
    remove.mutate(task.id, {
      onSuccess: () => {
        after?.();
        toast.show({
          title: 'Task deleted',
          description: `${task.title} was removed.`,
          action: {
            label: 'Undo',
            onClick: () => undelete.mutate(task.id, { onError: fail('Couldn’t restore the task') }),
          },
        });
      },
      onError: fail('Couldn’t delete the task'),
    });

  const edit = (task: Pick<TaskDto, 'id'>) => nav(`/tasks/${task.id}/edit`);

  return {
    toggleDone,
    setPriority,
    setStatus,
    deleteTask,
    edit,
    busy: setDone.isPending || update.isPending || remove.isPending,
  };
}
