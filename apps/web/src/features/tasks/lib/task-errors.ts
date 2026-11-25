import { ApiError } from '../../../shared/api/errors.ts';
import type { Language } from '../../../shared/lib/i18n.ts';

export type TaskAccessIssue = 'deleted' | 'stale' | 'not_found' | 'other';

export function classifyTaskError(error: unknown): TaskAccessIssue {
  if (error instanceof ApiError) {
    if (error.code === 'TASK_DELETED') return 'deleted';
    if (error.code === 'STALE_TASK' || error.status === 409) return 'stale';
    if (error.status === 404) return 'not_found';
  }
  return 'other';
}

export function isTaskDeletedError(error: unknown): boolean {
  const kind = classifyTaskError(error);
  return kind === 'deleted' || kind === 'not_found';
}

export function isTaskStaleError(error: unknown): boolean {
  return classifyTaskError(error) === 'stale';
}

export function hasTaskParam(url: string, taskId?: string): boolean {
  const qIndex = url.indexOf('?');
  if (qIndex === -1) return false;
  const sp = new URLSearchParams(url.slice(qIndex + 1));
  const val = sp.get('task');
  if (!val) return false;
  return taskId ? val === taskId : true;
}

export function stripTaskFromUrl(url: string, taskId?: string): string {
  const qIndex = url.indexOf('?');
  if (qIndex === -1) return url;
  const path = url.slice(0, qIndex);
  const sp = new URLSearchParams(url.slice(qIndex + 1));
  const current = sp.get('task');
  if (!current || (taskId && current !== taskId)) return url;
  sp.delete('task');
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}

export function getTaskErrorCopy(error: unknown, lang: Language): { title: string; message: string } {
  const kind = classifyTaskError(error);
  const isFa = lang === 'fa';

  if (kind === 'deleted') {
    return {
      title: isFa ? 'این وظیفه حذف شده است' : 'This task has been deleted',
      message: isFa
        ? 'وظایف حذف‌شده قابل دسترسی، مشاهده یا انجام عملیات نیستند.'
        : 'Deleted tasks cannot be accessed, viewed, or modified.',
    };
  }

  if (kind === 'not_found') {
    return {
      title: isFa ? 'وظیفه مورد نظر پیدا نشد' : 'We couldn’t find that task',
      message: isFa
        ? 'ممکن است این وظیفه حذف شده باشد یا دیگر در دسترس نباشد.'
        : 'It may have been deleted or is no longer available.',
    };
  }

  if (kind === 'stale') {
    return {
      title: isFa ? 'نسخه قدیمی وظیفه' : 'Outdated task version',
      message: isFa
        ? 'این وظیفه قبلاً ویرایش شده است. امکان مشاهده یا انجام عملیات روی نسخه قبلی وجود ندارد.'
        : 'This task has been edited to a newer version. Actions on a previous version are not allowed.',
    };
  }

  return {
    title: isFa ? 'امکان انجام عملیات وجود نداشت' : 'Action could not be completed',
    message:
      error instanceof ApiError
        ? error.message
        : isFa
          ? 'لطفاً دوباره تلاش کنید.'
          : 'Please try again.',
  };
}
