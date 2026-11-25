import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  TASK_STATUS,
  type GroupMemberDto,
  type GroupRole,
  type TaskDto,
  type TaskStatus,
} from '@wysp/shared';
import { SplitLayout } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import {
  Alert,
  Badge,
  Button,
  Card,
  DropdownMenu,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  SegmentedControl,
  Skeleton,
  useToast,
} from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { useProjectList } from '@/features/projects/hooks/queries';
import { swatchBg } from '@/features/projects/lib/colors';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { TaskRow } from '@/features/tasks/components/TaskRow';
import { useTaskList } from '@/features/tasks/hooks/queries';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { getStatusLabel } from '@/features/tasks/lib/display';
import {
  useChangeRole,
  useDeleteGroup,
  useGroup,
  useRemoveMember,
  useUpdateGroup,
} from '../hooks/queries';
import { ConfirmDialog, EditGroupDialog, MemberRow } from './GroupParts';

const errMsg = (e: unknown, lang: string) =>
  e instanceof ApiError
    ? e.message
    : lang === 'fa'
      ? 'لطفاً دوباره تلاش کنید.'
      : 'Please try again.';

/**
 * One group's workspace: info + members (left), assigned/group tasks (right). Admin and member views share this
 * component; what differs is only which controls render (the API enforces the same rules).
 */
