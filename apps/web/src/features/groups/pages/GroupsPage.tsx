import { Link, useNavigate, useParams } from 'react-router';
import { PageContainer, PageHeader } from '@/layouts';
import { paths } from '@/app/router/paths';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  ListSkeleton,
  useToast,
} from '@/shared/ui';
import { GroupWorkspace } from '../components/GroupWorkspace';
import { ROLE_LABEL } from '../lib/roles';
import { useGroups, useMyInvitations, useRespondToInvitation } from '../hooks/queries';

const chip = (active: boolean) =>
  cn(
    'text-meta rounded-chip inline-flex h-9 items-center gap-2 border px-3 font-medium transition-colors',
    active
      ? 'bg-nav-active text-nav-active-fg border-transparent'
      : 'bg-surface border-line text-ink-muted hover:text-ink hover:border-line-strong',
  );

/** Shared workspaces. `/groups` shows your first group; `/groups/:id` a specific one (same component, no duplication). */
export function GroupsPage() {
  const { t, lang } = useT();
  const isGuest = isGuestMode();
  const { groupId } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const groups = useGroups();
  const invitations = useMyInvitations();
  const respond = useRespondToInvitation();

  if (isGuest) {
    return (
      <PageContainer className="mx-auto max-w-4xl" data-testid="guest-groups-limited">
        <PageHeader
          eyebrow={lang === 'fa' ? 'حالت مهمان' : 'Guest mode'}
          title={
            lang === 'fa'
              ? 'همکاری در گروه‌ها نیازمند حساب کاربری است'
              : 'Group collaboration requires an account'
          }
          subtitle={
            lang === 'fa'
              ? 'در حالت مهمان، وظایف و پروژه‌های شما فقط روی این دستگاه ذخیره می‌شوند. برای ایجاد فضاهای کاری مشترک، اشتراک‌گذاری وظایف و دعوت از همکاران، لطفاً یک حساب کاربری بسازید.'
              : 'Guest mode keeps your tasks and projects on this device only. To create shared workspaces, collaborate with team members, and assign tasks, please create an account or log in.'
          }
        />

        <div className="mt-8 flex flex-col gap-6">
          <Card padding="lg" className="border-line bg-surface/50 border">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-line pb-6">
              <div className="flex items-center gap-3.5">
                <div className="bg-amber-500/15 text-amber-500 flex size-11 shrink-0 items-center justify-center rounded-xl">
                  <Icon name="lock" size="md" />
                </div>
                <div>
                  <h3 className="text-body text-ink font-semibold">
                    {lang === 'fa' ? 'دسترسی محدود به گروه‌ها' : 'Limited group access'}
                  </h3>
                  <p className="text-caption text-ink-muted mt-0.5">
                    {lang === 'fa'
                      ? 'همکاری تیمی و اشتراک‌گذاری وظایف فقط برای حساب‌های ثبت‌شده فعال است.'
                      : 'Team collaboration and shared workspaces are available for registered accounts.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  leadingIcon="sparkles"
                  onClick={() => nav(paths.signUp)}
                  data-testid="guest-groups-signup-btn"
                >
                  {lang === 'fa' ? 'ایجاد حساب کاربری رایگان' : 'Create free account'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => nav(paths.logIn)}
                  data-testid="guest-groups-login-btn"
                >
                  {lang === 'fa' ? 'ورود به حساب' : 'Log in'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl p-3.5 bg-surface-raised/40 border border-line/50">
                <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <Icon name="groups" size="sm" />
                </div>
                <div>
                  <p className="text-body text-ink font-medium">
                    {lang === 'fa' ? 'فضاهای کاری مشترک' : 'Shared workspaces'}
                  </p>
                  <p className="text-caption text-ink-muted mt-0.5">
                    {lang === 'fa'
                      ? 'کارهای تیمی و پروژه‌ها را در فضایی جدا از وظایف شخصی مدیریت کنید.'
                      : 'Organize team projects in dedicated spaces separate from personal tasks.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl p-3.5 bg-surface-raised/40 border border-line/50">
                <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <Icon name="invite" size="sm" />
                </div>
                <div>
                  <p className="text-body text-ink font-medium">
                    {lang === 'fa' ? 'دعوت اعضا و سطوح دسترسی' : 'Invitations & member roles'}
                  </p>
                  <p className="text-caption text-ink-muted mt-0.5">
                    {lang === 'fa'
                      ? 'همکاران خود را دعوت کنید و نقش مدیر یا عضو اختصاص دهید.'
                      : 'Invite collaborators by email and assign Admin or Member permissions.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl p-3.5 bg-surface-raised/40 border border-line/50">
                <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <Icon name="check" size="sm" />
                </div>
                <div>
                  <p className="text-body text-ink font-medium">
                    {lang === 'fa' ? 'تخصیص و پیگیری وظایف' : 'Task assignment'}
                  </p>
                  <p className="text-caption text-ink-muted mt-0.5">
                    {lang === 'fa'
                      ? 'وظایف را به اعضا بسپارید و پیشرفت کارها را به‌صورت جمعی دنبال کنید.'
                      : 'Assign tasks to teammates and track project progress together.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl p-3.5 bg-surface-raised/40 border border-line/50">
                <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <Icon name="sparkles" size="sm" />
                </div>
                <div>
                  <p className="text-body text-ink font-medium">
                    {lang === 'fa' ? 'همگام‌سازی ابری' : 'Real-time cloud sync'}
                  </p>
                  <p className="text-caption text-ink-muted mt-0.5">
                    {lang === 'fa'
                      ? 'دسترسی امن از تمام دستگاه‌ها و مرورگرها بدون نگرانی از پاک شدن داده‌ها.'
                      : 'Securely sync your workspace across devices without risk of data loss.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-line mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <p className="text-caption text-ink-subtle">
                {lang === 'fa'
                  ? 'وظایف و پروژه‌های فعلی شما در حالت مهمان، پس از ثبت‌نام به حساب کاربری منتقل خواهند شد.'
                  : 'Your current guest tasks and projects will be safely kept when you create an account.'}
              </p>
              <Button variant="ghost" onClick={() => nav(paths.today)}>
                {lang === 'fa' ? 'بازگشت به وظایف من' : 'Back to my tasks'}
              </Button>
            </div>
          </Card>
        </div>
      </PageContainer>
    );
  }

  const shared = (groups.data ?? []).filter((g) => !g.isPersonal);
  const current = shared.find((g) => g.id === groupId) ?? (groupId ? undefined : shared[0]);

  return (
    <PageContainer>
      <PageHeader
        title={t('nav.groups')}
        subtitle={
          lang === 'fa'
            ? 'فضاهای کاری اشتراکی برای تیم‌ها، پروژه‌ها و همکاران.'
            : 'Shared workspaces for teams, projects, and collaborators.'
        }
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => nav('/groups/new')}
            data-testid="create-group"
          >
            {lang === 'fa' ? 'ایجاد گروه' : 'Create group'}
          </Button>
        }
      />

      {invitations.data?.length ? (
        <section
          className="mt-6"
          aria-label={lang === 'fa' ? 'دعوت‌نامه‌های شما' : 'Invitations for you'}
          data-testid="my-invitations"
        >
          {invitations.data.map((inv) => (
            <Card
              key={inv.id}
              padding="md"
              className="border-focus mb-3 flex flex-wrap items-center gap-3"
              data-testid="my-invitation"
            >
              <Icon name="invite" className="text-link" />
              <p className="text-body min-w-0 flex-1">
                {lang === 'fa' ? (
                  <>
                    <span className="font-medium">{inv.invitedBy.name}</span> شما را به عنوان{' '}
                    <span className="font-medium">
                      {inv.role === 'ADMIN' ? 'مدیر' : 'عضو'}
                    </span>{' '}
                    به گروه <span className="font-medium">«{inv.groupName}»</span> دعوت کرده است.
                  </>
                ) : (
                  <>
                    <span className="font-medium">{inv.invitedBy.name}</span> invited you to join{' '}
                    <span className="font-medium">{inv.groupName}</span> as{' '}
                    {ROLE_LABEL[inv.role].toLowerCase() === 'admin' ? 'an admin' : 'a member'}.
                  </>
                )}
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    respond.decline.mutate(inv.id, {
                      onSuccess: () =>
                        toast.show({
                          title: lang === 'fa' ? 'دعوت‌نامه رد شد' : 'Invitation declined',
                        }),
                    })
                  }
                  loading={respond.decline.isPending}
                >
                  {lang === 'fa' ? 'رد' : 'Decline'}
                </Button>
                <Button
                  variant="primary"
                  loading={respond.accept.isPending}
                  data-testid="accept-invitation"
                  onClick={() =>
                    respond.accept.mutate(inv.id, {
                      onSuccess: (r) => {
                        toast.show({
                          title:
                            lang === 'fa'
                              ? `شما به گروه ${inv.groupName} پیوستید`
                              : `You joined ${inv.groupName}`,
                        });
                        nav(`/groups/${r.groupId}`);
                      },
                      onError: (e) =>
                        toast.show({
                          tone: 'error',
                          title:
                            lang === 'fa'
                              ? 'پذیرش دعوت‌نامه انجام نشد'
                              : 'Couldn’t accept the invitation',
                          description: e instanceof ApiError ? e.message : undefined,
                        }),
                    })
                  }
                >
                  {lang === 'fa' ? 'پذیرش' : 'Accept'}
                </Button>
              </div>
            </Card>
          ))}
        </section>
      ) : null}

      <div className="mt-6" data-testid="group-chips">
        {groups.isPending ? (
          <ListSkeleton rows={1} />
        ) : groups.isError ? (
          <ErrorState
            title={lang === 'fa' ? 'بارگیری گروه‌ها ممکن نبود.' : 'Couldn’t load your groups.'}
            onRetry={() => void groups.refetch()}
          />
        ) : (
          <>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {shared.map((g) => (
                <li key={g.id}>
                  <Link
                    to={`/groups/${g.id}`}
                    className={chip(g.id === current?.id)}
                    aria-current={g.id === current?.id ? 'page' : undefined}
                    data-testid="group-chip"
                  >
                    <Icon name="folderOpen" size="sm" />{' '}
                    {g.id === current?.id ? (lang === 'fa' ? 'گروه: ' : 'Group: ') : ''}
                    {g.name}
                    {g.assignedToMeCount ? (
                      <Badge variant="primary">{g.assignedToMeCount}</Badge>
                    ) : null}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/today" className={chip(false)}>
                  <Icon name="folder" size="sm" />{' '}
                  {lang === 'fa' ? 'فضای کاری شخصی' : 'Personal workspace'}
                </Link>
              </li>
            </ul>

            <div className="mt-8">
              {current ? (
                <GroupWorkspace key={current.id} groupId={current.id} />
              ) : groupId ? (
                <ErrorState
                  title={
                    lang === 'fa' ? 'گروه مورد نظر پیدا نشد.' : 'We couldn’t find that group.'
                  }
                  message={
                    lang === 'fa'
                      ? 'ممکن است از آن خارج شده باشید یا حذف شده باشد.'
                      : 'You may have left it, or it was deleted.'
                  }
                  onRetry={() => nav('/groups')}
                />
              ) : (
                <EmptyState
                  title={lang === 'fa' ? 'هنوز گروهی وجود ندارد.' : 'No groups yet.'}
                  action={
                    <Button variant="primary" leadingIcon="add" onClick={() => nav('/groups/new')}>
                      {lang === 'fa' ? 'اولین گروه خود را بسازید' : 'Create your first group'}
                    </Button>
                  }
                >
                  {lang === 'fa'
                    ? 'گروه یک فضای کاری مشترک برای اعضای تیم است. وظایف شخصی خصوصی می‌مانند و وظایف گروه با اعضا به اشتراک گذاشته می‌شوند.'
                    : 'A group is a shared space for a team. Personal tasks stay private; group tasks are shared with its members.'}
                </EmptyState>
              )}
            </div>
          </>
        )}
      </div>
    </PageContainer>
  );
}
