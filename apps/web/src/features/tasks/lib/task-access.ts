import type { QueryClient } from '@tanstack/react-query';
import type { TaskDto } from '@wysp/shared';
import type { Language } from '@/shared/lib/i18n';
import { tasksApi } from '../api/tasks.api';
import {
  invalidateTaskLists,
  removeTaskFromCaches,
  syncTaskInCaches,
  taskKeys,
} from '../hooks/queries';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from './task-errors';

interface ToastApi {
  show: (opts: { tone?: 'error' | 'info' | 'success'; title: string; description?: string }) => void;
}

/**
 * Verifies a task is active and matches `expectedUpdatedAt` before redirecting/opening it.
 * Blocks navigation, cleans stale/deleted caches, and displays a localized error toast if not.
 */
export async function verifyTaskAccess({
  qc,
  taskId,
  expectedUpdatedAt,
  lang,
  toast,
  onDeleted,
}: {
  qc: QueryClient;
  taskId: string;
  expectedUpdatedAt?: string;
  lang: Language;
  toast: ToastApi;
  onDeleted?: () => void;
}): Promise<TaskDto | null> {
  try {
    const latest = await tasksApi.get(taskId, expectedUpdatedAt);
    if (expectedUpdatedAt && latest.updatedAt !== expectedUpdatedAt) {
      void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      invalidateTaskLists(qc);
      toast.show({
        tone: 'error',
        title: lang === 'fa' ? 'نسخه قدیمی وظیفه' : 'Outdated task version',
        description:
          lang === 'fa'
            ? 'این وظیفه قبلاً ویرایش شده است. امکان دسترسی یا انتقال به نسخه قبلی وجود ندارد.'
            : 'This task has been edited to a newer version. Redirecting to a previous version is not allowed.',
      });
      return null;
    }
    syncTaskInCaches(qc, latest);
    return latest;
  } catch (error) {
    if (isTaskDeletedError(error)) {
      removeTaskFromCaches(qc, taskId);
      invalidateTaskLists(qc);
      onDeleted?.();
    } else if (isTaskStaleError(error)) {
      void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      invalidateTaskLists(qc);
    }
    const copy = getTaskErrorCopy(error, lang);
    toast.show({ tone: 'error', title: copy.title, description: copy.message });
    return null;
  }
}
