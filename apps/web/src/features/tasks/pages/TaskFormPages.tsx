import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { Button, ErrorState, Icon, Skeleton, useToast } from '@/shared/ui';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { TaskForm, emptyValues, toInput, valuesFromTask } from '../components/TaskForm';
import {
  useCreateTask,
  useDeleteTask,
  useTask,
  useUndeleteTask,
  useUpdateTask,
} from '../hooks/queries';
import { formatShort } from '@/shared/lib/dates';
import { useUser } from '@/features/auth/api/session';
import { useGroup } from '@/features/groups/hooks/queries';

/** Only same-app paths are honoured for ?from= (no open redirects). */
const safeFrom = (from: string | null) =>
  from && from.startsWith('/') && !from.startsWith('//') ? from : '/today';
const backLabel = (from: string) =>
  from.startsWith('/inbox') ? 'Inbox' : from.startsWith('/upcoming') ? 'Upcoming' : 'Today';

function BackLink({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="text-meta text-link rounded-chip mb-4 inline-flex items-center gap-1 font-medium md:hidden"
    >
      <Icon name="back" size="sm" /> {backLabel(to)}
    </Link>
  );
}

export function AddTaskPage() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateTask();
  const remove = useDeleteTask();
  const undelete = useUndeleteTask();
  const from = safeFrom(sp.get('from'));
  const due = sp.get('due') ?? '';
  const groupId = sp.get('groupId') ?? undefined;
  const group = useGroup(groupId);
  const members =
    group.data?.role === 'ADMIN' && !group.data.isPersonal ? group.data.members : undefined;
  const [initial] = useState(() =>
    emptyValues({
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : '',
      projectId: sp.get('project') ?? '',
    }),
  );

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={`Task · ${group.data?.name ?? 'Personal workspace'}`}
        title="Add task"
        subtitle="Capture a task today, then choose where it belongs."
      />
      <div className="mt-8">
        <TaskForm
          mode="add"
          groupId={groupId}
          members={members}
          initial={initial}
          submitting={create.isPending}
          serverError={create.error}
          onCancel={() => nav(from)}
          onSubmit={async (v) => {
            const task = await create.mutateAsync({ ...toInput(v), groupId });
            return () => {
              toast.show({
                title: 'Task added',
                description: [
                  task.title,
                  task.project?.name ?? 'Inbox',
                  task.dueDate ? formatShort(task.dueDate) : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
                action: {
                  label: 'Undo',
                  onClick: () => remove.mutate(task.id, { onError: () => undefined }),
                },
              });
              void undelete;
              nav(from);
            };
          }}
        />
      </div>
    </PageContainer>
  );
}

export function EditTaskPage() {
  const { taskId = '' } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const from = safeFrom(sp.get('from'));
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
  const leaving = useRef(false);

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
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <PageContainer>
        <ErrorState
          title={gone ? 'We couldn’t find that task.' : 'Couldn’t load this task.'}
          message={gone ? 'It may have been deleted.' : undefined}
          onRetry={gone ? () => nav(from) : () => void refetch()}
        />
        {gone ? (
          <Button className="mt-4" onClick={() => nav(from)}>
            Back to {backLabel(from)}
          </Button>
        ) : null}
      </PageContainer>
    );
  }

  return (
    <PageContainer className="md:max-w-3xl lg:max-w-4xl">
      <BackLink to={from} />
      <PageHeader
        eyebrow={`Task · ${taskGroup.data?.name ?? 'Details'}`}
        title="Edit task"
        subtitle="Review and update the existing task."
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
          onCancel={() => nav(from)}
          onDelete={() => setConfirm(true)}
          bypassRef={leaving}
          onSubmit={async (v) => {
            await update.mutateAsync({ id: task.id, input: toInput(v) });
            return () => {
              toast.show({ title: 'Changes saved', description: `${v.title.trim()} was updated.` });
              nav(from);
            };
          }}
        />
      </div>
      <ConfirmDeleteDialog
        task={task}
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(task.id, {
            onSuccess: () => {
              toast.show({
                title: 'Task deleted',
                description: `${task.title} was removed.`,
                action: { label: 'Undo', onClick: () => undelete.mutate(task.id) },
              });
              leaving.current = true;
              nav(from, { replace: true });
            },
            onError: (e) =>
              toast.show({
                tone: 'error',
                title: 'Couldn’t delete the task',
                description: e instanceof ApiError ? e.message : undefined,
              }),
          })
        }
      />
    </PageContainer>
  );
}
