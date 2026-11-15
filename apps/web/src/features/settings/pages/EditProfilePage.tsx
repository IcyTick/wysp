import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { useUnsavedGuard } from '@/shared/hooks/useUnsavedGuard';
import { useT } from '@/shared/lib/i18n';
import { Alert, Button, Card, TextField } from '@/shared/ui';
import { useUpdateProfile } from '../hooks/queries';

export function EditProfilePage() {
  const { t, lang } = useT();
  const user = useUser();
  const nav = useNavigate();
  const update = useUpdateProfile();
  const isGuest = isGuestMode();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [error, setError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [success, setSuccess] = useState(false);

  const dirty = name.trim() !== user.name || (!isGuest && email.trim() !== user.email);
  const guard = useUnsavedGuard(dirty);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(lang === 'fa' ? 'نام خود را وارد کنید.' : 'Enter your name.');
    if (!isGuest && (!email.trim() || !email.includes('@')))
      return setEmailError(
        lang === 'fa' ? 'یک آدرس ایمیل معتبر وارد کنید.' : 'Enter a valid email address.',
      );

    setError(undefined);
    setEmailError(undefined);

    const payload = isGuest
      ? { name: name.trim() }
      : { name: name.trim(), email: email.trim().toLowerCase() };

    update.mutate(
      payload,
      {
        onSuccess: () => {
          setSuccess(true);
          guard.markSaved();
          setTimeout(() => nav(paths.settings), 800);
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            if (err.code === 'EMAIL_TAKEN') {
              setEmailError(
                lang === 'fa'
                  ? 'این ایمیل قبلاً توسط حساب دیگری استفاده شده است.'
                  : 'This email is already in use by another account.',
              );
            } else {
              setError(err.fieldMessage('name') ?? err.fieldMessage('email') ?? err.message);
            }
          } else {
            setError(
              lang === 'fa'
                ? 'به‌روزرسانی پروفایل ممکن نبود. لطفاً دوباره تلاش کنید.'
                : 'Could not update profile. Please try again.',
            );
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
      <BackLink to={paths.settings} label={t('nav.settings')} />
      <div className="mt-4">
        <PageHeader
          title={lang === 'fa' ? 'ویرایش پروفایل' : 'Edit profile'}
          subtitle={
            lang === 'fa'
              ? 'اطلاعات حساب کاربری خود را به‌روز نگه دارید.'
              : 'Keep your account details up to date.'
          }
        />
      </div>

      <form onSubmit={submit} noValidate className="mt-8 flex flex-col gap-6">
        {success && (
          <Alert tone="success" title={lang === 'fa' ? 'پروفایل ذخیره شد' : 'Profile saved'}>
            {lang === 'fa'
              ? isGuest
                ? 'نام شما به‌روزرسانی شد.'
                : 'نام و ایمیل شما به‌روزرسانی شدند.'
              : isGuest
                ? 'Your name has been updated.'
                : 'Your name and email have been updated.'}
          </Alert>
        )}
        {error && (
          <Alert
            tone="error"
            title={lang === 'fa' ? 'ذخیره پروفایل انجام نشد' : 'Could not save profile'}
          >
            {error}
          </Alert>
        )}

        <Card padding="lg" className="flex flex-col gap-5">
          <TextField
            id="profile-name"
            label={lang === 'fa' ? 'نام' : 'Name'}
            value={name}
            maxLength={80}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
            helper={
              lang === 'fa'
                ? 'نام واقعی شما کمک می‌کند هم‌تیمی‌هایتان شما را بشناسند.'
                : 'Your real name helps teammates recognise you.'
            }
            error={error}
            required
            data-testid="edit-profile-name"
          />

          {!isGuest && (
            <TextField
              id="profile-email"
              label={lang === 'fa' ? 'ایمیل' : 'Email'}
              type="email"
              value={email}
              maxLength={254}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(undefined);
              }}
              helper={
                lang === 'fa'
                  ? 'برای اعلان‌ها و بازیابی حساب کاربری استفاده می‌شود.'
                  : 'Used for notifications and account recovery.'
              }
              error={emailError}
              required
              data-testid="edit-profile-email"
            />
          )}
        </Card>

        <FormActions>
          <Button variant="secondary" type="button" onClick={cancel}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={update.isPending}
            data-testid="profile-save"
          >
            {lang === 'fa' ? 'ذخیره پروفایل' : 'Save profile'}
          </Button>
        </FormActions>
      </form>
      {guard.dialog}
    </PageContainer>
  );
}
