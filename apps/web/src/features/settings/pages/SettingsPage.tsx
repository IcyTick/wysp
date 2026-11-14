import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/router/paths';
import { useLogout, useUser } from '@/features/auth/api/session';
import { PageContainer, PageHeader } from '@/layouts';
import { useUiStore } from '@/stores/ui.store';
import { ApiError } from '@/shared/api/client';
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

const themeOptions: SegmentOption<ThemePreference>[] = [
  { value: 'light', label: 'Light', icon: 'light' },
  { value: 'dark', label: 'Dark', icon: 'dark' },
  { value: 'system', label: 'System', icon: 'system' },
];

export function SettingsPage() {
  const user = useUser();
  const logout = useLogout();
  const { data: settings } = useUserSettings();
  const updateSettings = useUpdateUserSettings();
  const updateProfile = useUpdateProfile();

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

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setProfileError('Enter your name.');
      return;
    }
    if (!profileEmail.trim() || !profileEmail.includes('@')) {
      setProfileEmailError('Enter a valid email address.');
      return;
    }

    setProfileError(undefined);
    setProfileEmailError(undefined);
    setProfileSuccess(false);

    updateProfile.mutate(
      { name: profileName.trim(), email: profileEmail.trim().toLowerCase() },
      {
        onSuccess: () => {
          setProfileSuccess(true);
          setTimeout(() => setProfileSuccess(false), 4000);
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') {
            setProfileEmailError('This email is already in use by another account.');
          } else if (err instanceof ApiError) {
            setProfileError(err.fieldMessage('name') ?? err.fieldMessage('email') ?? err.message);
          } else {
            setProfileError('Could not save profile.');
          }
        },
      },
    );
  };

  return (
    <PageContainer>
      <PageHeader
        eyebrow="SETTINGS"
        title="Settings"
        subtitle="Edit your profile, choose your theme, and manage notifications."
      />

      {/* Desktop view (>= 768px): 2 columns */}
      <div className="mt-8 hidden grid-cols-1 gap-6 md:grid lg:grid-cols-2">
        {/* Left Column: Appearance, Notifications, Comfort */}
        <div className="flex flex-col gap-6">
          {/* Appearance */}
          <Card padding="lg">
            <h2 className="text-heading text-ink font-medium">Appearance</h2>
            <p className="text-body text-ink-muted mt-1">Choose how wysp looks on your device.</p>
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
            <h2 className="text-heading text-ink font-medium">Notifications</h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-body text-ink font-medium">Due reminders</p>
                <p className="text-caption text-ink-muted mt-0.5">Notify you when a task is due.</p>
              </div>
              <Switch
                label="Due reminders"
                checked={dueReminders}
                onChange={() => updateSettings.mutate({ dueReminders: !dueReminders })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">Group assignments</p>
                <p className="text-caption text-ink-muted mt-0.5">
                  Notify when you are assigned to a task in a shared group.
                </p>
              </div>
              <Switch
                label="Group assignments"
                checked={groupAssignments}
                onChange={() => updateSettings.mutate({ groupAssignments: !groupAssignments })}
              />
            </div>
          </Card>

          {/* Comfort & accessibility */}
          <Card padding="lg" className="flex flex-col gap-5">
            <h2 className="text-heading text-ink font-medium">Comfort & accessibility</h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-body text-ink font-medium">Reduce motion</p>
                <p className="text-caption text-ink-muted mt-0.5">
                  Turn off animated transitions where possible.
                </p>
              </div>
              <Switch
                label="Reduce motion"
                checked={reduceMotion}
                onChange={() => updateSettings.mutate({ reduceMotion: !reduceMotion })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">Visible keyboard focus</p>
                <p className="text-caption text-ink-muted mt-0.5">
                  Keep a clear outline on focused controls.
                </p>
              </div>
              <Switch
                label="Visible keyboard focus"
                checked={alwaysShowFocus}
                onChange={() => updateSettings.mutate({ alwaysShowFocus: !alwaysShowFocus })}
              />
            </div>
            <div className="border-line flex items-start justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-body text-ink font-medium">Deletion effects and sound</p>
                <p className="text-caption text-ink-muted mt-0.5">
                  Play sound and animations when deleting tasks via drag and drop.
                </p>
              </div>
              <Switch
                label="Deletion effects and sound"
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
            <h2 className="text-heading text-ink font-medium">Profile</h2>
            <form onSubmit={handleSaveProfile} noValidate className="mt-4 flex flex-col gap-4">
              <TextField
                id="settings-name"
                label="Name"
                value={profileName}
                maxLength={80}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  setProfileError(undefined);
                }}
                error={profileError}
                data-testid="settings-profile-name"
              />

              <TextField
                id="settings-email"
                label="Email"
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

              <div className="mt-2 flex items-center justify-between gap-4">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfile.isPending}
                  data-testid="settings-save-profile"
                >
                  Save profile
                </Button>
                {profileSuccess && (
                  <span className="text-meta text-link animate-fade-in flex items-center gap-1.5 font-medium">
                    <Icon name="check" size="sm" /> Settings saved
                  </span>
                )}
              </div>
            </form>
          </Card>

          {/* Account & storage */}
          <Card padding="lg" className="flex flex-col gap-4">
            <h2 className="text-heading text-ink font-medium">Account & storage</h2>
            <p className="text-body text-ink font-medium">Signed in as {user.name}</p>
            <p className="text-caption text-ink-muted">
              Signed in to keep your tasks and preferences in sync across your devices.
            </p>
            <div className="pt-2">
              <Button
                variant="secondary"
                onClick={() => logout.mutate()}
                loading={logout.isPending}
                data-testid="settings-logout"
              >
                Log out
              </Button>
            </div>
            <p className="text-caption text-ink-subtle border-line border-t pt-3">
              Guest mode keeps tasks on this device only.
            </p>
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
              <p className="text-caption text-ink-muted">Personal workspace</p>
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
            <p className="text-body text-ink font-medium">Notifications</p>
            <p className="text-caption text-ink-muted mt-0.5">
              {dueReminders && groupAssignments
                ? 'Due reminders and group assignments on'
                : dueReminders
                  ? 'Due reminders on'
                  : groupAssignments
                    ? 'Group assignments on'
                    : 'All email notifications off'}
            </p>
          </div>
          <Icon name="chevron-right" className="text-ink-subtle" />
        </Link>

        {/* Appearance */}
        <Card padding="md">
          <h2 className="text-heading text-ink font-medium">Appearance</h2>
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
            Syncs with your system appearance when System is chosen.
          </p>
        </Card>

        {/* Comfort & accessibility */}
        <Card padding="md" className="flex flex-col gap-4">
          <h2 className="text-heading text-ink font-medium">Comfort & accessibility</h2>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-body text-ink font-medium">Reduce motion</p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                Turn off animated transitions where possible.
              </p>
            </div>
            <Switch
              label="Reduce motion"
              checked={reduceMotion}
              onChange={() => updateSettings.mutate({ reduceMotion: !reduceMotion })}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-3 border-t pt-3">
            <div>
              <p className="text-body text-ink font-medium">Always show keyboard focus</p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                Keep a clear outline on focused controls.
              </p>
            </div>
            <Switch
              label="Always show keyboard focus"
              checked={alwaysShowFocus}
              onChange={() => updateSettings.mutate({ alwaysShowFocus: !alwaysShowFocus })}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-3 border-t pt-3">
            <div>
              <p className="text-body text-ink font-medium">Keyboard shortcuts</p>
              <p className="text-caption text-ink-muted mt-0.5 text-[12px]">
                Command+K · Command+Z · Enter
              </p>
            </div>
            <Switch
              label="Keyboard shortcuts"
              checked={keyboardShortcuts}
              onChange={() => updateSettings.mutate({ keyboardShortcuts: !keyboardShortcuts })}
            />
          </div>

          <div className="border-line bg-field text-caption text-ink-muted rounded-control border p-3">
            <p className="text-ink font-medium">With an external keyboard</p>
            <p className="mt-1 text-[12px]">
              Use tab to navigate controls, space to complete tasks, and enter to open details.
            </p>
          </div>
        </Card>

        {/* Log out */}
        <div className="pt-2">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => logout.mutate()}
            loading={logout.isPending}
            data-testid="mobile-settings-logout"
          >
            Log out
          </Button>
        </div>

        <p className="text-caption text-ink-subtle pb-4 text-center">
          Guest mode keeps tasks on this device only.
        </p>
      </div>
    </PageContainer>
  );
}
