import { BackLink, PageContainer, PageHeader } from '@/layouts';
import { paths } from '@/app/router/paths';
import { useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { Alert, Card, Switch } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { useUpdateUserSettings, useUserSettings } from '../hooks/queries';

export function NotificationsPage() {
  const user = useUser();
  const isGuest = isGuestMode();
  const { t } = useT();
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
      <BackLink to={paths.settings} label={t('settings', 'Settings')} />
      <div className="mt-4">
        <PageHeader
          title={t('notifications', 'Notifications')}
          subtitle={t('notificationsSubtitle', 'Choose what we can email you about.')}
        />
      </div>

      <div className="mt-8 flex flex-col gap-6">
        <Card padding="lg" className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-body text-ink font-medium">{t('dueReminders', 'Due reminders')}</p>
              <p className="text-caption text-ink-muted mt-1">
                {t('dueRemindersDesc', 'Notify you when a task is due.')}
              </p>
            </div>
            <Switch
              label={t('dueReminders', 'Due reminders')}
              checked={dueReminders}
              onChange={toggleDue}
              disabled={updateSettings.isPending}
            />
          </div>

          <div className="border-line flex items-start justify-between gap-4 border-t pt-5">
            <div>
              <p className="text-body text-ink font-medium">
                {t('groupAssignments', 'Group assignments')}
              </p>
              <p className="text-caption text-ink-muted mt-1">
                {t(
                  'groupAssignmentsDesc',
                  'Notify when you are assigned to a task in a shared group.',
                )}
              </p>
            </div>
            <Switch
              label={t('groupAssignments', 'Group assignments')}
              checked={groupAssignments}
              onChange={toggleGroup}
              disabled={updateSettings.isPending}
            />
          </div>
        </Card>

        <Alert tone="success" title={t('preferencesSaved', 'Preferences saved')}>
          {dueReminders && groupAssignments
            ? t('notifAllOn', 'Due reminders and group assignment notifications are on.')
            : dueReminders
              ? t('notifDueOnly', 'Due reminders are on; group assignments are paused.')
              : groupAssignments
                ? t(
                    'notifGroupOnly',
                    'Group assignment notifications are on; due reminders are paused.',
                  )
                : t('notifAllOff', 'All email notifications are turned off.')}
        </Alert>

        {!isGuest && user.email && (
          <p className="text-caption text-ink-subtle px-1">
            {t('notificationsSentTo', 'Notifications are sent to')}{' '}
            <span className="text-ink-muted font-medium">{user.email}</span>{' '}
            {t('unlessChangeEmail', 'unless you change your email address.')}
          </p>
        )}
      </div>
    </PageContainer>
  );
}
