import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { Button, Card, ErrorState, Skeleton, useToast } from '@/shared/ui';
import { groupsApi } from '../api/groups.api';
import { ROLE_HELP, ROLE_LABEL } from '../lib/roles';
import { useRespondToInvitation } from '../hooks/queries';

/** Landing page for the link in an invitation email (the user is logged in by RequireAuth). */
export function AcceptInvitationPage() {
  const { token = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const respond = useRespondToInvitation();
  const q = useQuery({
    queryKey: ['invitations', 'preview', token],
    queryFn: () => groupsApi.previewInvitation(token),
    retry: false,
  });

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
              ? 'This invitation has expired.'
              : e?.status === 403
                ? 'This invitation is for a different email address.'
                : 'This invitation isn’t valid.'
          }
          message={e?.message}
        />
        <Button className="mt-4" onClick={() => nav('/groups')}>
          Go to Groups
        </Button>
      </PageContainer>
    );
  }
  const inv = q.data;
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Invitation"
        title={`Join ${inv.groupName}`}
        subtitle={`${inv.invitedBy.name} invited you as ${inv.role === 'ADMIN' ? 'an Admin' : 'a Member'}.`}
      />
      <Card padding="lg" className="mt-8 max-w-xl" data-testid="invitation-card">
        <p className="text-body text-ink-muted">{ROLE_HELP[inv.role]}</p>
        <p className="text-caption text-ink-subtle mt-3">
          Your personal tasks stay private. Role: {ROLE_LABEL[inv.role]}.
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            onClick={() =>
              respond.decline.mutate(inv.id, { onSuccess: () => nav('/groups', { replace: true }) })
            }
            loading={respond.decline.isPending}
          >
            Decline
          </Button>
          <Button
            variant="primary"
            loading={respond.acceptToken.isPending}
            data-testid="accept-by-link"
            onClick={() =>
              respond.acceptToken.mutate(token, {
                onSuccess: (r) => {
                  toast.show({ title: `You joined ${inv.groupName}` });
                  nav(`/groups/${r.groupId}`, { replace: true });
                },
                onError: (e) =>
                  toast.show({
                    tone: 'error',
                    title: 'Couldn’t accept the invitation',
                    description: e instanceof ApiError ? e.message : undefined,
                  }),
              })
            }
          >
            Accept invitation
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
