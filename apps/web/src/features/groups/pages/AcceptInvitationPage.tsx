import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { paths } from '@/app/router/paths';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { useT } from '@/shared/lib/i18n';
import { Alert, Button, Card, ErrorState, Skeleton, useToast } from '@/shared/ui';
import { groupsApi } from '../api/groups.api';
import { ROLE_HELP, ROLE_LABEL } from '../lib/roles';
import { useRespondToInvitation } from '../hooks/queries';

/** Landing page for the link in an invitation email (the user is logged in by RequireAuth). */
export function AcceptInvitationPage() {
  const { lang } = useT();
  const { token = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const respond = useRespondToInvitation();
  const isGuest = isGuestMode();
  const q = useQuery({
    queryKey: ['invitations', 'preview', token],
    queryFn: () => groupsApi.previewInvitation(token),
    retry: false,
    enabled: !isGuest,
  });

  if (isGuest) {
    return (
      <PageContainer className="mx-auto max-w-xl" data-testid="guest-invitation-limited">
        <PageHeader
          eyebrow={lang === 'fa' ? 'حالت مهمان' : 'Guest mode'}
          title={
            lang === 'fa'
              ? 'پذیرش دعوت‌نامه نیازمند حساب کاربری است'
              : 'Sign in to accept invitation'
          }
          subtitle={
            lang === 'fa'
              ? 'دعوت‌نامه‌های گروه به یک آدرس ایمیل مشخص ارسال می‌شوند. برای پیوستن به گروه، لطفاً با ایمیل دعوت‌شده وارد شوید یا یک حساب کاربری بسازید.'
              : 'Group invitations are tied to a verified email address. To join this group, please log in or create an account with the invited email.'
          }
        />
        <Card padding="lg" className="mt-8 flex flex-col gap-4">
          <Alert tone="warning" title={lang === 'fa' ? 'دسترسی محدود' : 'Limited access'}>
            {lang === 'fa'
              ? 'در حالت مهمان امکان پیوستن به گروه‌های اشتراکی وجود ندارد.'
              : 'Joining shared groups is not available in guest mode.'}
          </Alert>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              leadingIcon="sparkles"
              onClick={() =>
                nav(`${paths.signUp}?from=${encodeURIComponent(window.location.pathname)}`)
              }
            >
              {lang === 'fa' ? 'ایجاد حساب کاربری' : 'Create account'}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                nav(`${paths.logIn}?from=${encodeURIComponent(window.location.pathname)}`)
              }
            >
              {lang === 'fa' ? 'ورود به حساب' : 'Log in'}
            </Button>
            <Button variant="ghost" onClick={() => nav(paths.today)}>
              {lang === 'fa' ? 'بازگشت به وظایف من' : 'Back to my tasks'}
            </Button>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (q.isPending)
    return (
      <PageContainer aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-32 max-w-xl" />
      </PageContainer>
    );
  if (q.isError || !q.data) {
    const e = q.error instanceof ApiError ? q.error : null;
    return (
      <PageContainer>
        <ErrorState
          title={
            e?.code === 'INVITATION_EXPIRED'
              ? lang === 'fa'
                ? 'این دعوت‌نامه منقضی شده است.'
                : 'This invitation has expired.'
              : e?.status === 403
                ? lang === 'fa'
                  ? 'این دعوت‌نامه برای آدرس ایمیل دیگری است.'
                  : 'This invitation is for a different email address.'
                : lang === 'fa'
                  ? 'این دعوت‌نامه معتبر نیست.'
                  : 'This invitation isn’t valid.'
          }
          message={e?.message}
        />
        <Button className="mt-4" onClick={() => nav('/groups')}>
          {lang === 'fa' ? 'رفتن به گروه‌ها' : 'Go to Groups'}
        </Button>
      </PageContainer>
    );
  }
  const inv = q.data;
  return (
    <PageContainer>
      <PageHeader
        eyebrow={lang === 'fa' ? 'دعوت‌نامه' : 'Invitation'}
        title={lang === 'fa' ? `پیوستن به ${inv.groupName}` : `Join ${inv.groupName}`}
        subtitle={
          lang === 'fa'
            ? `${inv.invitedBy.name} شما را به عنوان ${inv.role === 'ADMIN' ? 'مدیر' : 'عضو'} دعوت کرده است.`
            : `${inv.invitedBy.name} invited you as ${inv.role === 'ADMIN' ? 'an Admin' : 'a Member'}.`
        }
      />
      <Card padding="lg" className="mt-8 max-w-xl" data-testid="invitation-card">
        <p className="text-body text-ink-muted">
          {inv.role === 'ADMIN'
            ? lang === 'fa'
              ? 'می‌تواند اعضا، وظایف گروه و پروژه‌ها را مدیریت کند.'
              : ROLE_HELP.ADMIN
            : lang === 'fa'
              ? 'می‌تواند کارهای محول‌شده به خود را ببیند و به‌روزرسانی کند.'
              : ROLE_HELP.MEMBER}
        </p>
        <p className="text-caption text-ink-subtle mt-3">
          {lang === 'fa'
            ? `وظایف شخصی شما خصوصی می‌مانند. نقش: ${inv.role === 'ADMIN' ? 'مدیر' : 'عضو'}.`
            : `Your personal tasks stay private. Role: ${ROLE_LABEL[inv.role]}.`}
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            onClick={() =>
              respond.decline.mutate(inv.id, { onSuccess: () => nav('/groups', { replace: true }) })
            }
            loading={respond.decline.isPending}
          >
            {lang === 'fa' ? 'رد' : 'Decline'}
          </Button>
          <Button
            variant="primary"
            loading={respond.acceptToken.isPending}
            data-testid="accept-by-link"
            onClick={() =>
              respond.acceptToken.mutate(token, {
                onSuccess: (r) => {
                  toast.show({
                    title:
                      lang === 'fa'
                        ? `شما به گروه ${inv.groupName} پیوستید`
                        : `You joined ${inv.groupName}`,
                  });
                  nav(`/groups/${r.groupId}`, { replace: true });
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
            {lang === 'fa' ? 'پذیرش دعوت‌نامه' : 'Accept invitation'}
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
