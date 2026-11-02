import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { ApiError } from '@/shared/api/client';
import { Alert, Button, TextField } from '@/shared/ui';
import { useLogin } from '../api/session';
import { PasswordField } from '../components/AuthFields';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function LoginPage() {
  const login = useLogin();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? paths.today;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!EMAIL.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;
    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: () => nav(from, { replace: true }),
        onError: (err) =>
          setErrors(
            err instanceof ApiError && err.code === 'INVALID_CREDENTIALS'
              ? { form: err.message }
              : {
                  form:
                    err instanceof ApiError
                      ? err.message
                      : 'Something went wrong. Please try again.',
                },
          ),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-sm" aria-labelledby="auth-title">
      <h1 id="auth-title" className="text-display text-ink font-medium">
        Welcome back.
      </h1>
      <p className="text-body text-ink-muted mt-3">Log in to your WYSP account.</p>
      <div className="mt-8 flex flex-col gap-5">
        {errors.form ? (
          <Alert tone="error" title="Couldn’t log you in">
            {errors.form}
          </Alert>
        ) : null}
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
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <div className="-mt-2 text-right">
          <Link
            to={paths.forgotPassword}
            className="text-meta text-link rounded-chip font-medium hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="primary" fullWidth loading={login.isPending}>
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </div>
      <p className="text-meta text-ink-muted mt-6">
        Your saved tasks will be here when you return.
      </p>
      <p className="text-meta text-ink-muted mt-4">
        New to WYSP?{' '}
        <Link to={paths.signUp} className="text-link rounded-chip font-medium hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
