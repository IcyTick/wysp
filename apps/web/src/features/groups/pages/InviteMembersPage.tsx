import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { GroupRole } from '@wysp/shared';
import { paths } from '@/app/router/paths';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  ListSkeleton,
  TextField,
  useToast,
} from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { InvitationRow, MemberRow } from '../components/GroupParts';
import { ROLE_HELP } from '../lib/roles';
import { useGroup, useInvite, useRevokeInvitation } from '../hooks/queries';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Add members by email invitation (admins). Access begins only after the invitee accepts. */
export function InviteMembersPage() {
  const { t, lang } = useT();
  const { groupId = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const user = useUser();
  const isGuest = isGuestMode();
  const { data: group, isPending, isError, error, refetch } = useGroup(groupId);
  const invite = useInvite(groupId);
  const revoke = useRevokeInvitation(groupId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<GroupRole>('MEMBER');
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState<{ email: string; role: GroupRole } | null>(null);

  if (isGuest) {
    return (
      <PageContainer className="mx-auto max-w-xl">
        <BackLink to="/groups" label={lang === 'fa' ? 'گروه‌ها' : 'Groups'} />
        <Card padding="lg" className="mt-8 flex flex-col gap-4">
          <Alert tone="warning" title={lang === 'fa' ? 'دسترسی محدود' : 'Limited access'}>
            {lang === 'fa'
              ? 'دعوت از اعضا در حالت مهمان مجاز نیست. لطفاً برای مدیریت دسترسی‌ها وارد حساب خود شوید یا ثبت‌نام کنید.'
              : 'Inviting members is not permitted in guest mode. Please sign in or create an account to manage groups.'}
          </Alert>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="primary" leadingIcon="sparkles" onClick={() => nav(paths.signUp)}>
              {lang === 'fa' ? 'ایجاد حساب کاربری' : 'Create account'}
            </Button>
            <Button variant="ghost" onClick={() => nav('/groups')}>
              {lang === 'fa' ? 'بازگشت به گروه‌ها' : 'Back to Groups'}
            </Button>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (isPending)
    return (
      <PageContainer aria-busy="true">
        <ListSkeleton rows={3} />
      </PageContainer>
    );
  if (isError || !group) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <PageContainer>
        <ErrorState
          title={gone ? (lang === 'fa' ? 'گروه مورد نظر پیدا نشد.' : 'We couldn’t find that group.') : (lang === 'fa' ? 'بارگیری این گروه امکان‌پذیر نبود.' : 'Couldn’t load this group.')}
          onRetry={gone ? () => nav('/groups') : () => void refetch()}
        />
      </PageContainer>
    );
  }
  if (group.role !== 'ADMIN' || group.isPersonal) {
    return (
      <PageContainer>
        <BackLink to={`/groups/${group.id}`} label={lang === 'fa' ? 'گروه' : 'Group'} />
        <ErrorState
          title={lang === 'fa' ? 'فقط مدیران گروه می‌توانند افراد را دعوت کنند.' : 'Only group admins can invite people.'}
          message={
            group.isPersonal
              ? lang === 'fa'
                ? 'فضای کاری شخصی قابل اشتراک‌گذاری نیست.'
                : 'A personal workspace can’t be shared.'
              : lang === 'fa'
                ? 'از یکی از مدیران این گروه بخواهید دعوت‌نامه بفرستد.'
                : 'Ask an admin of this group to send the invitation.'
          }
        />
        <Button className="mt-4" onClick={() => nav(`/groups/${group.id}`)}>
          {lang === 'fa' ? 'بازگشت به گروه' : 'Back to the group'}
        </Button>
      </PageContainer>
    );
  }

  const api = invite.error instanceof ApiError ? invite.error : null;
  const emailError =
    touched && !EMAIL.test(email.trim())
      ? lang === 'fa'
        ? 'یک آدرس ایمیل معتبر مانند name@example.com وارد کنید.'
        : 'Enter a valid email address, such as name@example.com.'
      : api?.fieldMessage('email');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL.test(email.trim())) return;
    invite.mutate(
      { email: email.trim(), role },
      {
        onSuccess: (inv) => {
          setSent({ email: inv.email, role: inv.role });
          setEmail('');
          setTouched(false);
        },
      },
    );
  };

  return (
    <PageContainer className="md:max-w-5xl">
      <BackLink to={`/groups/${group.id}`} label={group.name} />
      <PageHeader
        eyebrow={lang === 'fa' ? `گروه‌ها · ${group.name}` : `Groups · ${group.name}`}
        title={lang === 'fa' ? 'دعوت از اعضا' : 'Invite members'}
        subtitle={
          lang === 'fa'
            ? `افراد را به «${group.name}» دعوت کنید. وظایف شخصی خصوصی می‌مانند.`
            : `Bring people into ${group.name}. Personal tasks stay private.`
        }
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to={`/groups/${group.id}`}
          className="text-meta bg-nav-active text-nav-active-fg rounded-chip inline-flex h-9 items-center px-3 font-medium"
        >
          {lang === 'fa' ? 'گروه: ' : 'Group: '}{group.name}
        </Link>
        <span className="text-meta border-line text-ink-muted rounded-chip inline-flex h-9 items-center border px-3">
          {user.name} · {lang === 'fa' ? 'مدیر' : 'Admin'}
        </span>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {sent ? (
            <Alert
              tone="success"
              title={lang === 'fa' ? 'دعوت‌نامه ارسال شد' : 'Invitation sent'}
              className="max-md:sticky"
            >
              {lang === 'fa'
                ? `دعوت‌نامه برای ${sent.email} به عنوان ${sent.role === 'ADMIN' ? 'مدیر' : 'عضو'} ارسال شد. دسترسی پس از پذیرش فعال می‌شود.`
                : `${sent.email} has been invited as ${sent.role === 'ADMIN' ? 'an Admin' : 'a Member'}. Access begins only after they accept.`}
            </Alert>
          ) : null}
          <form
            onSubmit={submit}
            noValidate
            aria-label={lang === 'fa' ? 'ارسال دعوت‌نامه ایمیلی' : 'Send an email invitation'}
            data-testid="invite-form"
            className="flex flex-col gap-5"
          >
            <h2 className="text-heading font-medium">
              {lang === 'fa' ? 'ارسال دعوت‌نامه ایمیلی' : 'Send an email invitation'}
            </h2>
            {api && !api.details.length ? (
              <Alert
                tone="error"
                title={lang === 'fa' ? 'دعوت‌نامه ارسال نشد' : 'The invitation wasn’t sent'}
              >
                {api.message}
              </Alert>
            ) : null}
            <TextField
              label={lang === 'fa' ? 'آدرس ایمیل' : 'Email address'}
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSent(null);
              }}
              error={emailError}
              placeholder="name@example.com"
            />
            <fieldset className="flex flex-col gap-3">
              <legend className="text-meta text-ink-muted font-medium">
                {lang === 'fa' ? 'نقش دعوت‌شونده' : 'Invitation role'}
              </legend>
              <div
                role="radiogroup"
                aria-label={lang === 'fa' ? 'نقش دعوت‌شونده' : 'Invitation role'}
                className="grid gap-3 md:grid-cols-2"
              >
                {(['MEMBER', 'ADMIN'] as const).map((r) => (
                  <label
                    key={r}
                    className={cn(
                      'rounded-card has-[:focus-visible]:outline-focus border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
                      role === r
                        ? 'border-focus bg-nav-active/40'
                        : 'border-line bg-surface hover:border-line-strong',
                      'cursor-pointer',
                    )}
                  >
                    <input
                      type="radio"
                      name="invite-role"
                      value={r}
                      checked={role === r}
                      onChange={() => setRole(r)}
                      className="sr-only"
                    />
                    <span className="text-body flex items-center gap-2 font-medium">
                      {r === 'ADMIN' ? (lang === 'fa' ? 'مدیر' : 'Admin') : (lang === 'fa' ? 'عضو' : 'Member')}{' '}
                      {role === r ? (
                        <Badge variant="primary" icon="check">
                          {lang === 'fa' ? 'انتخاب‌شده' : 'Selected'}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="text-caption text-ink-muted mt-1 block">
                      {r === 'ADMIN'
                        ? lang === 'fa'
                          ? 'می‌تواند اعضا، وظایف گروه و پروژه‌ها را مدیریت کند.'
                          : ROLE_HELP.ADMIN
                        : lang === 'fa'
                          ? 'می‌تواند کارهای محول‌شده به خود را ببیند و به‌روزرسانی کند.'
                          : ROLE_HELP.MEMBER}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <FormActions>
              <Button onClick={() => nav(`/groups/${group.id}`)} data-testid="form-cancel">
                {sent ? (lang === 'fa' ? 'تکمیل' : 'Done') : t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={invite.isPending}
                data-testid="form-submit"
              >
                {invite.isPending
                  ? lang === 'fa'
                    ? 'در حال ارسال…'
                    : 'Sending…'
                  : lang === 'fa'
                    ? 'ارسال دعوت‌نامه'
                    : 'Send invitation'}
              </Button>
            </FormActions>
            <p className="text-caption text-ink-subtle">
              {lang === 'fa'
                ? 'دعوت‌نامه‌ها پس از ۷ روز منقضی می‌شوند. دسترسی تنها پس از پذیرش دعوت آغاز می‌شود.'
                : 'Invitations expire after 7 days. Access begins only after the invitation is accepted.'}
            </p>
          </form>
        </div>

        <aside
          className="flex min-w-0 flex-col gap-6"
          aria-label={lang === 'fa' ? 'اعضا و دعوت‌های در انتظار' : 'Members and pending invitations'}
        >
          <section>
            <h2 className="text-body mb-3 flex items-baseline justify-between font-semibold">
              {lang === 'fa' ? `اعضای ${group.name}` : `${group.name} members`}{' '}
              <span className="text-caption text-ink-muted font-normal">
                {lang === 'fa' ? `${group.memberCount} کل` : `${group.memberCount} total`}
              </span>
            </h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {group.members.map((m) => (
                <MemberRow
                  key={m.userId}
                  member={m}
                  meId={user.id}
                  canManage={false}
                  onChangeRole={() => undefined}
                  onRemove={() => undefined}
                />
              ))}
            </ul>
          </section>
          <section data-testid="pending-invitations">
            <h2 className="text-body mb-3 flex items-baseline justify-between font-semibold">
              {lang === 'fa' ? 'دعوت‌های در انتظار' : 'Pending invitations'}{' '}
              <span className="text-caption text-ink-muted font-normal">
                {lang === 'fa'
                  ? `${group.invitations.length} در انتظار`
                  : `${group.invitations.length} pending`}
              </span>
            </h2>
            {group.invitations.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {group.invitations.map((i) => (
                  <InvitationRow
                    key={i.id}
                    invitation={i}
                    onRevoke={() =>
                      revoke.mutate(i.id, {
                        onSuccess: () =>
                          toast.show({
                            title: lang === 'fa' ? 'دعوت‌نامه لغو شد' : 'Invitation cancelled',
                            description: i.email,
                          }),
                        onError: (e) =>
                          toast.show({
                            tone: 'error',
                            title:
                              lang === 'fa'
                                ? 'لغو دعوت‌نامه انجام نشد'
                                : 'Couldn’t cancel the invitation',
                            description: e instanceof ApiError ? e.message : undefined,
                          }),
                      })
                    }
                  />
                ))}
              </ul>
            ) : (
              <Card padding="md">
                <p className="text-meta text-ink-muted">
                  {lang === 'fa' ? 'هیچ دعوتی در انتظار نیست.' : 'No pending invitations.'}
                </p>
              </Card>
            )}
          </section>
        </aside>
      </div>
    </PageContainer>
  );
}
