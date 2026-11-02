import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { ApiError } from '@/shared/api/client';
import { Alert, Button, TextField } from '@/shared/ui';
import { useRegister } from '../api/session';
import { PasswordField } from '../components/AuthFields';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
type Errors = Partial<Record<'name' | 'email' | 'password' | 'form', string>>;

export function SignUpPage() {
  const register = useRegister();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!EMAIL.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    register.mutate(
      { name: name.trim(), email: email.trim(), password },
      {
        onSuccess: () => nav(paths.today, { replace: true }),
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'EMAIL_TAKEN')
            setErrors({ email: 'An account with this email already exists. Try logging in.' });
          else if (err instanceof ApiError && err.details.length)
            setErrors({
              name: err.fieldMessage('name'),
              email: err.fieldMessage('email'),
              password: err.fieldMessage('password'),
            });
          else
            setErrors({
              form:
                err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
            });
        },
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-sm" aria-labelledby="auth-title">
      <h1 id="auth-title" className="text-display text-ink font-medium">
        Make room for what’s next.
      </h1>
      <p className="text-body text-ink-muted mt-3">Create your WYSP account.</p>
      <div className="mt-8 flex flex-col gap-5">
        {errors.form ? (
          <Alert tone="error" title="Couldn’t create your account">
            {errors.form}
          </Alert>
        ) : null}
        <TextField
          label="Name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          helper="Use at least 8 characters."
        />
        <Button type="submit" variant="primary" fullWidth loading={register.isPending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </div>
      <p className="text-meta text-ink-muted mt-6">
        With an account, your tasks are saved across devices. Personal tasks are private; group
        tasks stay separate.
      </p>
      <p className="text-meta text-ink-muted mt-4">
        Already have an account?{' '}
        <Link to={paths.logIn} className="text-link rounded-chip font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
