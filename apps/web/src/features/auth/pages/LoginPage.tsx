import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { ApiError } from '@/shared/api/client';
import { Alert, Button, TextField } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { useLogin, useLoginAsGuest } from '../api/session';
import { PasswordField } from '../components/AuthFields';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function LoginPage() {
  const login = useLogin();
  const loginAsGuest = useLoginAsGuest();
  const nav = useNavigate();
  const { t } = useT();
  const from = (useLocation().state as { from?: string } | null)?.from ?? paths.today;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!EMAIL.test(email.trim())) next.email = t('enterValidEmail', 'Enter a valid email address.');
    if (!password) next.password = t('enterYourPassword', 'Enter your password.');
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
                      : t('somethingWentWrong', 'Something went wrong. Please try again.'),
                },
          ),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-sm" aria-labelledby="auth-title">
      <h1 id="auth-title" className="text-display text-ink font-medium">
        {t('welcomeBack', 'Welcome back.')}
      </h1>
      <p className="text-body text-ink-muted mt-3">
        {t('loginSubtitle', 'Log in to your WYSP account.')}
      </p>
      <div className="mt-8 flex flex-col gap-5">
        {errors.form ? (
          <Alert tone="error" title={t('couldntLogIn', 'Couldn’t log you in')}>
            {errors.form}
          </Alert>
        ) : null}
        <TextField
          label={t('email', 'Email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          label={t('password', 'Password')}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <div className="-mt-2 text-right rtl:text-left">
          <Link
            to={paths.forgotPassword}
            className="text-meta text-link rounded-chip font-medium hover:underline"
          >
            {t('forgotPassword', 'Forgot password?')}
          </Link>
        </div>
        <Button type="submit" variant="primary" fullWidth loading={login.isPending}>
          {login.isPending ? t('loggingIn', 'Logging in…') : t('signIn', 'Log in')}
        </Button>
        <div className="relative my-1 flex items-center justify-center">
          <div className="border-line w-full border-t" />
          <span className="bg-bg text-caption text-ink-subtle absolute px-3">
            {t('or', 'or')}
          </span>
        </div>
        <Button
          type="button"
          variant="secondary"
          fullWidth
          leadingIcon="sparkles"
          onClick={async () => {
            await loginAsGuest();
            nav(from, { replace: true });
          }}
          data-testid="login-guest-btn"
        >
          {t('continueAsGuest', 'Continue as guest')}
        </Button>
      </div>
      <p className="text-meta text-ink-muted mt-6">
        {t('savedTasksStay', 'Your saved tasks will be here when you return.')}
      </p>
      <p className="text-meta text-ink-muted mt-4">
        {t('newToWysp', 'New to WYSP?')}{' '}
        <Link to={paths.signUp} className="text-link rounded-chip font-medium hover:underline">
          {t('signUp', 'Create an account')}
        </Link>
      </p>
    </form>
  );
}
