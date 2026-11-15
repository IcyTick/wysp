import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { post } from '@/shared/api/client';
import { Alert, Button, TextField } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function ForgotPasswordPage() {
  const nav = useNavigate();
  const { t, lang } = useT();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError(t('enterValidEmail', 'Enter a valid email address.'));
      return;
    }

    setError(undefined);
    setLoading(true);
    try {
      await post('/v1/auth/forgot-password', { email: email.trim().toLowerCase() });
      nav(`${paths.forgotPasswordSent}?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch {
      // Non-disclosing; navigate anyway or report network failure
      nav(`${paths.forgotPasswordSent}?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-sm" aria-labelledby="auth-title">
      <h1 id="auth-title" className="text-display text-ink font-medium">
        {t('resetPasswordTitle', 'Reset your password.')}
      </h1>
      <p className="text-body text-ink-muted mt-3">
        {t(
          'resetPasswordSubtitle',
          'Enter your account email to receive a password reset link.',
        )}
      </p>

      <div className="mt-8 flex flex-col gap-5">
        {error && (
          <Alert tone="error" title={t('invalidEmailAlert', 'Invalid email')}>
            {error}
          </Alert>
        )}

        <TextField
          id="forgot-email"
          label={t('email', 'Email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(undefined);
          }}
          error={error}
          required
          data-testid="forgot-password-email"
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          loading={loading}
          data-testid="send-reset-link"
        >
          {loading ? t('sending', 'Sending…') : t('sendResetLink', 'Send reset link')}
        </Button>
      </div>

      <p className="text-meta text-ink-muted mt-6 text-center">
        {lang === 'fa' ? 'رمز عبور را به یاد آوردید؟ ' : 'Remembered your password? '}
        <Link to={paths.logIn} className="text-link rounded-chip font-medium hover:underline">
          {t('backToSignIn', 'Back to log in')}
        </Link>
      </p>

      <p className="text-caption text-ink-subtle mt-4 text-center">
        {t('privacyNote', 'We respect your privacy and will never share your email.')}
      </p>
    </form>
  );
}
