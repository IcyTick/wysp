import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { formatShort } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { Button, ErrorState, Icon, Skeleton, useToast } from '@/shared/ui';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { TaskForm, emptyValues, toInput, valuesFromTask } from '../components/TaskForm';
import {
  invalidateTaskLists,
  removeTaskFromCaches,
  taskKeys,
  useCreateTask,
  useDeleteTask,
  useTask,
  useUpdateTask,
} from '../hooks/queries';
import {
  getTaskErrorCopy,
  hasTaskParam,
  isTaskDeletedError,
  isTaskStaleError,
  stripTaskFromUrl,
} from '../lib/task-errors';

/** Only same-app paths in v0.2 are honoured for ?from=. */
const safeFrom = (from: string | null) =>
  from &&
  (from.startsWith('/today') ||
    (from.startsWith('/tasks') && !from.startsWith('/tasks/new') && !from.includes('/edit')) ||
    from.startsWith('/upcoming') ||
    from.startsWith('/completed') ||
    from.startsWith('/settings'))
    ? from
    : '/today';

const getBackLabel = (from: string, lang: string) => {
  if (from.startsWith('/tasks') || from.startsWith('/upcoming'))
    return lang === 'fa' ? 'وظایف' : 'Tasks';
  if (from.startsWith('/completed')) return lang === 'fa' ? 'تکمیل‌شده' : 'Completed';
  if (from.startsWith('/settings')) return lang === 'fa' ? 'تنظیمات' : 'Settings';
  return lang === 'fa' ? 'امروز' : 'Today';
};

function BackLink({ to }: { to: string }) {
  const { lang } = useT();
  return (
    <Link
      to={to}
      className="text-meta text-link rounded-chip mb-4 inline-flex items-center gap-1 font-medium md:hidden"
    >
      <Icon name="back" size="sm" /> {getBackLabel(to, lang)}
    </Link>
  );
}

export function AddTaskPage() {
  const { t, lang } = useT();
  const [sp] = useSearchParams();
  const location = useLocation();
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateTask();

  const stateFrom = (location.state as { from?: string } | null)?.from;
  const fromParam = sp.get('from') ?? stateFrom ?? null;
  const from = safeFrom(fromParam);
  const hasHistory = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0;

  const returnToPrevious = (replace = false) => {
    if (fromParam) {
      nav(from, { replace });
    } else if (hasHistory) {
      nav(-1);
    } else {
      nav(from, { replace });
    }
  };

  const due = sp.get('due') ?? '';
  const start = sp.get('start') ?? '';
  const date = sp.get('date') ?? '';
  const [initial] = useState(() =>
    emptyValues({
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(start)
        ? start
        : /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? date
          : '',
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
    }),
  );

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={lang === 'fa' ? 'وظیفه' : 'Task'}
        title={t('tasks.add')}
        subtitle={
          lang === 'fa'
            ? 'یک وظیفه جدید با عنوان، توضیحات، بازه زمانی، وضعیت و اولویت ثبت کنید.'
            : 'Add a task with a title, description, start-end date-time, status, and priority.'
        }
      />
      <div className="mt-8">
        <TaskForm
          mode="add"
          initial={initial}
          submitting={create.isPending}
          serverError={create.error}
          onCancel={() => returnToPrevious()}
          onSubmit={async (v) => {
            const task = await create.mutateAsync(toInput(v));
            return () => {
              toast.show({
                title: lang === 'fa' ? 'وظیفه افزوده شد' : 'Task added',
                description: [task.title, task.dueDate ? formatShort(task.dueDate, lang) : null]
                  .filter(Boolean)
                  .join(' · '),
              });
              returnToPrevious();
            };
          }}
        />
      </div>
    </PageContainer>
  );
}

