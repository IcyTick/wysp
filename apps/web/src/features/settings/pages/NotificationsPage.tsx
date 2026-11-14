import { BackLink, PageContainer, PageHeader } from '@/layouts';
import { paths } from '@/app/router/paths';
import { useUser } from '@/features/auth/api/session';
import { Alert, Card, Switch } from '@/shared/ui';
import { useUpdateUserSettings, useUserSettings } from '../hooks/queries';

export function NotificationsPage() {
  const user = useUser();
  const { data: settings } = useUserSettings();
  const updateSettings = useUpdateUserSettings();

  const dueReminders = settings?.dueReminders ?? true;
  const groupAssignments = settings?.groupAssignments ?? true;

  const toggleDue = () => {
    updateSettings.mutate({ dueReminders: !dueReminders });
  };

  const toggleGroup = () => {
    updateSettings.mutate({ groupAssignments: !groupAssignments });
  };

  return (
    <PageContainer className="mx-auto max-w-xl">
      <BackLink to={paths.settings} label="Settings" />
      <div className="mt-4">
        <PageHeader title="Notifications" subtitle="Choose what we can email you about." />
      </div>

      <div className="mt-8 flex flex-col gap-6">
        <Card padding="lg" className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-body text-ink font-medium">Due reminders</p>
              <p className="text-caption text-ink-muted mt-1">Notify you when a task is due.</p>
            </div>
            <Switch
              label="Due reminders"
              checked={dueReminders}
              onChange={toggleDue}
              disabled={updateSettings.isPending}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-4 border-t pt-5">
            <div>
              <p className="text-body text-ink font-medium">Group assignments</p>
              <p className="text-caption text-ink-muted mt-1">
                Notify when you are assigned to a task in a shared group.
              </p>
            </div>
            <Switch
              label="Group assignments"
              checked={groupAssignments}
              onChange={toggleGroup}
              disabled={updateSettings.isPending}
            />
          </div>
        </Card>

        <Alert tone="success" title="Preferences saved">
          {dueReminders && groupAssignments
            ? 'Due reminders and group assignment notifications are on.'
            : dueReminders
              ? 'Due reminders are on; group assignments are paused.'
              : groupAssignments
                ? 'Group assignment notifications are on; due reminders are paused.'
                : 'All email notifications are turned off.'}
        </Alert>

        <p className="text-caption text-ink-subtle px-1">
          Notifications are sent to <span className="text-ink-muted font-medium">{user.email}</span>{' '}
          unless you change your email address.
        </p>
      </div>
    </PageContainer>
  );
}
