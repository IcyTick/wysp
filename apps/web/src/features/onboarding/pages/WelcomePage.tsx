import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import spiritSvg from '@/assets/wysp-spirit.svg';
import { Button, Card, Icon, Logo, ThemeToggle } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { useLoginAsGuest } from '@/features/auth/api/session';
import { createGuestTask } from '@/features/auth/lib/guest-storage';
import { localToday } from '@/shared/lib/dates';

export function WelcomePage() {
  const nav = useNavigate();
  const loginAsGuest = useLoginAsGuest();
  const { t, lang } = useT();

  const [composerText, setComposerText] = useState(
    lang === 'fa' ? 'مطالعه فصل ۴ فردا ۱۰:۰۰ #شخصی' : 'Read chapter 4 tomorrow 10:00 #Personal',
  );

  const handleContinueAsGuest = async (taskText?: string) => {
    await loginAsGuest();
    const text = (taskText !== undefined ? taskText : composerText).trim();
    if (text) {
      try {
        createGuestTask({
          title: text,
          dueDate: localToday(),
          status: 'TODO',
          priority: 'MEDIUM',
        });
      } catch {
        /* ignore */
      }
    }
    nav(paths.today);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col justify-between p-6 md:p-12">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
          <span className="bg-surface-raised border-line text-ink-subtle hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-block">
            {t('personalWorkspace', 'Personal workspace')}
          </span>
        <ThemeToggle />
      </header>

      {/* Main Hero & Content */}
      <main className="my-12 flex flex-col gap-10">
        <div className="flex flex-col items-center gap-8 md:flex-row md:gap-12">
          <div className="text-link flex shrink-0 items-center justify-center">
            <Logo markSize={172} wordmarkClassName="hidden" />
          </div>
          <div className="text-center md:text-left rtl:md:text-right">
            <p className="text-caption text-link font-semibold uppercase tracking-wider">
              {lang === 'fa' ? 'به گوشه آرام خود خوش آمدید' : 'Welcome to your little clearing'}
            </p>
            <h1 className="text-display text-ink mt-2 font-medium">
              {t('welcomeSubtitle', 'A calmer way to plan what’s next.')}
            </h1>
            <p className="text-body text-ink-muted mt-3 max-w-xl">
              {t(
                'welcomeDesc',
                'Organise your day, capture thoughts before they slip away, and collaborate in shared spaces with calm focus.',
              )}
            </p>
          </div>
        </div>

        {/* Steps overview */}
        <div className="border-line bg-surface/50 rounded-card border p-6">
          <p className="text-caption text-ink-subtle mb-4 font-semibold uppercase tracking-wider">
            {t('gettingStarted', 'Getting started')}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="bg-nav-active text-nav-active-fg text-meta flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono">
                1
              </span>
              <div>
                <p className="text-body text-ink font-medium">
                  {t('step1Title', 'Choose your start')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('step1Desc', 'Explore as a guest or sign in.')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-surface-raised text-ink-muted text-meta flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono">
                2
              </span>
              <div>
                <p className="text-body text-ink font-medium">
                  {t('step2Title', 'Capture a first task')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('step2Desc', 'Type dates, tags, and times.')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-surface-raised text-ink-muted text-meta flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono">
                3
              </span>
              <div>
                <p className="text-body text-ink font-medium">
                  {t('step3Title', 'Settle into your flow')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('step3Desc', 'Projects, groups, and reviews.')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Step 1 Options */}
        <div>
          <p className="text-caption text-ink-subtle mb-4 font-semibold uppercase tracking-wider">
            {lang === 'fa' ? 'گام ۱ · نحوه شروع را انتخاب کنید' : 'Step 1 · Choose how to start'}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card
              padding="lg"
              className="hover:border-focus hover:ring-focus flex cursor-pointer flex-col justify-between gap-4 transition-all hover:ring-1"
              onClick={() => void handleContinueAsGuest()}
              data-testid="welcome-guest-card"
            >
              <div>
                <div className="text-ink-muted mb-2">
                  <Icon name="sparkles" size="md" />
                </div>
                <h3 className="text-heading text-ink font-medium">
                  {t('continueAsGuest', 'Continue as guest')}
                </h3>
                <p className="text-caption text-ink-muted mt-1">
                  {t('guestCardDesc', 'Keep tasks local to this device. No account required.')}
                </p>
              </div>
              <Button variant="secondary" fullWidth onClick={() => void handleContinueAsGuest()}>
                {t('enterGuestMode', 'Enter guest mode')}
              </Button>
            </Card>

            <Card
              padding="lg"
              className="hover:border-focus hover:ring-focus flex cursor-pointer flex-col justify-between gap-4 transition-all hover:ring-1"
              onClick={() => nav(paths.logIn)}
            >
              <div>
                <div className="text-ink-muted mb-2">
                  <Icon name="groups" size="md" />
                </div>
                <h3 className="text-heading text-ink font-medium">{t('signIn', 'Log in')}</h3>
                <p className="text-caption text-ink-muted mt-1">
                  {t(
                    'loginCardDesc',
                    'Access your existing tasks, projects, and shared spaces.',
                  )}
                </p>
              </div>
              <Button variant="secondary" fullWidth>
                {t('signIn', 'Sign in')}
              </Button>
            </Card>

            <Card
              padding="lg"
              className="hover:border-focus hover:ring-focus border-link flex cursor-pointer flex-col justify-between gap-4 transition-all hover:ring-1"
              onClick={() => nav(paths.signUp)}
            >
              <div>
                <div className="text-link mb-2">
                  <Icon name="add" size="md" />
                </div>
                <h3 className="text-heading text-ink font-medium">{t('signUp', 'Sign up')}</h3>
                <p className="text-caption text-ink-muted mt-1">
                  {t(
                    'signupCardDesc',
                    'Create a new account with cloud sync and group collaboration.',
                  )}
                </p>
              </div>
              <Button variant="primary" fullWidth>
                {t('signUp', 'Create account')}
              </Button>
            </Card>
          </div>
        </div>

        {/* Step 2 Composer preview */}
        <div className="border-line bg-surface/30 rounded-card border p-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-caption text-ink-subtle font-semibold uppercase tracking-wider">
              {lang === 'fa'
                ? 'پیش‌نمایش گام ۲ · ساختار ثبت سریع'
                : 'Step 2 Preview · Fast capture syntax'}
            </p>
            <button
              type="button"
              onClick={() => handleContinueAsGuest('')}
              className="text-caption text-link hover:underline cursor-pointer"
            >
              {t('skipForNow', 'Skip for now')}
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleContinueAsGuest(composerText);
            }}
            className="border-line bg-field focus-within:border-focus focus-within:ring-focus rounded-control flex items-center gap-3 border p-3 focus-within:ring-1"
          >
            <Icon name="sparkles" className="text-link shrink-0" size="sm" />
            <input
              type="text"
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setComposerText('');
                }
              }}
              className="text-body text-ink placeholder:text-ink-subtle w-full bg-transparent outline-none"
              placeholder={t('fastCaptureHint', 'A date, time, or #project — just type it.')}
            />
            <Button
              type="submit"
              variant="primary"
              className="shrink-0 text-caption h-9 px-3"
            >
              {t('enterGuestMode', 'Enter guest mode')}
            </Button>
          </form>
          <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-caption text-ink-subtle">
              {t(
                'fastCaptureDesc',
                'Just type naturally: “Review draft tomorrow 15:00 #Design”. WYSP extracts dates and tags for you.',
              )}
            </p>
            <span className="text-caption text-ink-muted shrink-0 text-right rtl:text-left">
              {t('pressEnterToAdd', 'Press Enter to save and enter · Esc to clear')}
            </span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-line text-caption text-ink-subtle flex flex-col items-center justify-between gap-4 border-t pt-6 sm:flex-row">
        <p>{t('welcomeFooter', 'Your space. Your pace.')}</p>
        <div className="flex items-center gap-4">
          <Link to={paths.logIn} className="hover:text-ink transition-colors">
            {t('signIn', 'Sign in')}
          </Link>
          <Link to={paths.signUp} className="hover:text-ink transition-colors">
            {t('signUp', 'Create account')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
