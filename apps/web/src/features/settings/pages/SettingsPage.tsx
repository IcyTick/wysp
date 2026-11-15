import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { useLogout, useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { PageContainer, PageHeader } from '@/layouts';
import { useUiStore } from '@/stores/ui.store';
import { ApiError } from '@/shared/api/client';
import { useT, type Language } from '@/shared/lib/i18n';
import {
  Avatar,
  Button,
  Card,
  Icon,
  SegmentedControl,
  Switch,
  TextField,
  type SegmentOption,
} from '@/shared/ui';
import type { ThemePreference } from '@wysp/shared';
import { useUpdateProfile, useUpdateUserSettings, useUserSettings } from '../hooks/queries';

const languageOptions: SegmentOption<Language>[] = [
  { value: 'en', label: 'English', icon: 'globe' },
  { value: 'fa', label: 'فارسی (Persian)', icon: 'languages' },
];

export function SettingsPage() {
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  const isGuest = isGuestMode();
  const { t, language, setLanguage } = useT();
  const { data: settings } = useUserSettings();
  const updateSettings = useUpdateUserSettings();
  const updateProfile = useUpdateProfile();

  const themeOptions: SegmentOption<ThemePreference>[] = [
    { value: 'light', label: t('light', 'Light'), icon: 'light' },
    { value: 'dark', label: t('dark', 'Dark'), icon: 'dark' },
    { value: 'system', label: t('system', 'System'), icon: 'system' },
  ];

  // Desktop profile state
  const [profileName, setProfileName] = useState(user.name);
  const [profileEmail, setProfileEmail] = useState(user.email);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string>();
  const [profileEmailError, setProfileEmailError] = useState<string>();

  useEffect(() => {
    setProfileName(user.name);
    setProfileEmail(user.email);
  }, [user.name, user.email]);

  const currentTheme = settings?.theme ?? 'dark';
  const dueReminders = settings?.dueReminders ?? true;
  const groupAssignments = settings?.groupAssignments ?? true;
  const reduceMotion = settings?.reduceMotion ?? false;
  const alwaysShowFocus = settings?.alwaysShowFocus ?? true;
  const keyboardShortcuts = settings?.keyboardShortcuts ?? true;
  const deletionEffects = useUiStore((s) => s.deletionEffects);
  const setDeletionEffects = useUiStore((s) => s.setDeletionEffects);

  const handleThemeChange = (theme: ThemePreference) => {
    updateSettings.mutate({ theme });
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    if (isGuest && (profileName === 'Guest' || profileName === 'مهمان')) {
      setProfileName(lang === 'fa' ? 'مهمان' : 'Guest');
    }
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setProfileError(t('enterYourName', 'Enter your name.'));
      return;
    }
    if (!isGuest && (!profileEmail.trim() || !profileEmail.includes('@'))) {
      setProfileEmailError(t('enterValidEmail', 'Enter a valid email address.'));
      return;
    }

    setProfileError(undefined);
    setProfileEmailError(undefined);
    setProfileSuccess(false);

    const payload = isGuest
      ? { name: profileName.trim() }
      : { name: profileName.trim(), email: profileEmail.trim().toLowerCase() };

    updateProfile.mutate(
      payload,
      {
        onSuccess: () => {
          setProfileSuccess(true);
          setTimeout(() => setProfileSuccess(false), 4000);
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') {
            setProfileEmailError(t('emailTaken', 'This email is already in use by another account.'));
          } else if (err instanceof ApiError) {
            setProfileError(err.fieldMessage('name') ?? err.fieldMessage('email') ?? err.message);
          } else {
            setProfileError(t('couldNotSaveProfile', 'Could not save profile.'));
          }
        },
      },
    );
  };

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t('settings', 'Settings')}
        title={t('settingsTitle', 'Settings')}
        subtitle={t(
          'settingsSubtitle',
          'Edit your profile, choose your theme, and manage notifications.',
        )}
      />

      {/* Desktop view (>= 768px): 2 columns */}
      <div className="mt-8 hidden grid-cols-1 gap-6 md:grid lg:grid-cols-2">
        {/* Left Column: Language, Appearance, Notifications, Comfort */}
        <div className="flex flex-col gap-6">
          {/* Language Switch */}
          <Card padding="lg">
            <h2 className="text-heading text-ink font-medium">{t('language', 'Language')}</h2>
            <p className="text-body text-ink-muted mt-1">
              {t('languageDesc', 'Choose your preferred language.')}
            </p>
            <div className="mt-4">
              <SegmentedControl
                label="Language"
                value={language}
                onChange={handleLanguageChange}
                options={languageOptions}
              />
            </div>
          </Card>

          {/* Appearance */}
          <Card padding="lg">
            <h2 className="text-heading text-ink font-medium">{t('appearance', 'Appearance')}</h2>
            <p className="text-body text-ink-muted mt-1">
              {t('appearanceDesc', 'Choose how wysp looks on your device.')}
            </p>
            <div className="mt-4">
              <SegmentedControl
                label="Theme"
                value={currentTheme}
                onChange={handleThemeChange}
                options={themeOptions}
              />
            </div>
          </Card>

          {/* Notifications */}
          <Card padding="lg" className="flex flex-col gap-5">
            <h2 className="text-heading text-ink font-medium">
              {t('notifications', 'Notifications')}
            </h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-body text-ink font-medium">
                  {t('dueReminders', 'Due reminders')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('dueRemindersDesc', 'Notify you when a task is due.')}
                </p>
              </div>
              <Switch
                label={t('dueReminders', 'Due reminders')}
                checked={dueReminders}
                onChange={() => updateSettings.mutate({ dueReminders: !dueReminders })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">
                  {t('groupAssignments', 'Group assignments')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t(
                    'groupAssignmentsDesc',
                    'Notify when you are assigned to a task in a shared group.',
                  )}
                </p>
              </div>
              <Switch
                label={t('groupAssignments', 'Group assignments')}
                checked={groupAssignments}
                onChange={() => updateSettings.mutate({ groupAssignments: !groupAssignments })}
              />
            </div>
          </Card>

          {/* Comfort & accessibility */}
          <Card padding="lg" className="flex flex-col gap-5">
            <h2 className="text-heading text-ink font-medium">
              {t('comfort', 'Comfort & accessibility')}
            </h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-body text-ink font-medium">
                  {t('reduceMotion', 'Reduce motion')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('reduceMotionDesc', 'Turn off animated transitions where possible.')}
                </p>
              </div>
              <Switch
                label={t('reduceMotion', 'Reduce motion')}
                checked={reduceMotion}
                onChange={() => updateSettings.mutate({ reduceMotion: !reduceMotion })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">
                  {t('alwaysShowFocus', 'Visible keyboard focus')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t('alwaysShowFocusDesc', 'Keep a clear outline on focused controls.')}
                </p>
              </div>
              <Switch
                label={t('alwaysShowFocus', 'Visible keyboard focus')}
                checked={alwaysShowFocus}
                onChange={() => updateSettings.mutate({ alwaysShowFocus: !alwaysShowFocus })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">
                  {t('deletionEffects', 'Deletion effects and sound')}
                </p>
                <p className="text-caption text-ink-muted mt-0.5">
                  {t(
                    'deletionEffectsDesc',
                    'Play sound and animations when deleting tasks via drag and drop.',
                  )}
                </p>
              </div>
              <Switch
                label={t('deletionEffects', 'Deletion effects and sound')}
                checked={deletionEffects}
                onChange={() => setDeletionEffects(!deletionEffects)}
              />
            </div>
          </Card>
        </div>

        {/* Right Column: Profile & Account */}
        <div className="flex flex-col gap-6">
          {/* Profile */}
          <Card padding="lg">
            <h2 className="text-heading text-ink font-medium">{t('profile', 'Profile')}</h2>
            <form onSubmit={handleSaveProfile} noValidate className="mt-4 flex flex-col gap-4">
              <TextField
                id="settings-name"
                label={t('name', 'Name')}
                value={profileName}
                maxLength={80}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  setProfileError(undefined);
                }}
                error={profileError}
                data-testid="settings-profile-name"
              />

              {!isGuest && (
                <TextField
                  id="settings-email"
                  label={t('email', 'Email')}
                  type="email"
                  value={profileEmail}
                  maxLength={254}
                  onChange={(e) => {
                    setProfileEmail(e.target.value);
                    setProfileEmailError(undefined);
                  }}
                  error={profileEmailError}
                  data-testid="settings-profile-email"
                />
              )}

              <div className="mt-2 flex items-center justify-between gap-4">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfile.isPending}
                  data-testid="settings-save-profile"
                >
                  {t('saveProfile', 'Save profile')}
                </Button>
                {profileSuccess && (
                  <span className="text-meta text-link animate-fade-in flex items-center gap-1.5 font-medium">
                    <Icon name="check" size="sm" /> {t('settingsSaved', 'Settings saved')}
                  </span>
                )}
              </div>
            </form>
          </Card>

          {/* Account & storage */}
          <Card padding="lg" className="flex flex-col gap-4">
            <h2 className="text-heading text-ink font-medium">
              {t('accountAndStorage', 'Account & storage')}
            </h2>
            {isGuest ? (
              <>
                <div className="flex items-center gap-2">
                  <p className="text-body text-ink font-medium">
                    {user.name}
                  </p>
                  <span className="bg-amber-500/15 text-amber-500 rounded-full px-2 py-0.5 text-[10px] font-medium leading-none">
                    {t('guestMode', 'Guest mode')}
                  </span>
                </div>
                <p className="text-caption text-ink-muted">
                  {t(
                    'guestSyncPrompt',
                    'You are using WYSP in guest mode. Your tasks and settings are kept on this device only.',
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button
                    variant="primary"
                    leadingIcon="sparkles"
                    onClick={() => nav(paths.signUp)}
                  >
                    {t('signUp', 'Create account')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => nav(paths.logIn)}
                  >
                    {t('signIn', 'Log in')}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => logout.mutate()}
                    loading={logout.isPending}
                    data-testid="settings-logout"
                  >
                    {t('exitGuestMode', 'Exit guest mode')}
                  </Button>
                </div>
                <p className="text-caption text-ink-subtle border-line border-t pt-3">
                  {t('convertAccountPrompt', 'Create an account to sync your work across devices and collaborate in groups.')}
                </p>
              </>
            ) : (
              <>
                <p className="text-body text-ink font-medium">
                  {t('signedInAs', 'Signed in as')} {user.name}
                </p>
                <p className="text-caption text-ink-muted">
                  {t(
                    'syncDesc',
                    'Signed in to keep your tasks and preferences in sync across your devices.',
                  )}
                </p>
                <div className="pt-2">
                  <Button
                    variant="secondary"
                    onClick={() => logout.mutate()}
                    loading={logout.isPending}
                    data-testid="settings-logout"
                  >
                    {t('logOut', 'Log out')}
                  </Button>
                </div>
                <p className="text-caption text-ink-subtle border-line border-t pt-3">
                  {t('guestNote', 'Guest mode keeps tasks on this device only.')}
                </p>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Mobile view (< 768px): single list with drill-in navigation */}
      <div className="mt-6 flex flex-col gap-5 md:hidden">
        {/* Profile drill-in link */}
        <Link
          to={paths.settingsProfile}
          className="border-line bg-surface rounded-card hover:bg-surface-raised flex items-center justify-between border p-4 transition-colors"
          data-testid="mobile-settings-profile"
        >
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={42} />
            <div>
              <p className="text-body text-ink font-medium">{user.name}</p>
              <p className="text-caption text-ink-muted">
                {t('personalWorkspace', 'Personal workspace')}
              </p>
            </div>
          </div>
          <Icon name="chevron-right" className="text-ink-subtle" />
        </Link>

        {/* Notifications drill-in link */}
        <Link
          to={paths.settingsNotifications}
          className="border-line bg-surface rounded-card hover:bg-surface-raised flex items-center justify-between border p-4 transition-colors"
          data-testid="mobile-settings-notifications"
        >
          <div>
            <p className="text-body text-ink font-medium">{t('notifications', 'Notifications')}</p>
            <p className="text-caption text-ink-muted mt-0.5">
              {dueReminders && groupAssignments
                ? t('mobileNotifAllOn', 'Due reminders and group assignments on')
                : dueReminders
                  ? t('mobileNotifDueOn', 'Due reminders on')
                  : groupAssignments
                    ? t('mobileNotifGroupOn', 'Group assignments on')
                    : t('mobileNotifAllOff', 'All email notifications off')}
            </p>
          </div>
          <Icon name="chevron-right" className="text-ink-subtle" />
        </Link>

        {/* Language */}
        <Card padding="md">
          <h2 className="text-heading text-ink font-medium">{t('language', 'Language')}</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {t('languageDesc', 'Choose your preferred language.')}
          </p>
          <div className="mt-3">
            <SegmentedControl
              label="Language"
              value={language}
              onChange={handleLanguageChange}
              options={languageOptions}
              fullWidth
            />
          </div>
        </Card>

        {/* Appearance */}
        <Card padding="md">
          <h2 className="text-heading text-ink font-medium">{t('appearance', 'Appearance')}</h2>
          <div className="mt-3">
            <SegmentedControl
              label="Theme"
              value={currentTheme}
              onChange={handleThemeChange}
              options={themeOptions}
              fullWidth
            />
          </div>
          <p className="text-caption text-ink-subtle mt-2">
            {t('syncSystemTheme', 'Syncs with your system appearance when System is chosen.')}
          </p>
        </Card>

        {/* Comfort & accessibility */}
        <Card padding="md" className="flex flex-col gap-4">
          <h2 className="text-heading text-ink font-medium">
            {t('comfort', 'Comfort & accessibility')}
          </h2>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-body text-ink font-medium">{t('reduceMotion', 'Reduce motion')}</p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                {t('reduceMotionDesc', 'Turn off animated transitions where possible.')}
              </p>
            </div>
            <Switch
              label={t('reduceMotion', 'Reduce motion')}
              checked={reduceMotion}
              onChange={() => updateSettings.mutate({ reduceMotion: !reduceMotion })}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-3 border-t pt-3">
            <div>
              <p className="text-body text-ink font-medium">
                {t('alwaysShowFocus', 'Always show keyboard focus')}
              </p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                {t('alwaysShowFocusDesc', 'Keep a clear outline on focused controls.')}
              </p>
            </div>
            <Switch
              label={t('alwaysShowFocus', 'Always show keyboard focus')}
              checked={alwaysShowFocus}
              onChange={() => updateSettings.mutate({ alwaysShowFocus: !alwaysShowFocus })}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-3 border-t pt-3">
            <div>
              <p className="text-body text-ink font-medium">
                {t('keyboardShortcuts', 'Keyboard shortcuts')}
              </p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                Command+K · Command+Z · Enter
              </p>
            </div>
            <Switch
              label={t('keyboardShortcuts', 'Keyboard shortcuts')}
              checked={keyboardShortcuts}
              onChange={() => updateSettings.mutate({ keyboardShortcuts: !keyboardShortcuts })}
            />
          </div>

          <div className="border-line bg-field text-caption text-ink-muted rounded-control border p-3">
            <p className="text-ink font-medium">
              {t('externalKeyboardTitle', 'With an external keyboard')}
            </p>
            <p className="mt-1 text-[12px]">
              {t(
                'externalKeyboardDesc',
                'Use tab to navigate controls, space to complete tasks, and enter to open details.',
              )}
            </p>
          </div>
        </Card>

        {/* Account / Guest Actions */}
        <div className="pt-2 flex flex-col gap-2">
          {isGuest ? (
            <>
              <Button
                variant="primary"
                fullWidth
                leadingIcon="sparkles"
                onClick={() => nav(paths.signUp)}
              >
                {t('signUp', 'Create account')}
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => nav(paths.logIn)}
              >
                {t('signIn', 'Log in')}
              </Button>
              <Button
                variant="ghost"
                fullWidth
                onClick={() => logout.mutate()}
                loading={logout.isPending}
                data-testid="mobile-settings-logout"
              >
                {t('exitGuestMode', 'Exit guest mode')}
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => logout.mutate()}
              loading={logout.isPending}
              data-testid="mobile-settings-logout"
            >
              {t('logOut', 'Log out')}
            </Button>
          )}
        </div>

        <p className="text-caption text-ink-subtle pb-4 text-center">
          {isGuest
            ? t(
                'guestSyncPrompt',
                'You are using WYSP in guest mode. Your tasks and settings are kept on this device only.',
              )
            : t('guestNote', 'Guest mode keeps tasks on this device only.')}
        </p>
      </div>
    </PageContainer>
  );
}
