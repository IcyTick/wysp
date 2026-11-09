import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { GroupRole } from '@wysp/shared';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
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
import { InvitationRow, MemberRow } from '../components/GroupParts';
import { ROLE_HELP, ROLE_LABEL } from '../lib/roles';
import { useGroup, useInvite, useRevokeInvitation } from '../hooks/queries';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Add members by email invitation (admins). Access begins only after the invitee accepts. */
export function InviteMembersPage() {
  const { groupId = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const user = useUser();
  const { data: group, isPending, isError, error, refetch } = useGroup(groupId);
  const invite = useInvite(groupId);
  const revoke = useRevokeInvitation(groupId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<GroupRole>('MEMBER');
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState<{ email: string; role: GroupRole } | null>(null);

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
          title={gone ? 'We couldn’t find that group.' : 'Couldn’t load this group.'}
          onRetry={gone ? () => nav('/groups') : () => void refetch()}
        />
      </PageContainer>
    );
  }
  if (group.role !== 'ADMIN' || group.isPersonal) {
    return (
      <PageContainer>
        <BackLink to={`/groups/${group.id}`} label="Group" />
        <ErrorState
          title="Only group admins can invite people."
          message={
            group.isPersonal
              ? 'A personal workspace can’t be shared.'
              : 'Ask an admin of this group to send the invitation.'
          }
        />
        <Button className="mt-4" onClick={() => nav(`/groups/${group.id}`)}>
          Back to the group
        </Button>
      </PageContainer>
    );
  }

  const api = invite.error instanceof ApiError ? invite.error : null;
  const emailError =
    touched && !EMAIL.test(email.trim())
      ? 'Enter a valid email address, such as name@example.com.'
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
        eyebrow={`Groups · ${group.name}`}
        title="Invite members"
        subtitle={`Bring people into ${group.name}. Personal tasks stay private.`}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to={`/groups/${group.id}`}
          className="text-meta bg-nav-active text-nav-active-fg rounded-chip inline-flex h-9 items-center px-3 font-medium"
        >
          Group: {group.name}
        </Link>
        <span className="text-meta border-line text-ink-muted rounded-chip inline-flex h-9 items-center border px-3">
          {user.name} · Admin
        </span>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {sent ? (
            <Alert tone="success" title="Invitation sent" className="max-md:sticky">
              {sent.email} has been invited as {sent.role === 'ADMIN' ? 'an Admin' : 'a Member'}.
              Access begins only after they accept.
            </Alert>
          ) : null}
          <form
            onSubmit={submit}
            noValidate
            aria-label="Send an email invitation"
            data-testid="invite-form"
            className="flex flex-col gap-5"
          >
            <h2 className="text-heading font-medium">Send an email invitation</h2>
            {api && !api.details.length ? (
              <Alert tone="error" title="The invitation wasn’t sent">
                {api.message}
              </Alert>
            ) : null}
            <TextField
              label="Email address"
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
              <legend className="text-meta text-ink-muted font-medium">Invitation role</legend>
              <div
                role="radiogroup"
                aria-label="Invitation role"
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
                      {ROLE_LABEL[r]}{' '}
                      {role === r ? (
                        <Badge variant="primary" icon="check">
                          Selected
                        </Badge>
                      ) : null}
                    </span>
                    <span className="text-caption text-ink-muted mt-1 block">{ROLE_HELP[r]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <FormActions>
              <Button onClick={() => nav(`/groups/${group.id}`)} data-testid="form-cancel">
                {sent ? 'Done' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={invite.isPending}
                data-testid="form-submit"
              >
                {invite.isPending ? 'Sending…' : 'Send invitation'}
              </Button>
            </FormActions>
            <p className="text-caption text-ink-subtle">
              Invitations expire after 7 days. Access begins only after the invitation is accepted.
            </p>
          </form>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Members and pending invitations">
          <section>
            <h2 className="text-body mb-3 flex items-baseline justify-between font-semibold">
              {group.name} members{' '}
              <span className="text-caption text-ink-muted font-normal">
                {group.memberCount} total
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
              Pending invitations{' '}
              <span className="text-caption text-ink-muted font-normal">
                {group.invitations.length} pending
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
                          toast.show({ title: 'Invitation cancelled', description: i.email }),
                        onError: (e) =>
                          toast.show({
                            tone: 'error',
                            title: 'Couldn’t cancel the invitation',
                            description: e instanceof ApiError ? e.message : undefined,
                          }),
                      })
                    }
                  />
                ))}
              </ul>
            ) : (
              <Card padding="md">
                <p className="text-meta text-ink-muted">No pending invitations.</p>
              </Card>
            )}
          </section>
        </aside>
      </div>
    </PageContainer>
  );
}
