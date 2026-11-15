import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/router/paths';
import { post } from '@/shared/api/client';
import { Alert, Button } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';

export function ForgotPasswordSentPage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const [sentAgain, setSentAgain] = useState(false);
  const [loading, setLoading] = useState(false);
  const { t, lang } = useT();

  const handleResend = async () => {
    if (!email || loading) return;
    setLoading(true);
    try {
      await post('/v1/auth/forgot-password', { email });
      setSentAgain(true);
    } catch {
      setSentAgain(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm" aria-labelledby="sent-title">
      <h1 id="sent-title" className="text-display text-ink font-medium">
        {t('checkInboxTitle', 'Check your inbox.')}
      </h1>
      <p className="text-body text-ink-muted mt-3">
        {t('checkInboxSubtitle', 'We’ve sent instructions to reset your password.')}
      </p>

      <div className="mt-8 flex flex-col gap-5">
        <Alert tone="success" title={t('resetLinkRequested', 'Reset link requested')}>
          {lang === 'fa' ? (
            <>
              اگر حسابی برای {email ? <span className="font-semibold">{email}</span> : 'این ایمیل'}{' '}
              وجود داشته باشد، لینک بازیابی به آن ارسال شده است.
            </>
          ) : (
            <>
              If an account exists for{' '}
              {email ? <span className="font-semibold">{email}</span> : 'that email'}, we’ve sent a
              reset link to it.
            </>
          )}
        </Alert>

        {sentAgain && (
          <Alert tone="info" title={t('linkSentAgain', 'Link sent again')}>
            {t('linkSentAgainDesc', 'We sent another reset link to your email address.')}
          </Alert>
        )}

        <Button
          type="button"
          variant="secondary"
          fullWidth
          loading={loading}
          onClick={handleResend}
          data-testid="resend-reset-link"
        >
          {loading
            ? t('sending', 'Sending…')
            : t('sendResetLinkAgain', 'Send reset link again')}
        </Button>
      </div>

      <p className="text-meta text-ink-muted mt-6 text-center">
        <Link to={paths.logIn} className="text-link rounded-chip font-medium hover:underline">
          {t('backToSignIn', 'Back to log in')}
        </Link>
      </p>
    </div>
  );
}
