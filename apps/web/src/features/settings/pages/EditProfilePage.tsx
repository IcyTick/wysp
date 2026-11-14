import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { useUser } from '@/features/auth/api/session';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { useUnsavedGuard } from '@/shared/hooks/useUnsavedGuard';
import { Alert, Button, Card, TextField } from '@/shared/ui';
import { useUpdateProfile } from '../hooks/queries';

export function EditProfilePage() {
  const user = useUser();
  const nav = useNavigate();
  const update = useUpdateProfile();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [error, setError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [success, setSuccess] = useState(false);

  const dirty = name.trim() !== user.name || email.trim() !== user.email;
  const guard = useUnsavedGuard(dirty);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Enter your name.');
    if (!email.trim() || !email.includes('@')) return setEmailError('Enter a valid email address.');

    setError(undefined);
    setEmailError(undefined);

    update.mutate(
      { name: name.trim(), email: email.trim().toLowerCase() },
      {
        onSuccess: () => {
          setSuccess(true);
          guard.markSaved();
          setTimeout(() => nav(paths.settings), 800);
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            if (err.code === 'EMAIL_TAKEN') {
              setEmailError('This email is already in use by another account.');
            } else {
              setError(err.fieldMessage('name') ?? err.fieldMessage('email') ?? err.message);
            }
          } else {
            setError('Could not update profile. Please try again.');
          }
        },
      },
    );
  };

  const cancel = () => {
    nav(paths.settings);
  };

  return (
    <PageContainer className="mx-auto max-w-xl">
      <BackLink to={paths.settings} label="Settings" />
      <div className="mt-4">
        <PageHeader title="Edit profile" subtitle="Keep your account details up to date." />
      </div>

      <form onSubmit={submit} noValidate className="mt-8 flex flex-col gap-6">
        {success && (
          <Alert tone="success" title="Profile saved">
            Your name and email have been updated.
          </Alert>
        )}
        {error && (
          <Alert tone="error" title="Could not save profile">
            {error}
          </Alert>
        )}

        <Card padding="lg" className="flex flex-col gap-5">
          <TextField
            id="profile-name"
            label="Name"
            value={name}
            maxLength={80}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
            helper="Your real name helps teammates recognise you."
            error={error}
            required
            data-testid="edit-profile-name"
          />

          <TextField
            id="profile-email"
            label="Email"
            type="email"
            value={email}
            maxLength={254}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailError(undefined);
            }}
            helper="Used for notifications and account recovery."
            error={emailError}
            required
            data-testid="edit-profile-email"
          />
        </Card>

        <FormActions>
          <Button variant="secondary" type="button" onClick={cancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={update.isPending}
            data-testid="profile-save"
          >
            Save profile
          </Button>
        </FormActions>
      </form>
      {guard.dialog}
    </PageContainer>
  );
}
