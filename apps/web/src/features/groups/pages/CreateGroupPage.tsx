import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { GROUP_LIMITS } from '@wysp/shared';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { useUnsavedGuard } from '@/shared/hooks/useUnsavedGuard';
import { Alert, Avatar, Badge, Button, Card, TextArea, TextField, useToast } from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { useCreateGroup } from '../hooks/queries';

const initial = { name: '', description: '' };

export function CreateGroupPage() {
  const nav = useNavigate();
  const toast = useToast();
  const user = useUser();
  const create = useCreateGroup();
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState(false);
  const dirty = useMemo(() => JSON.stringify(v) !== JSON.stringify(initial), [v]);
  const guard = useUnsavedGuard(dirty);

  const api = create.error instanceof ApiError ? create.error : null;
  const nameLocal =
    touched && !v.name.trim() ? 'Enter a group name before creating the group.' : undefined;
  const nameError = nameLocal ?? api?.fieldMessage('name');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!v.name.trim()) return;
    create.mutate(
      { name: v.name.trim(), description: v.description.trim() || null },
      {
        onSuccess: (g) => {
          guard.markSaved();
          toast.show({
            title: 'Group created',
            description: `${g.name} is ready. Invite people when you’re ready.`,
          });
          nav(`/groups/${g.id}`, { replace: true });
        },
      },
    );
  };

  return (
    <PageContainer className="md:max-w-4xl lg:max-w-5xl">
      <BackLink to="/groups" label="Groups" />
      <PageHeader
        eyebrow="Groups"
        title="Create group"
        subtitle="A separate space for shared work."
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={submit}
          noValidate
          aria-label="Create group"
          data-testid="group-form"
          className="flex flex-col gap-5"
        >
          {api && !api.details.length ? (
            <Alert tone="error" title="The group wasn’t created">
              {api.message} Your edits are still here.
            </Alert>
          ) : null}
          <TextField
            label="Group name"
            required
            autoFocus
            value={v.name}
            maxLength={GROUP_LIMITS.nameMax + 10}
            onChange={(e) => setV({ ...v, name: e.target.value })}
            error={nameError}
            helper="Required · 1–80 characters"
            placeholder="e.g. Brand team"
          />
          <TextArea
            label="Description"
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
            error={api?.fieldMessage('description')}
            placeholder="Shared work for the brand refresh, launch checklist, and concept review."
          />
          <Card padding="md" data-testid="admin-note">
            <p className="text-meta text-ink-muted font-medium">You’ll be the group Admin</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={user.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-body truncate font-medium">{user.name}</p>
                <p className="text-caption text-ink-muted truncate">{user.email}</p>
              </div>
              <Badge variant="primary">Admin</Badge>
            </div>
            <p className="text-caption text-ink-subtle mt-3">
              Admins manage members and group tasks. You can invite people after the group is
              created.
            </p>
          </Card>
          <FormActions>
            <Button onClick={() => nav('/groups')} data-testid="form-cancel">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.isPending}
              data-testid="form-submit"
            >
              {create.isPending ? 'Creating…' : 'Create group'}
            </Button>
          </FormActions>
          {guard.dialog}
        </form>
        <aside className="max-lg:hidden">
          <Card padding="lg">
            <p className="text-heading font-medium">Shared, not mixed together</p>
            <p className="text-body text-ink-muted mt-2">
              Your personal tasks stay private. Group work lives in its own workspace, visible only
              to its members.
            </p>
          </Card>
        </aside>
      </div>
    </PageContainer>
  );
}