export function EditTaskPage() {
  const { t, lang } = useT();
  const { taskId = '' } = useParams();
  const [sp] = useSearchParams();
  const location = useLocation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const stateFrom = (location.state as { from?: string; expectedUpdatedAt?: string } | null)?.from;
  const stateExpectedUpdatedAt = (
    location.state as { from?: string; expectedUpdatedAt?: string } | null
  )?.expectedUpdatedAt;
  const fromParam = sp.get('from') ?? stateFrom ?? null;
  const from = safeFrom(fromParam);
  const safeFallbackUrl = stripTaskFromUrl(from, taskId);
  const hasHistory = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0;

  const returnToPrevious = (
    replace = false,
    opts?: { savedUpdatedAt?: string; deleted?: boolean },
  ) => {
    const target = opts?.deleted ? safeFallbackUrl : from;
    const navState =
      opts?.savedUpdatedAt && hasTaskParam(target, taskId)
        ? { expectedUpdatedAt: opts.savedUpdatedAt }
        : undefined;
    if (fromParam) {
      nav(target, { replace, state: navState });
    } else if (hasHistory && !replace) {
      nav(-1);
    } else {
      nav(target, { replace, state: navState });
    }
  };

  const [localUpdatedAt, setLocalUpdatedAt] = useState<string | null>(null);
  const effectiveExpectedUpdatedAt = localUpdatedAt ?? stateExpectedUpdatedAt;
  const { data: task, isPending, isFetching, isError, error, refetch } = useTask(
    taskId,
    effectiveExpectedUpdatedAt,
  );
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [confirm, setConfirm] = useState(false);
  const [staleConflict, setStaleConflict] = useState(false);
  const leaving = useRef(false);
  const loadedRef = useRef<{ id: string; updatedAt: string } | null>(null);
  const submittingSaveRef = useRef(false);
  const handledInvalidRedirectRef = useRef(false);

  useEffect(() => {
    loadedRef.current = null;
    handledInvalidRedirectRef.current = false;
    setLocalUpdatedAt(null);
    setStaleConflict(false);
  }, [taskId, stateExpectedUpdatedAt]);

  const versionMismatch = Boolean(
    task &&
      effectiveExpectedUpdatedAt &&
      task.updatedAt !== effectiveExpectedUpdatedAt &&
      !submittingSaveRef.current,
  );
  const invalidError = isError && (isTaskDeletedError(error) || isTaskStaleError(error));
  const isBlocked = invalidError || staleConflict || versionMismatch;

  useEffect(() => {
    if (!task || isBlocked) return;
    if (
      loadedRef.current &&
      loadedRef.current.id === task.id &&
      loadedRef.current.updatedAt !== task.updatedAt &&
      !submittingSaveRef.current
    ) {
      setStaleConflict(true);
      return;
    }
    loadedRef.current = { id: task.id, updatedAt: task.updatedAt };
  }, [task, isBlocked]);

  useEffect(() => {
    if (!isBlocked || handledInvalidRedirectRef.current) return;
    handledInvalidRedirectRef.current = true;
    leaving.current = true;

    if (isError && isTaskDeletedError(error)) {
      removeTaskFromCaches(qc, taskId);
      invalidateTaskLists(qc);
      const copy = getTaskErrorCopy(error, lang);
      toast.show({ tone: 'error', title: copy.title, description: copy.message });
    } else {
      void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      invalidateTaskLists(qc);
      const copy = isError
        ? getTaskErrorCopy(error, lang)
        : {
            title: lang === 'fa' ? 'نسخه قدیمی وظیفه' : 'Outdated task version',
            message:
              lang === 'fa'
                ? 'این وظیفه به نسخه جدیدتری ویرایش شده است. امکان دسترسی یا انتقال به نسخه قبلی وجود ندارد.'
                : 'This task has been edited to a newer version. Redirecting to a previous version is not allowed.',
          };
      toast.show({ tone: 'error', title: copy.title, description: copy.message });
    }

    nav(safeFallbackUrl, { replace: true, state: null });
  }, [isBlocked, isError, error, qc, taskId, lang, toast, nav, safeFallbackUrl]);

  const awaitingInitialVerify = !loadedRef.current && (isPending || isFetching);

  if (awaitingInitialVerify || isBlocked) {
    return (
      <PageContainer className="md:max-w-3xl lg:max-w-4xl" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-10 w-64" />
        <Skeleton className="mt-8 h-12 w-full" />
        <Skeleton className="mt-5 h-28 w-full" />
      </PageContainer>
    );
  }
  if (isError || !task) {
    leaving.current = true;
    const copy = getTaskErrorCopy(error, lang);
    return (
      <PageContainer>
        <ErrorState
          title={copy.title}
          message={copy.message}
          onRetry={() => void refetch()}
          action={
            <Button onClick={() => nav(safeFallbackUrl, { replace: true })}>
              {lang === 'fa'
                ? `بازگشت به ${getBackLabel(safeFallbackUrl, lang)}`
                : `Back to ${getBackLabel(safeFallbackUrl, lang)}`}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={lang === 'fa' ? 'وظیفه · جزئیات' : 'Task · Details'}
        title={t('tasks.edit')}
        subtitle={
          lang === 'fa'
            ? 'بررسی و به‌روزرسانی وظیفه موجود.'
            : 'Review and update the existing task.'
        }
      />
      <div className="mt-8">
        <TaskForm
          key={task.updatedAt}
          mode="edit"
          initial={valuesFromTask(task)}
          submitting={update.isPending}
          serverError={update.error}
          onCancel={() => returnToPrevious()}
          onDelete={() => setConfirm(true)}
          bypassRef={leaving}
          onSubmit={async (v) => {
            submittingSaveRef.current = true;
            let savedTask;
            try {
              savedTask = await update.mutateAsync({
                id: task.id,
                input: { ...toInput(v), expectedUpdatedAt: task.updatedAt },
              });
              loadedRef.current = { id: savedTask.id, updatedAt: savedTask.updatedAt };
              setLocalUpdatedAt(savedTask.updatedAt);
            } catch (err) {
              if (isTaskDeletedError(err)) {
                leaving.current = true;
                void refetch();
              } else if (isTaskStaleError(err)) {
                leaving.current = true;
                setStaleConflict(true);
              }
              throw err;
            } finally {
              submittingSaveRef.current = false;
            }
            return () => {
              toast.show({
                title: lang === 'fa' ? 'تغییرات ذخیره شد' : 'Changes saved',
                description:
                  lang === 'fa'
                    ? `وظیفه «${v.title.trim()}» به‌روزرسانی شد.`
                    : `${v.title.trim()} was updated.`,
              });
              returnToPrevious(true, { savedUpdatedAt: savedTask.updatedAt });
            };
          }}
        />
      </div>
      <ConfirmDeleteDialog
        task={task}
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(
            { id: task.id, expectedUpdatedAt: task.updatedAt },
            {
              onSuccess: () => {
                toast.show({
                  title: lang === 'fa' ? 'وظیفه حذف شد' : 'Task deleted',
                  description:
                    lang === 'fa'
                      ? `وظیفه «${task.title}» حذف شد.`
                      : `${task.title} was removed.`,
                });
                leaving.current = true;
                returnToPrevious(true, { deleted: true });
              },
              onError: (e) => {
                const copy = getTaskErrorCopy(e, lang);
                if (isTaskDeletedError(e)) {
                  leaving.current = true;
                  void refetch();
                } else if (isTaskStaleError(e)) {
                  leaving.current = true;
                  setStaleConflict(true);
                }
                toast.show({
                  tone: 'error',
                  title:
                    isTaskDeletedError(e) || isTaskStaleError(e)
                      ? copy.title
                      : lang === 'fa'
                        ? 'حذف وظیفه ناموفق بود'
                        : 'Couldn’t delete the task',
                  description:
                    isTaskDeletedError(e) || isTaskStaleError(e)
                      ? copy.message
                      : e instanceof ApiError
                        ? e.message
                        : undefined,
                });
              },
            },
          )
        }
      />
    </PageContainer>
  );
}
