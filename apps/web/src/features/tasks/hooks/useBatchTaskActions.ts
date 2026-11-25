import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Priority, TaskDto, TaskStatus } from '@wysp/shared';
import { addDays, formatMedium, fromISO, localToday, toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { useToast } from '@/shared/ui';
import { tasksApi } from '../api/tasks.api';
import { getPriorityLabel, getStatusLabel } from '../lib/display';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from '../lib/task-errors';
import { removeTaskFromCaches } from './queries';
import { useOpenTask } from './useOpenTask';

export function useBatchTaskActions() {
  const toast = useToast();
  const { lang } = useT();
  const qc = useQueryClient();
  const { taskId: openTaskId, close: closeOpenTask } = useOpenTask();
  const [isProcessing, setIsProcessing] = useState(false);

  const isFa = lang === 'fa';
  const undoLabel = isFa ? 'واگرد' : 'Undo';
  const countText = (n: number) =>
    isFa ? `${toPersianDigits(n)} وظیفه` : `${n} ${n === 1 ? 'task' : 'tasks'}`;

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['tasks'] });
    void qc.invalidateQueries({ queryKey: ['projects'] });
  };

  const showBatchError = (e: unknown, fallbackTitle: string, fallbackDesc?: string) => {
    invalidate();
    if (isTaskDeletedError(e) || isTaskStaleError(e)) {
      const copy = getTaskErrorCopy(e, lang);
      toast.show({ tone: 'error', title: copy.title, description: copy.message });
      return;
    }
    toast.show({ tone: 'error', title: fallbackTitle, description: fallbackDesc });
  };

  const markDone = async (tasks: TaskDto[], done = true) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const updated = await Promise.all(
        tasks.map((t) =>
          done
            ? tasksApi.complete(t.id, t.updatedAt)
            : tasksApi.restore(t.id, t.updatedAt),
        ),
      );
      invalidate();
      toast.show({
        title: done
          ? isFa
            ? `${countText(tasks.length)} تکمیل شد`
            : `${countText(tasks.length)} marked as done`
          : isFa
            ? `${countText(tasks.length)} به حالت در انتظار بازگشت`
            : `${countText(tasks.length)} marked as not done`,
        description: done
          ? isFa
            ? 'پیشرفت شما ذخیره شد.'
            : 'Progress saved.'
          : isFa
            ? 'به لیست در انتظار منتقل شد.'
            : 'Moved back to To Do.',
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                updated.map((t) =>
                  !done
                    ? tasksApi.complete(t.id, t.updatedAt)
                    : tasksApi.restore(t.id, t.updatedAt),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی تغییرات گروهی ناموفق بود' : 'Couldn’t undo batch update',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(
        e,
        isFa ? 'به‌روزرسانی گروهی ناموفق بود' : 'Batch update failed',
        isFa ? 'به‌روزرسانی همه وظایف انتخاب‌شده انجام نشد.' : 'Could not update all selected tasks.',
      );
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

      const updated = await Promise.all(
        tasks.map((t) => {
          const currentDue = t.dueDate || (t.startDate ? t.startDate : today);
          const nextDue = addDays(currentDue, days);
          const nextStart = t.startDate ? addDays(t.startDate, days) : undefined;
          return tasksApi.update(t.id, {
            dueDate: nextDue,
            ...(nextStart ? { startDate: nextStart } : {}),
            expectedUpdatedAt: t.updatedAt,
          });
        }),
      );
      invalidate();
      const label = isFa
        ? days === 1
          ? '۱ روز'
          : days === 7
            ? '۱ هفته'
            : `${toPersianDigits(days)} روز`
        : days === 1
          ? '1 day'
          : days === 7
            ? '1 week'
            : `${days} days`;
      toast.show({
        title: isFa
          ? `${countText(tasks.length)} به اندازه ${label} به تعویق افتاد`
          : `${countText(tasks.length)} postponed by ${label}`,
        description: isFa
          ? `تاریخ سررسید ${label} جابه‌جا شد.`
          : `Due dates moved forward by ${label}.`,
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                prevDates.map((p, i) =>
                  tasksApi.update(p.id, {
                    dueDate: p.dueDate || null,
                    startDate: p.startDate || null,
                    expectedUpdatedAt: updated[i]?.updatedAt,
                  }),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی تعویق ناموفق بود' : 'Couldn’t undo postpone',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(
        e,
        isFa ? 'به تعویق انداختن ناموفق بود' : 'Postpone failed',
        isFa ? 'جابه‌جایی تاریخ وظایف انتخاب‌شده انجام نشد.' : 'Could not postpone selected tasks.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const setStatus = async (tasks: TaskDto[], status: TaskStatus) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevStatuses = tasks.map((t) => ({ id: t.id, status: t.status }));
      const updated = await Promise.all(
        tasks.map((t) => tasksApi.update(t.id, { status, expectedUpdatedAt: t.updatedAt })),
      );
      invalidate();
      const statusLabel = getStatusLabel(status, lang);
      toast.show({
        title: isFa ? `وضعیت به «${statusLabel}» تغییر یافت` : `Status set to ${statusLabel}`,
        description: isFa
          ? `${countText(tasks.length)} به‌روزرسانی شد.`
          : `Updated ${countText(tasks.length)}.`,
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                prevStatuses.map((p, i) =>
                  tasksApi.update(p.id, {
                    status: p.status,
                    expectedUpdatedAt: updated[i]?.updatedAt,
                  }),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی تغییر وضعیت ناموفق بود' : 'Couldn’t undo status update',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(e, isFa ? 'تغییر وضعیت ناموفق بود' : 'Status update failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const setPriority = async (tasks: TaskDto[], priority: Priority) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const prevPriorities = tasks.map((t) => ({ id: t.id, priority: t.priority }));
      const updated = await Promise.all(
        tasks.map((t) => tasksApi.update(t.id, { priority, expectedUpdatedAt: t.updatedAt })),
      );
      invalidate();
      const priorityLabel = getPriorityLabel(priority, lang);
      toast.show({
        title: isFa
          ? `اولویت به «${priorityLabel}» تغییر یافت`
          : `Priority set to ${priorityLabel}`,
        description: isFa
          ? `${countText(tasks.length)} به‌روزرسانی شد.`
          : `Updated ${countText(tasks.length)}.`,
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                prevPriorities.map((p, i) =>
                  tasksApi.update(p.id, {
                    priority: p.priority,
                    expectedUpdatedAt: updated[i]?.updatedAt,
                  }),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی تغییر اولویت ناموفق بود' : 'Couldn’t undo priority update',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(e, isFa ? 'تغییر اولویت ناموفق بود' : 'Priority update failed');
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
      const updated = await Promise.all(
        tasks.map((t) => tasksApi.update(t.id, { projectId, expectedUpdatedAt: t.updatedAt })),
      );
      invalidate();
      const dest = projectName || (isFa ? 'صندوق ورودی' : 'Inbox');
      toast.show({
        title: isFa ? `به «${dest}» منتقل شد` : `Moved to ${dest}`,
        description: isFa
          ? `${countText(tasks.length)} به ${dest} منتقل شد.`
          : `Moved ${countText(tasks.length)} to ${dest}.`,
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                prevProjects.map((p, i) =>
                  tasksApi.update(p.id, {
                    projectId: p.projectId,
                    expectedUpdatedAt: updated[i]?.updatedAt,
                  }),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(err, isFa ? 'بازگردانی انتقال ناموفق بود' : 'Couldn’t undo move');
            }
          },
        },
      });
    } catch (e) {
      showBatchError(e, isFa ? 'انتقال ناموفق بود' : 'Move failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteTasks = async (tasks: TaskDto[], after?: () => void) => {
    if (!tasks.length) return;
    setIsProcessing(true);
    try {
      const ids = tasks.map((t) => t.id);
      await Promise.all(tasks.map((t) => tasksApi.remove(t.id, t.updatedAt)));
      ids.forEach((id) => removeTaskFromCaches(qc, id));
      invalidate();
      const curParam = new URLSearchParams(window.location.search).get('task');
      if ((openTaskId && ids.includes(openTaskId)) || (curParam && ids.includes(curParam))) {
        closeOpenTask();
      }
      after?.();
      toast.show({
        title: isFa ? `${countText(tasks.length)} حذف شد` : `${countText(tasks.length)} deleted`,
        description: isFa ? 'وظایف حذف شدند.' : 'Tasks removed.',
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(ids.map((id) => tasksApi.undelete(id)));
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی وظایف ناموفق بود' : 'Couldn’t restore tasks',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(e, isFa ? 'حذف گروهی ناموفق بود' : 'Delete failed');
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

      const updated = await Promise.all(
        tasks.map((t) => {
          let input: {
            startDate?: string | null;
            dueDate?: string | null;
            expectedUpdatedAt?: string;
          } = { expectedUpdatedAt: t.updatedAt };
          if (t.startDate && t.dueDate) {
            const startMs = fromISO(t.startDate).getTime();
            const dueMs = fromISO(t.dueDate).getTime();
            const diffDays = Math.max(0, Math.round((dueMs - startMs) / 86400000));
            const newDue = addDays(targetDate, diffDays);
            input = { ...input, startDate: targetDate, dueDate: newDue };
          } else if (t.startDate) {
            input = { ...input, startDate: targetDate };
          } else {
            input = { ...input, dueDate: targetDate };
          }
          return tasksApi.update(t.id, input);
        }),
      );
      invalidate();
      const targetFormatted = formatMedium(targetDate, lang);
      toast.show({
        title: isFa
          ? `زمان ${countText(tasks.length)} تغییر یافت`
          : `${countText(tasks.length)} rescheduled`,
        description: isFa ? `به ${targetFormatted} منتقل شد.` : `Moved to ${targetFormatted}.`,
        action: {
          label: undoLabel,
          onClick: async () => {
            try {
              await Promise.all(
                prevDates.map((p, i) =>
                  tasksApi.update(p.id, {
                    dueDate: p.dueDate || null,
                    startDate: p.startDate || null,
                    expectedUpdatedAt: updated[i]?.updatedAt,
                  }),
                ),
              );
              invalidate();
            } catch (err) {
              showBatchError(
                err,
                isFa ? 'بازگردانی تغییر زمان ناموفق بود' : 'Couldn’t undo reschedule',
              );
            }
          },
        },
      });
    } catch (e) {
      showBatchError(
        e,
        isFa ? 'تغییر زمان ناموفق بود' : 'Reschedule failed',
        isFa ? 'انتقال وظایف انتخاب‌شده انجام نشد.' : 'Could not move selected tasks.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return useMemo(
    () => ({
      markDone,
      postpone,
      setStatus,
      setPriority,
      moveToProject,
      moveToDate,
      deleteTasks,
      isProcessing,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isProcessing, lang],
  );
}
