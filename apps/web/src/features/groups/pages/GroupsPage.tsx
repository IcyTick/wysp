import { Link, useNavigate, useParams } from 'react-router';
import { PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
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
  const { groupId } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const groups = useGroups();
  const invitations = useMyInvitations();
  const respond = useRespondToInvitation();

  const shared = (groups.data ?? []).filter((g) => !g.isPersonal);
  const current = shared.find((g) => g.id === groupId) ?? (groupId ? undefined : shared[0]);

  return (
    <PageContainer>
      <PageHeader
        title="Groups"
        subtitle="Shared workspaces for teams, projects, and collaborators."
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => nav('/groups/new')}
            data-testid="create-group"
          >
            Create group
          </Button>
        }
      />

      {invitations.data?.length ? (
        <section className="mt-6" aria-label="Invitations for you" data-testid="my-invitations">
          {invitations.data.map((inv) => (
            <Card
              key={inv.id}
              padding="md"
              className="border-focus mb-3 flex flex-wrap items-center gap-3"
              data-testid="my-invitation"
            >
              <Icon name="invite" className="text-link" />
              <p className="text-body min-w-0 flex-1">
                <span className="font-medium">{inv.invitedBy.name}</span> invited you to join{' '}
                <span className="font-medium">{inv.groupName}</span> as{' '}
                {ROLE_LABEL[inv.role].toLowerCase() === 'admin' ? 'an admin' : 'a member'}.
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    respond.decline.mutate(inv.id, {
                      onSuccess: () => toast.show({ title: 'Invitation declined' }),
                    })
                  }
                  loading={respond.decline.isPending}
                >
                  Decline
                </Button>
                <Button
                  variant="primary"
                  loading={respond.accept.isPending}
                  data-testid="accept-invitation"
                  onClick={() =>
                    respond.accept.mutate(inv.id, {
                      onSuccess: (r) => {
                        toast.show({ title: `You joined ${inv.groupName}` });
                        nav(`/groups/${r.groupId}`);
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
                  Accept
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
          <ErrorState title="Couldn’t load your groups." onRetry={() => void groups.refetch()} />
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
                    <Icon name="folderOpen" size="sm" /> {g.id === current?.id ? 'Group: ' : ''}
                    {g.name}
                    {g.assignedToMeCount ? (
                      <Badge variant="primary">{g.assignedToMeCount}</Badge>
                    ) : null}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/today" className={chip(false)}>
                  <Icon name="folder" size="sm" /> Personal workspace
                </Link>
              </li>
              {current?.role === 'ADMIN' ? (
                <li>
                  <Link to={`/groups/${current.id}/invite`} className={chip(false)}>
                    <Icon name="invite" size="sm" /> Invite members
                  </Link>
                </li>
              ) : null}
            </ul>

            <div className="mt-8">
              {current ? (
                <GroupWorkspace key={current.id} groupId={current.id} />
              ) : groupId ? (
                <ErrorState
                  title="We couldn’t find that group."
                  message="You may have left it, or it was deleted."
                  onRetry={() => nav('/groups')}
                />
              ) : (
                <EmptyState
                  title="No groups yet."
                  action={
                    <Button variant="primary" leadingIcon="add" onClick={() => nav('/groups/new')}>
                      Create your first group
                    </Button>
                  }
                >
                  A group is a shared space for a team. Personal tasks stay private; group tasks are
                  shared with its members.
                </EmptyState>
              )}
            </div>
          </>
        )}
      </div>
    </PageContainer>
  );
}
