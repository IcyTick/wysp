import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { useLogout, useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { PageContainer, PageHeader } from '@/layouts';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { Avatar, Button, Card, Icon } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';

export function MorePage() {
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const isGuest = isGuestMode();
  const { t, lang } = useT();

  const localizedNavItems = [
    {
      key: 'projects',
      title: t('projects', 'Projects'),
      subtitle: t('organiseTasksIntoWorkstreams', 'Organise tasks into workstreams'),
      to: paths.projects,
      icon: 'projects' as const,
    },
    {
      key: 'groups',
      title: t('groups', 'Groups'),
      subtitle: isGuest
        ? lang === 'fa'
          ? 'نیازمند حساب کاربری'
          : 'Requires an account'
        : t('collaborateWithOthers', 'Collaborate with others in shared spaces'),
      to: paths.groups,
      icon: 'groups' as const,
    },
    {
      key: 'completed',
      title: t('completed', 'Completed'),
      subtitle: t('reviewFinishedWork', 'Review finished work and restore tasks'),
      to: paths.completed,
      icon: 'completed' as const,
    },
    {
      key: 'search',
      title: t('search', 'Search'),
      subtitle: t('findTasksProjectsNotes', 'Find tasks, projects, and notes'),
      to: paths.search,
      icon: 'search' as const,
    },
    {
      key: 'settings',
      title: t('settings', 'Settings'),
      subtitle: t('themeNotificationsProfile', 'Theme, notifications, profile, and account'),
      to: paths.settings,
      icon: 'settings' as const,
    },
  ];

  // On desktop, the sidebar already provides direct access to all of these pages.
  useEffect(() => {
    if (isDesktop) {
      nav(paths.today, { replace: true });
    }
  }, [isDesktop, nav]);

  return (
    <PageContainer className="mx-auto max-w-xl">
      <PageHeader
        title={t('more', 'More')}
        subtitle={t('workspaceNavAndSettings', 'Workspace navigation and settings.')}
      />

      <div className="mt-6 flex flex-col gap-6">
        {/* User profile card */}
        <Card padding="md" className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={48} />
            <div>
              <p className="text-body text-ink font-semibold">{user.name}</p>
              {!isGuest && user.email ? (
                <p className="text-caption text-ink-muted">{user.email}</p>
              ) : isGuest ? (
                <span className="bg-amber-500/15 text-amber-500 rounded-full px-2 py-0.5 text-[10px] font-medium leading-none inline-block mt-0.5">
                  {t('guestMode', 'Guest mode')}
                </span>
              ) : null}
              <span className="bg-surface-raised border-line text-ink-subtle mt-1.5 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                {t('personalWorkspace', 'Personal workspace')}
              </span>
            </div>
          </div>
        </Card>

        {/* Navigation list */}
        <div className="border-line bg-surface/50 rounded-card divide-line divide-y overflow-hidden border">
          {localizedNavItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hover:bg-surface-raised flex items-center justify-between p-4 transition-colors"
              data-testid={`more-nav-${item.key}`}
            >
              <div className="flex items-center gap-3.5">
                <div className="text-ink-muted">
                  <Icon name={item.icon} size="md" />
                </div>
                <div>
                  <p className="text-body text-ink font-medium">{item.title}</p>
                  <p className="text-caption text-ink-muted">{item.subtitle}</p>
                </div>
              </div>
              <Icon name="chevron-right" size="sm" className="text-ink-subtle" />
            </Link>
          ))}
        </div>

        {/* Log out button */}
        <div className="pt-2">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => logout.mutate()}
            loading={logout.isPending}
            data-testid="more-logout"
          >
            {t('logOut', 'Log out')}
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
