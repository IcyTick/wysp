import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { GROUP_LIMITS } from '@wysp/shared';
import { paths } from '@/app/router/paths';
import { BackLink, FormActions, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { useUnsavedGuard } from '@/shared/hooks/useUnsavedGuard';
import { useT } from '@/shared/lib/i18n';
import { Alert, Avatar, Badge, Button, Card, TextArea, TextField, useToast } from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { useCreateGroup } from '../hooks/queries';

const initial = { name: '', description: '' };

export function CreateGroupPage() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const toast = useToast();
  const user = useUser();
  const isGuest = isGuestMode();
  const create = useCreateGroup();
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState(false);
  const dirty = useMemo(() => JSON.stringify(v) !== JSON.stringify(initial), [v]);
  const guard = useUnsavedGuard(dirty);

  if (isGuest) {
    return (
      <PageContainer className="mx-auto max-w-xl" data-testid="guest-create-group-blocked">
        <BackLink to="/groups" label={lang === 'fa' ? 'گروه‌ها' : 'Groups'} />
        <div className="mt-4">
          <PageHeader
            eyebrow={lang === 'fa' ? 'حالت مهمان' : 'Guest mode'}
            title={
              lang === 'fa'
                ? 'ایجاد گروه نیازمند حساب کاربری است'
                : 'Account required to create groups'
            }
            subtitle={
              lang === 'fa'
                ? 'برای ساخت فضای کاری مشترک و دعوت از اعضا، لطفاً وارد حساب خود شوید یا یک حساب کاربری بسازید.'
                : 'To create shared workspaces and invite collaborators, please sign in or create an account.'
            }
          />
        </div>
        <Card padding="lg" className="mt-8 flex flex-col gap-4">
          <Alert tone="warning" title={lang === 'fa' ? 'دسترسی محدود' : 'Limited access'}>
            {lang === 'fa'
              ? 'حالت مهمان تنها روی این دستگاه فعال است و امکان ساخت گروه‌های ابری مشترک را ندارد.'
              : 'Guest mode is device-local only and cannot host shared cloud groups.'}
          </Alert>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              leadingIcon="sparkles"
              onClick={() => nav(paths.signUp)}
              data-testid="guest-create-group-signup"
            >
              {lang === 'fa' ? 'ایجاد حساب کاربری' : 'Create account'}
            </Button>
            <Button variant="secondary" onClick={() => nav(paths.logIn)}>
              {lang === 'fa' ? 'ورود به حساب' : 'Log in'}
            </Button>
            <Button variant="ghost" onClick={() => nav('/groups')}>
              {lang === 'fa' ? 'بازگشت به گروه‌ها' : 'Back to Groups'}
            </Button>
          </div>
        </Card>
      </PageContainer>
    );
  }

  const api = create.error instanceof ApiError ? create.error : null;
  const nameLocal =
    touched && !v.name.trim()
      ? lang === 'fa'
        ? 'پیش از ایجاد گروه، نام آن را وارد کنید.'
        : 'Enter a group name before creating the group.'
      : undefined;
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
            title: lang === 'fa' ? 'گروه ایجاد شد' : 'Group created',
            description:
              lang === 'fa'
                ? `گروه «${g.name}» آماده است. اکنون می‌توانید افراد را دعوت کنید.`
                : `${g.name} is ready. Invite people when you’re ready.`,
          });
          nav(`/groups/${g.id}`, { replace: true });
        },
      },
    );
  };

  return (
    <PageContainer className="md:max-w-4xl lg:max-w-5xl">
      <BackLink to="/groups" label={lang === 'fa' ? 'گروه‌ها' : 'Groups'} />
      <PageHeader
        eyebrow={lang === 'fa' ? 'گروه‌ها' : 'Groups'}
        title={lang === 'fa' ? 'ایجاد گروه' : 'Create group'}
        subtitle={
          lang === 'fa' ? 'فضایی مجزا برای کارهای مشترک.' : 'A separate space for shared work.'
        }
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={submit}
          noValidate
          aria-label={lang === 'fa' ? 'ایجاد گروه' : 'Create group'}
          data-testid="group-form"
          className="flex flex-col gap-5"
        >
          {api && !api.details.length ? (
            <Alert
              tone="error"
              title={lang === 'fa' ? 'گروه ایجاد نشد' : 'The group wasn’t created'}
            >
              {api.message}{' '}
              {lang === 'fa' ? 'ویرایش‌های شما هنوز اینجا هستند.' : 'Your edits are still here.'}
            </Alert>
          ) : null}
          <TextField
            label={lang === 'fa' ? 'نام گروه' : 'Group name'}
            required
            autoFocus
            value={v.name}
            maxLength={GROUP_LIMITS.nameMax + 10}
            onChange={(e) => setV({ ...v, name: e.target.value })}
            error={nameError}
            helper={lang === 'fa' ? 'اجباری · ۱ تا ۸۰ نویسه' : 'Required · 1–80 characters'}
            placeholder={lang === 'fa' ? 'مثلاً تیم برندسازی' : 'e.g. Brand team'}
          />
          <TextArea
            label={lang === 'fa' ? 'توضیحات' : 'Description'}
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
            error={api?.fieldMessage('description')}
            placeholder={
              lang === 'fa'
                ? 'کارهای مشترک برای به‌روزرسانی برند، چک‌لیست انتشار و بررسی مفاهیم.'
                : 'Shared work for the brand refresh, launch checklist, and concept review.'
            }
          />
          <Card padding="md" data-testid="admin-note">
            <p className="text-meta text-ink-muted font-medium">
              {lang === 'fa' ? 'شما مدیر گروه خواهید بود' : 'You’ll be the group Admin'}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={user.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-body truncate font-medium">{user.name}</p>
                {user.email ? (
                  <p className="text-caption text-ink-muted truncate">{user.email}</p>
                ) : null}
              </div>
              <Badge variant="primary">{lang === 'fa' ? 'مدیر' : 'Admin'}</Badge>
            </div>
            <p className="text-caption text-ink-subtle mt-3">
              {lang === 'fa'
                ? 'مدیران اعضا و وظایف گروه را مدیریت می‌کنند. پس از ایجاد گروه می‌توانید افراد را دعوت کنید.'
                : 'Admins manage members and group tasks. You can invite people after the group is created.'}
            </p>
          </Card>
          <FormActions>
            <Button onClick={() => nav('/groups')} data-testid="form-cancel">
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.isPending}
              data-testid="form-submit"
            >
              {create.isPending
                ? lang === 'fa'
                  ? 'در حال ایجاد…'
                  : 'Creating…'
                : lang === 'fa'
                  ? 'ایجاد گروه'
                  : 'Create group'}
            </Button>
          </FormActions>
          {guard.dialog}
        </form>
        <aside className="max-lg:hidden">
          <Card padding="lg">
            <p className="text-heading font-medium">
              {lang === 'fa' ? 'مشترک، اما تفکیک‌شده' : 'Shared, not mixed together'}
            </p>
            <p className="text-body text-ink-muted mt-2">
              {lang === 'fa'
                ? 'وظایف شخصی شما خصوصی می‌مانند. کارهای گروهی در فضای کاری مجزا و تنها برای اعضای گروه قابل مشاهده است.'
                : 'Your personal tasks stay private. Group work lives in its own workspace, visible only to its members.'}
            </p>
          </Card>
        </aside>
      </div>
    </PageContainer>
  );
}