export function GroupWorkspace({ groupId }: { groupId: string }) {
  const { t, lang } = useT();
  const nav = useNavigate();
  const location = useLocation();
  const from = encodeURIComponent(location.pathname + location.search);
  const toast = useToast();
  const user = useUser();
  const today = useToday();
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();
  const { data: group, isPending, isError, error, refetch } = useGroup(groupId);
  const changeRole = useChangeRole(groupId);
  const removeMember = useRemoveMember(groupId);
  const updateGroup = useUpdateGroup(groupId);
  const deleteGroup = useDeleteGroup();

  const base = {
    groupId,
    projectStatus: 'ALL' as const,
    hideCompleted: true,
    sort: 'due' as const,
    today,
    pageSize: 50,
  };
  const tasks = useTaskList(base, !!group);
  const mine = useTaskList({ ...base, assigneeId: 'me' }, !!group);
  const projects = useProjectList({ groupId, status: 'ACTIVE', sort: 'name' });

  const [remove, setRemove] = useState<GroupMemberDto | null>(null);
  const [leave, setLeave] = useState(false);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);

  if (isPending)
    return (
      <div aria-busy="true">
        <Skeleton className="h-40 w-full" />
        <ListSkeleton className="mt-6" rows={3} />
      </div>
    );
  if (isError || !group) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <ErrorState
        title={
          gone
            ? lang === 'fa'
              ? 'گروه مورد نظر پیدا نشد.'
              : 'We couldn’t find that group.'
            : lang === 'fa'
              ? 'بارگیری این گروه امکان‌پذیر نبود.'
              : 'Couldn’t load this group.'
        }
        message={
          gone
            ? lang === 'fa'
              ? 'ممکن است از آن خارج شده باشید یا حذف شده باشد.'
              : 'You may have left it, or it was deleted.'
            : undefined
        }
        onRetry={gone ? () => nav('/groups') : () => void refetch()}
      />
    );
  }

  const isAdmin = group.role === 'ADMIN';
  const admins = group.members.filter((m) => m.role === 'ADMIN').map((m) => m.name);
  const row = (t: TaskDto) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      context="group"
      variant="plain"
      selected={t.id === taskId}
      onOpen={open}
      actions={actions}
    />
  );
  const failToast = (title: string) => (e: unknown) =>
    toast.show({ tone: 'error', title, description: errMsg(e, lang) });

  const doChangeRole = (m: GroupMemberDto, role: GroupRole) =>
    changeRole.mutate(
      { userId: m.userId, role },
      {
        onSuccess: () =>
          toast.show({
            title:
              lang === 'fa'
                ? `نقش ${m.name} به ${role === 'ADMIN' ? 'مدیر' : 'عضو'} تغییر یافت`
                : `${m.name} is now ${role === 'ADMIN' ? 'an admin' : 'a member'}`,
          }),
        onError: failToast(
          lang === 'fa' ? 'تغییر نقش ناموفق بود' : 'Couldn’t change the role',
        ),
      },
    );

  return (
    <SplitLayout
      inline={false}
      panelOpen={!!taskId}
      onClosePanel={close}
      panelTitle={t('tasks.details')}
      panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
    >
      <div className="grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]" data-testid="group-workspace">
        <div className="flex min-w-0 flex-col gap-6">
          <Card padding="lg" data-testid="group-card">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-heading flex min-w-0 items-center gap-2.5 font-medium">
                <span className="bg-lavender size-2.5 shrink-0 rounded-full" aria-hidden="true" />
                <span className="break-words" data-testid="group-name">
                  {group.name}
                </span>
              </h2>
              <div className="flex shrink-0 items-center gap-1">
                <Badge>{lang === 'fa' ? 'گروه' : 'Group'}</Badge>
                {isAdmin ? (
                  <DropdownMenu
                    trigger={
                      <IconButton
                        icon="more"
                        label={lang === 'fa' ? 'عملیات گروه' : 'Group actions'}
                        variant="ghost"
                        tooltip={false}
                        className="size-8"
                      />
                    }
                    items={[
                      {
                        key: 'edit',
                        label: lang === 'fa' ? 'ویرایش گروه' : 'Edit group',
                        icon: 'edit',
                        onSelect: () => setEdit(true),
                      },
                      {
                        key: 'delete',
                        label: lang === 'fa' ? 'حذف گروه…' : 'Delete group…',
                        icon: 'delete',
                        destructive: true,
                        onSelect: () => setDel(true),
                      },
                    ]}
                  />
                ) : null}
              </div>
            </div>
            {group.description ? (
              <p className="text-body text-ink-muted mt-2 break-words">{group.description}</p>
            ) : null}
            <p className="text-caption text-ink-subtle mt-2">
              {lang === 'fa'
                ? `${group.memberCount} عضو · ${group.openTaskCount} وظیفه باز · ${group.projectCount} پروژه`
                : `${group.memberCount} member${group.memberCount === 1 ? '' : 's'} · ${group.openTaskCount} open task${group.openTaskCount === 1 ? '' : 's'} · ${group.projectCount} project${group.projectCount === 1 ? '' : 's'}`}
            </p>
            {isAdmin ? (
              <div className="mt-4 flex max-w-sm flex-wrap gap-3 sm:flex-nowrap">
                <Button
                  variant="primary"
                  leadingIcon="add"
                  onClick={() => nav(`/tasks/new?groupId=${group.id}&from=${from}`)}
                  data-testid="add-group-task"
                  className="min-w-[140px] flex-1 justify-center"
                >
                  {t('tasks.add')}
                </Button>
                <Button
                  leadingIcon="invite"
                  onClick={() => nav(`/groups/${group.id}/invite`)}
                  data-testid="invite-members"
                  className="min-w-[140px] flex-1 justify-center"
                >
                  {lang === 'fa' ? 'دعوت از اعضا' : 'Invite members'}
                </Button>
              </div>
            ) : null}
          </Card>

          <section aria-labelledby="members-h">
            <h2
              id="members-h"
              className="text-body mb-3 flex items-baseline justify-between font-semibold"
            >
              {lang === 'fa' ? 'اعضا' : 'Members'}{' '}
              <span className="text-caption text-ink-muted font-normal" data-testid="member-count">
                {lang === 'fa'
                  ? `${toPersianDigits(group.memberCount)} کل`
                  : `${group.memberCount} total`}
              </span>
            </h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {group.members.map((m) => (
                <MemberRow
                  key={m.userId}
                  member={m}
                  meId={user.id}
                  canManage={isAdmin}
                  onChangeRole={(r) => doChangeRole(m, r)}
                  onRemove={() => setRemove(m)}
                />
              ))}
            </ul>
            {isAdmin && group.invitations.length ? (
              <p className="text-caption text-ink-muted mt-3">
                {lang === 'fa'
                  ? `${toPersianDigits(group.invitations.length)} دعوت‌نامه در انتظار · `
                  : `${group.invitations.length} pending invitation${group.invitations.length === 1 ? '' : 's'} · `}
                <Link
                  to={`/groups/${group.id}/invite`}
                  className="text-link font-medium hover:underline"
                >
                  {lang === 'fa' ? 'مدیریت' : 'manage'}
                </Link>
              </p>
            ) : null}
          </section>

          <section aria-labelledby="projects-h">
            <h2
              id="projects-h"
              className="text-body mb-3 flex items-center justify-between font-semibold"
            >
              {t('nav.projects')}
              {isAdmin ? (
                <Button
                  className="h-8 px-2"
                  variant="ghost"
                  leadingIcon="add"
                  onClick={() => nav(`/projects/new?groupId=${group.id}&from=${from}`)}
                  data-testid="add-group-project"
                >
                  {t('addProject', 'Add project')}
                </Button>
              ) : null}
            </h2>
            {projects.data?.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {projects.data.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/projects/${p.id}`}
                      className="bg-surface border-line hover:bg-surface-raised rounded-card flex items-center gap-3 border p-3"
                      data-testid="group-project"
                    >
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${swatchBg[p.color]}`}
                        aria-hidden="true"
                      />
                      <span className="text-body min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="text-caption text-ink-muted">
                        {lang === 'fa'
                          ? `${toPersianDigits(p.doneCount)}/${toPersianDigits(p.taskCount)}`
                          : `${p.doneCount}/${p.taskCount}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-meta text-ink-muted">
                {lang === 'fa' ? 'هنوز پروژه‌ای وجود ندارد.' : 'No projects yet.'}
              </p>
            )}
          </section>

          <Card padding="md" data-testid="membership-card">
            <p className="text-meta text-ink-muted font-medium">
              {lang === 'fa' ? 'عضویت شما' : 'Your membership'}
            </p>
            <p className="text-body mt-1">
              {group.role === 'ADMIN'
                ? lang === 'fa'
                  ? 'مدیر'
                  : 'Admin'
                : lang === 'fa'
                  ? 'عضو'
                  : 'Member'}
            </p>
            <Button
              className="mt-3"
              leadingIcon="logout"
              onClick={() => setLeave(true)}
              data-testid="leave-group"
            >
              {lang === 'fa' ? 'خروج از گروه' : 'Leave group'}
            </Button>
          </Card>
        </div>

        <div className="min-w-0">
          {!isAdmin ? (
            <Alert
              tone="info"
              title={lang === 'fa' ? 'دسترسی‌های عضو' : 'Member permissions'}
              className="mb-6"
            >
              {lang === 'fa'
                ? `می‌توانید وضعیت وظایف محول‌شده به خود را تغییر دهید. ${admins.join('، ') || 'یک مدیر'} اعضا و وظایف گروه را مدیریت می‌کند.`
                : `You can update the status of your assigned tasks. ${admins.join(', ') || 'An admin'} manages members and group tasks.`}
            </Alert>
          ) : null}

          {mine.items.length ? (
            <section className="mb-8" data-testid="assigned-to-you">
              <h2 className="text-body mb-2 font-semibold">
                {lang === 'fa' ? 'محول‌شده به شما' : 'Assigned to you'}{' '}
                <span className="text-ink-muted font-normal">
                  ·{' '}
                  {lang === 'fa'
                    ? `${mine.total} وظیفه`
                    : `${mine.total} task${mine.total === 1 ? '' : 's'}`}
                </span>
              </h2>
              <ul className="m-0 flex list-none flex-col p-0">
                {mine.items.map((t) => (
                  <div key={t.id}>
                    {row(t)}
                    <li className="border-line list-none border-b pb-3 pl-8 rtl:pl-0 rtl:pr-8">
                      <SegmentedControl
                        compact
                        label={
                          lang === 'fa'
                            ? `وضعیت ${t.title}`
                            : `Status of ${t.title}`
                        }
                        value={t.status}
                        onChange={(s: TaskStatus) =>
                          s === 'DONE' ? actions.toggleDone(t) : actions.setStatus(t, s)
                        }
                        options={TASK_STATUS.map((s) => ({
                          value: s,
                          label: getStatusLabel(s, lang),
                        }))}
                      />
                    </li>
                  </div>
                ))}
              </ul>
            </section>
          ) : null}

          <section data-testid="group-tasks">
            <h2 className="text-body mb-2 flex items-baseline justify-between font-semibold">
              {lang === 'fa' ? 'وظایف محول‌شده' : 'Assigned tasks'}{' '}
              <span className="text-caption text-ink-muted font-normal">
                {lang === 'fa' ? `${tasks.total} باز` : `${tasks.total} open`}
              </span>
            </h2>
            {tasks.isPending ? (
              <ListSkeleton rows={3} />
            ) : tasks.isError ? (
              <ErrorState
                title={
                  lang === 'fa'
                    ? 'بارگیری وظایف گروه ناموفق بود.'
                    : 'Couldn’t load group tasks.'
                }
                onRetry={() => void tasks.refetch()}
              />
            ) : tasks.items.length === 0 ? (
              <EmptyState
                title={lang === 'fa' ? 'هیچ وظیفه باز گروهی وجود ندارد.' : 'No open group tasks.'}
                action={
                  isAdmin ? (
                    <Button
                      variant="primary"
                      leadingIcon="add"
                      onClick={() => nav(`/tasks/new?groupId=${group.id}&from=${from}`)}
                    >
                      {lang === 'fa' ? 'اولین وظیفه را اضافه کنید' : 'Add the first task'}
                    </Button>
                  ) : undefined
                }
              >
                {isAdmin
                  ? lang === 'fa'
                    ? 'یک وظیفه اضافه کنید و آن را به یکی از اعضا محول کنید.'
                    : 'Add a task and assign it to a member.'
                  : lang === 'fa'
                    ? 'وقتی مدیر وظیفه‌ای را به شما محول کند، اینجا نمایش داده می‌شود.'
                    : 'When an admin assigns you a task, it appears here.'}
              </EmptyState>
            ) : (
              <>
                <ul className="m-0 flex list-none flex-col p-0">{tasks.items.map(row)}</ul>
                {tasks.hasNextPage ? (
                  <div className="mt-6 text-center">
                    <Button
                      loading={tasks.isFetchingNextPage}
                      onClick={() => void tasks.fetchNextPage()}
                    >
                      {lang === 'fa' ? 'نمایش بیشتر' : 'Show more'}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        title={lang === 'fa' ? 'حذف این عضو؟' : 'Remove this member?'}
        description={
          lang === 'fa'
            ? `دسترسی ${remove?.name ?? 'این فرد'} به گروه قطع خواهد شد. وظایف محول‌شده به او بدون مسئول خواهند شد.`
            : `${remove?.name ?? 'This person'} will lose access to the group. Their assigned tasks become unassigned.`
        }
        confirmLabel={lang === 'fa' ? 'حذف عضو' : 'Remove member'}
        testId="confirm-remove-member"
        busy={removeMember.isPending}
        onConfirm={() =>
          remove &&
          removeMember.mutate(remove.userId, {
            onSuccess: () => {
              toast.show({
                title:
                  lang === 'fa' ? `${remove.name} حذف شد` : `${remove.name} was removed`,
              });
              setRemove(null);
            },
            onError: (e) => {
              setRemove(null);
              failToast(lang === 'fa' ? 'حذف عضو ناموفق بود' : 'Couldn’t remove the member')(e);
            },
          })
        }
      />
      <ConfirmDialog
        open={leave}
        onClose={() => setLeave(false)}
        title={lang === 'fa' ? 'خروج از این گروه؟' : 'Leave this group?'}
        description={
          lang === 'fa'
            ? 'وظایف شخصی شما خصوصی و دست‌نخورده باقی می‌مانند. دسترسی شما به وظایف این گروه قطع می‌شود.'
            : 'Your personal tasks stay private and unchanged. You’ll lose access to this group’s tasks.'
        }
        confirmLabel={lang === 'fa' ? 'خروج از گروه' : 'Leave group'}
        testId="confirm-leave"
        busy={removeMember.isPending}
        onConfirm={() =>
          removeMember.mutate(user.id, {
            onSuccess: () => {
              toast.show({
                title: lang === 'fa' ? `شما از ${group.name} خارج شدید` : `You left ${group.name}`,
              });
              setLeave(false);
              nav('/groups', { replace: true });
            },
            onError: (e) => {
              setLeave(false);
              failToast(lang === 'fa' ? 'خروج از گروه ناموفق بود' : 'Couldn’t leave the group')(e);
            },
          })
        }
      />
      <ConfirmDialog
        open={del}
        onClose={() => setDel(false)}
        title={lang === 'fa' ? 'حذف این گروه؟' : 'Delete this group?'}
        description={
          lang === 'fa'
            ? `گروه «${group.name}» به همراه پروژه‌ها، وظایف و عضویت‌های آن حذف شود؟ این اقدام غیرقابل بازگشت است.`
            : `Delete “${group.name}” with its projects, tasks and memberships? This can’t be undone.`
        }
        confirmLabel={lang === 'fa' ? 'حذف گروه' : 'Delete group'}
        testId="confirm-delete-group"
        busy={deleteGroup.isPending}
        onConfirm={() =>
          deleteGroup.mutate(group.id, {
            onSuccess: () => {
              toast.show({
                title: lang === 'fa' ? 'گروه حذف شد' : 'Group deleted',
              });
              setDel(false);
              nav('/groups', { replace: true });
            },
            onError: (e) => {
              setDel(false);
              failToast(lang === 'fa' ? 'حذف گروه ناموفق بود' : 'Couldn’t delete the group')(e);
            },
          })
        }
      />
      <EditGroupDialog
        key={String(edit)}
        group={group}
        open={edit}
        onClose={() => setEdit(false)}
        saving={updateGroup.isPending}
        error={updateGroup.error}
        onSave={(v) =>
          updateGroup.mutate(v, {
            onSuccess: () => {
              toast.show({
                title: lang === 'fa' ? 'تغییرات ذخیره شد' : 'Changes saved',
              });
              setEdit(false);
            },
          })
        }
      />
    </SplitLayout>
  );
}
