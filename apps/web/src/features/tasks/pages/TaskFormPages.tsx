import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import type { TaskDto } from '@wysp/shared';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { formatShort } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { Button, ErrorState, Icon, Skeleton, useToast } from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { useGroup } from '@/features/groups/hooks/queries';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import {
  TaskForm,
  emptyValues,
  generateRepeatingInstances,
  toInput,
  valuesFromTask,
} from '../components/TaskForm';
import {
  subscribeLocalTaskUpdates,
  useCreateTask,
  useDeleteTask,
  useTask,
  useUndeleteTask,
  useUpdateTask,
} from '../hooks/queries';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from '../lib/task-errors';

/** Only same-app paths are honoured for ?from= (no open redirects). */
const safeFrom = (from: string | null) =>
  from && from.startsWith('/') && !from.startsWith('//') ? from : '/today';
const getBackLabel = (from: string, lang: string) => {
  if (from.startsWith('/inbox')) return lang === 'fa' ? 'صندوق ورودی' : 'Inbox';
  if (from.startsWith('/tasks') && !from.startsWith('/tasks/'))
    return lang === 'fa' ? 'وظایف' : 'Tasks';
  if (from.startsWith('/upcoming')) return lang === 'fa' ? 'وظایف' : 'Tasks';
  if (from.startsWith('/projects')) return lang === 'fa' ? 'پروژه‌ها' : 'Projects';
  if (from.startsWith('/groups')) return lang === 'fa' ? 'گروه‌ها' : 'Groups';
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
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();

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
  const groupId = sp.get('groupId') ?? undefined;
  const group = useGroup(groupId);
  const members =
    group.data?.role === 'ADMIN' && !group.data.isPersonal ? group.data.members : undefined;
  const [initial] = useState(() =>
    emptyValues({
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(start)
        ? start
        : /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? date
          : '',
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
      projectId: sp.get('project') ?? '',
    }),
  );

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={
          lang === 'fa'
            ? `وظیفه · ${group.data?.name ?? 'فضای کاری شخصی'}`
            : `Task · ${group.data?.name ?? 'Personal workspace'}`
        }
        title={t('tasks.add')}
        subtitle={
          lang === 'fa'
            ? 'امروز یک وظیفه ثبت کنید، سپس مشخص کنید به کجا تعلق دارد.'
            : 'Capture a task today, then choose where it belongs.'
        }
      />
      <div className="mt-8">
        <TaskForm
          mode="add"
          groupId={groupId}
          members={members}
          initial={initial}
          submitting={create.isPending}
          serverError={create.error}
          onCancel={() => returnToPrevious()}
          onSubmit={async (v, repeatConfig) => {
            if (repeatConfig?.enabled) {
              const instances = generateRepeatingInstances(v, repeatConfig, lang);
              const created: TaskDto[] = [];
              for (const inst of instances) {
                const createdTask = await create.mutateAsync({ ...toInput(inst), groupId });
                created.push(createdTask);
              }
              return () => {
                toast.show({
                  title:
                    lang === 'fa'
                      ? `${created.length} وظیفه تکرارشونده ایجاد شد`
                      : `${created.length} repeating tasks created`,
                  description: `${created[0]?.title} through ${created[created.length - 1]?.title}`,
                  action: {
                    label: lang === 'fa' ? 'واگرد همه' : 'Undo all',
                    onClick: () => {
                      for (const t of created) {
                        remove.mutate(t.id, { onError: () => undefined });
                      }
                    },
                  },
                });
                returnToPrevious();
              };
            }
            const task = await create.mutateAsync({ ...toInput(v), groupId });
            return () => {
              toast.show({
                title: lang === 'fa' ? 'وظیفه افزوده شد' : 'Task added',
                description: [
                  task.title,
                  task.project?.name ?? (lang === 'fa' ? 'صندوق ورودی' : 'Inbox'),
                  task.dueDate ? formatShort(task.dueDate, lang) : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
                action: {
                  label: lang === 'fa' ? 'واگرد' : 'Undo',
                  onClick: () => remove.mutate(task.id, { onError: () => undefined }),
                },
              });
              void undelete;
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
  const toast = useToast();

  const stateFrom = (location.state as { from?: string; expectedUpdatedAt?: string } | null)?.from;
  const expectedUpdatedAt = (
    location.state as { from?: string; expectedUpdatedAt?: string } | null
  )?.expectedUpdatedAt;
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

  const { data: task, isPending, isError, error, refetch } = useTask(taskId);
  const update = useUpdateTask();
  const user = useUser();
  const sharedGroup = task && task.groupId !== user.personalWorkspaceId ? task.groupId : null;
  const taskGroup = useGroup(sharedGroup);
  const editMembers =
    taskGroup.data?.role === 'ADMIN' && !taskGroup.data.isPersonal
      ? taskGroup.data.members
      : undefined;
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();
  const [confirm, setConfirm] = useState(false);
  const [staleConflict, setStaleConflict] = useState(false);
  const leaving = useRef(false);
  const loadedRef = useRef<{ id: string; updatedAt: string } | null>(null);
  const localUpdatedAtRef = useRef<string | null>(null);
  const submittingSaveRef = useRef(false);

  useEffect(() => {
    loadedRef.current = null;
    localUpdatedAtRef.current = null;
    setStaleConflict(false);
  }, [taskId]);

  useEffect(
    () =>
      subscribeLocalTaskUpdates((updated) => {
        if (updated.id === taskId && !submittingSaveRef.current) {
          localUpdatedAtRef.current = updated.updatedAt;
          loadedRef.current = { id: updated.id, updatedAt: updated.updatedAt };
        }
      }),
    [taskId],
  );

  useEffect(() => {
    if (!task) return;
    if (
      expectedUpdatedAt &&
      expectedUpdatedAt !== task.updatedAt &&
      localUpdatedAtRef.current !== task.updatedAt &&
      !submittingSaveRef.current
    ) {
      setStaleConflict(true);
      return;
    }
    if (
      loadedRef.current &&
      loadedRef.current.id === task.id &&
      loadedRef.current.updatedAt !== task.updatedAt &&
      localUpdatedAtRef.current !== task.updatedAt &&
      !submittingSaveRef.current
    ) {
      setStaleConflict(true);
      return;
    }
    loadedRef.current = { id: task.id, updatedAt: task.updatedAt };
  }, [task, expectedUpdatedAt]);

  if (isPending) {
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
    const gone = isTaskDeletedError(error);
    const copy = getTaskErrorCopy(error, lang);
    return (
      <PageContainer>
        <ErrorState
          title={copy.title}
          message={copy.message}
          onRetry={gone ? undefined : () => void refetch()}
          action={
            gone ? (
              <Button onClick={() => returnToPrevious(true)} data-testid="back-from-deleted-task">
                {lang === 'fa'
                  ? `بازگشت به ${getBackLabel(from, lang)}`
                  : `Back to ${getBackLabel(from, lang)}`}
              </Button>
            ) : undefined
          }
        />
      </PageContainer>
    );
  }

  if (staleConflict) {
    leaving.current = true;
    return (
      <PageContainer>
        <ErrorState
          title={lang === 'fa' ? 'نسخه قدیمی وظیفه' : 'Outdated task version'}
          message={
            lang === 'fa'
              ? 'این وظیفه به نسخه جدیدتری ویرایش شده است. امکان دسترسی یا ویرایش نسخه قبلی وجود ندارد.'
              : 'This task has been edited to a newer version. You cannot access or edit a previous version.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  leaving.current = false;
                  loadedRef.current = null;
                  localUpdatedAtRef.current = null;
                  setStaleConflict(false);
                  nav(location.pathname + location.search, {
                    replace: true,
                    state: fromParam ? { from: fromParam } : null,
                  });
                  void refetch();
                }}
                data-testid="load-latest-edit"
              >
                {lang === 'fa' ? 'بارگذاری آخرین نسخه' : 'Load latest version'}
              </Button>
              <Button onClick={() => returnToPrevious(true)}>
                {lang === 'fa'
                  ? `بازگشت به ${getBackLabel(from, lang)}`
                  : `Back to ${getBackLabel(from, lang)}`}
              </Button>
            </div>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={
          lang === 'fa'
            ? `وظیفه · ${taskGroup.data?.name ?? 'جزئیات'}`
            : `Task · ${taskGroup.data?.name ?? 'Details'}`
        }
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
          groupId={sharedGroup ?? undefined}
          members={editMembers}
          task={task}
          initial={valuesFromTask(task)}
          submitting={update.isPending}
          serverError={update.error}
          onCancel={() => returnToPrevious()}
          onDelete={() => setConfirm(true)}
          bypassRef={leaving}
          onSubmit={async (v) => {
            submittingSaveRef.current = true;
            try {
              const savedTask = await update.mutateAsync({
                id: task.id,
                input: { ...toInput(v), expectedUpdatedAt: task.updatedAt },
              });
              localUpdatedAtRef.current = savedTask.updatedAt;
              loadedRef.current = { id: savedTask.id, updatedAt: savedTask.updatedAt };
            } catch (err) {
              if (isTaskDeletedError(err)) {
                leaving.current = true;
                void refetch();
              } else if (isTaskStaleError(err)) {
                leaving.current = true;
                setStaleConflict(true);
                void refetch();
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
              returnToPrevious();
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
                  action: {
                    label: lang === 'fa' ? 'واگرد' : 'Undo',
                    onClick: () => undelete.mutate(task.id),
                  },
                });
                leaving.current = true;
                returnToPrevious(true);
              },
              onError: (e) => {
                const copy = getTaskErrorCopy(e, lang);
                if (isTaskDeletedError(e)) {
                  leaving.current = true;
                  void refetch();
                } else if (isTaskStaleError(e)) {
                  leaving.current = true;
                  setStaleConflict(true);
                  void refetch();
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
