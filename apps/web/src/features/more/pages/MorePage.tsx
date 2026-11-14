import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { useLogout, useUser } from '@/features/auth/api/session';
import { PageContainer, PageHeader } from '@/layouts';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { Avatar, Button, Card, Icon, type IconName } from '@/shared/ui';

interface MoreNavItem {
  title: string;
  subtitle: string;
  to: string;
  icon: IconName;
}

const navItems: MoreNavItem[] = [
  {
    title: 'Projects',
    subtitle: 'Organise tasks into workstreams',
    to: paths.projects,
    icon: 'projects',
  },
  {
    title: 'Groups',
    subtitle: 'Collaborate with others in shared spaces',
    to: paths.groups,
    icon: 'groups',
  },
  {
    title: 'Completed',
    subtitle: 'Review finished work and restore tasks',
    to: paths.completed,
    icon: 'completed',
  },
  {
    title: 'Search',
    subtitle: 'Find tasks, projects, and notes',
    to: paths.search,
    icon: 'search',
  },
  {
    title: 'Settings',
    subtitle: 'Theme, notifications, profile, and account',
    to: paths.settings,
    icon: 'settings',
  },
];

export function MorePage() {
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 768px)');

  // On desktop, the sidebar already provides direct access to all of these pages.
  useEffect(() => {
    if (isDesktop) {
      nav(paths.today, { replace: true });
    }
  }, [isDesktop, nav]);

  return (
    <PageContainer className="mx-auto max-w-xl">
      <PageHeader title="More" subtitle="Workspace navigation and settings." />

      <div className="mt-6 flex flex-col gap-6">
        {/* User profile card */}
        <Card padding="md" className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={48} />
            <div>
              <p className="text-body text-ink font-semibold">{user.name}</p>
              <p className="text-caption text-ink-muted">{user.email}</p>
              <span className="bg-surface-raised border-line text-ink-subtle mt-1.5 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                Personal workspace
              </span>
            </div>
          </div>
        </Card>

        {/* Navigation list */}
        <div className="border-line bg-surface/50 rounded-card divide-line divide-y overflow-hidden border">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hover:bg-surface-raised flex items-center justify-between p-4 transition-colors"
              data-testid={`more-nav-${item.title.toLowerCase()}`}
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
            Log out
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
