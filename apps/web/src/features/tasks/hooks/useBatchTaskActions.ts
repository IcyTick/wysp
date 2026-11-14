import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { addDays, formatMedium, fromISO, localToday } from '@/shared/lib/dates';
import { useToast } from '@/shared/ui';
import { tasksApi } from '../api/tasks.api';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '../lib/display';
import { useOpenTask } from './useOpenTask';

export function useBatchTaskActions() {
  const toast = useToast();
  const qc = useQueryClient();
  const { taskId: openTaskId, close: closeOpenTask } = useOpenTask();
  const [isProcessing, setIsProcessing] = useState(false);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['tasks'] });
    void qc.invalidateQueries({ queryKey: ['projects'] });
  };

  const markDone = async (tasks: TaskDto[], done = true) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      await Promise.all(
        tasks.map((t) => (done ? tasksApi.complete(t.id) : tasksApi.restore(t.id))),
      );
      invalidate();
      toast.show({
        title: done
          ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} marked as done`
          : `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} marked as not done`,
        description: done ? 'Progress saved.' : 'Moved back to To Do.',
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(
              tasks.map((t) => (!done ? tasksApi.complete(t.id) : tasksApi.restore(t.id))),
            );
            invalidate();
          },
        },
      });
    } catch {
      toast.show({
        tone: 'error',
        title: 'Batch update failed',
        description: 'Could not update all selected tasks.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const postpone = async (tasks: TaskDto[], days = 1) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const today = localToday();
      const prevDates = tasks.map((t) => ({
        id: t.id,
        startDate: t.startDate,
        dueDate: t.dueDate,
      }));

      await Promise.all(
        tasks.map((t) => {
          const currentDue = t.dueDate || (t.startDate ? t.startDate : today);
          const nextDue = addDays(currentDue, days);
          const nextStart = t.startDate ? addDays(t.startDate, days) : undefined;
          return tasksApi.update(t.id, {
            dueDate: nextDue,
            ...(nextStart ? { startDate: nextStart } : {}),
          });
        }),
      );
      invalidate();
      const label = days === 1 ? '1 day' : days === 7 ? '1 week' : `${days} days`;
      toast.show({
        title: `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} postponed by ${label}`,
        description: `Due dates moved forward by ${label}.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(
              prevDates.map((p) =>
                tasksApi.update(p.id, {
                  dueDate: p.dueDate || null,
                  startDate: p.startDate || null,
                }),
              ),
            );
            invalidate();
          },
        },
      });
    } catch {
      toast.show({
        tone: 'error',
        title: 'Postpone failed',
        description: 'Could not postpone selected tasks.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const setStatus = async (tasks: TaskDto[], status: TaskStatus) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevStatuses = tasks.map((t) => ({ id: t.id, status: t.status }));
      await Promise.all(tasks.map((t) => tasksApi.update(t.id, { status })));
      invalidate();
      toast.show({
        title: `Status set to ${TASK_STATUS_LABEL[status]}`,
        description: `Updated ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(prevStatuses.map((p) => tasksApi.update(p.id, { status: p.status })));
            invalidate();
          },
        },
      });
    } catch {
      toast.show({ tone: 'error', title: 'Status update failed' });
    } finally {
      setIsProcessing(false);
    }
  };

  const setPriority = async (tasks: TaskDto[], priority: Priority) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevPriorities = tasks.map((t) => ({ id: t.id, priority: t.priority }));
      await Promise.all(tasks.map((t) => tasksApi.update(t.id, { priority })));
      invalidate();
      toast.show({
        title: `Priority set to ${PRIORITY_LABEL[priority]}`,
        description: `Updated ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(
              prevPriorities.map((p) => tasksApi.update(p.id, { priority: p.priority })),
            );
            invalidate();
          },
        },
      });
    } catch {
      toast.show({ tone: 'error', title: 'Priority update failed' });
    } finally {
      setIsProcessing(false);
    }
  };

  const moveToProject = async (
    tasks: TaskDto[],
    projectId: string | null,
    projectName?: string,
  ) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevProjects = tasks.map((t) => ({ id: t.id, projectId: t.projectId }));
      await Promise.all(tasks.map((t) => tasksApi.update(t.id, { projectId })));
      invalidate();
      const dest = projectName || 'Inbox';
      toast.show({
        title: `Moved to ${dest}`,
        description: `Moved ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} to ${dest}.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(
              prevProjects.map((p) => tasksApi.update(p.id, { projectId: p.projectId })),
            );
            invalidate();
          },
        },
      });
    } catch {
      toast.show({ tone: 'error', title: 'Move failed' });
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteTasks = async (tasks: TaskDto[], after?: () => void) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const ids = tasks.map((t) => t.id);
      await Promise.all(ids.map((id) => tasksApi.remove(id)));
      ids.forEach((id) => qc.removeQueries({ queryKey: ['tasks', 'detail', id] }));
      invalidate();
      const curParam = new URLSearchParams(window.location.search).get('task');
      if ((openTaskId && ids.includes(openTaskId)) || (curParam && ids.includes(curParam))) {
        closeOpenTask();
      }
      after?.();
      toast.show({
        title: `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} deleted`,
        description: 'Tasks moved to trash.',
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(ids.map((id) => tasksApi.undelete(id)));
            invalidate();
          },
        },
      });
    } catch {
      toast.show({ tone: 'error', title: 'Delete failed' });
    } finally {
      setIsProcessing(false);
    }
  };

  const moveToDate = async (tasks: TaskDto[], targetDate: string) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevDates = tasks.map((t) => ({
        id: t.id,
        startDate: t.startDate,
        dueDate: t.dueDate,
      }));

      await Promise.all(
        tasks.map((t) => {
          let input: { startDate?: string | null; dueDate?: string | null } = {};
          if (t.startDate && t.dueDate) {
            const startMs = fromISO(t.startDate).getTime();
            const dueMs = fromISO(t.dueDate).getTime();
            const diffDays = Math.max(0, Math.round((dueMs - startMs) / 86400000));
            const newDue = addDays(targetDate, diffDays);
            input = { startDate: targetDate, dueDate: newDue };
          } else if (t.startDate) {
            input = { startDate: targetDate };
          } else {
            input = { dueDate: targetDate };
          }
          return tasksApi.update(t.id, input);
        }),
      );
      invalidate();
      toast.show({
        title: `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} rescheduled`,
        description: `Moved to ${formatMedium(targetDate)}.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await Promise.all(
              prevDates.map((p) =>
                tasksApi.update(p.id, {
                  dueDate: p.dueDate || null,
                  startDate: p.startDate || null,
                }),
              ),
            );
            invalidate();
          },
        },
      });
    } catch {
      toast.show({
        tone: 'error',
        title: 'Reschedule failed',
        description: 'Could not move selected tasks.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    markDone,
    postpone,
    setStatus,
    setPriority,
    moveToProject,
    moveToDate,
    deleteTasks,
    isProcessing,
  };
}
