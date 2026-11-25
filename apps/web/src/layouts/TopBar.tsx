import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useUiStore } from '@/stores/ui.store';
import { DropdownMenu, IconButton, type MenuItem } from '@/shared/ui';
import { useRouteHandle } from '@/app/router/handle';
import { useLogout } from '@/features/auth/api/session';
import { paths } from '@/app/router/paths';
import { useT } from '@/shared/lib/i18n';
import { TOPBAR_SLOT_ID } from './portal';

const TITLE_MAP: Record<string, string> = {
  Inbox: 'inbox',
  Today: 'today',
  Tasks: 'tasks',
  Upcoming: 'tasks',
  'Add task': 'addTask',
  'Edit task': 'editTask',
  Projects: 'projects',
  'Add project': 'createProject',
  Project: 'project',
  'Edit project': 'editProject',
  Groups: 'groups',
  'Create group': 'createGroup',
  Group: 'groups',
  Completed: 'completed',
  Search: 'search',
  Settings: 'settings',
  Profile: 'profile',
  Notifications: 'notifications',
};

/** Desktop/tablet header: breadcrumb left; page-supplied actions (portal) + panel toggle + overflow right. */
export function TopBar() {
  const handle = useRouteHandle();
  const nav = useNavigate();
  const location = useLocation();
  const logout = useLogout();
  const { t } = useT();

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const currentFrom = encodeURIComponent(location.pathname + location.search);

  const moreItems: MenuItem[] = useMemo(
    () => [
      // Quick Creation
      {
        key: 'new-task',
        label: t('newTask', 'New task'),
        icon: 'add',
        onSelect: () => nav(`${paths.taskNew}?from=${currentFrom}`),
      },
      {
        key: 'new-project',
        label: t('newProject', 'New project'),
        icon: 'projects',
        onSelect: () => nav(`${paths.projectNew}?from=${currentFrom}`),
      },
      {
        key: 'new-group',
        label: t('newGroup', 'New group'),
        icon: 'groups',
        onSelect: () => nav(`${paths.groupNew}?from=${currentFrom}`),
      },

      // Navigation & Views
      {
        key: 'search',
        label: t('search', 'Search'),
        icon: 'search',
        divider: true,
        onSelect: () => nav(paths.search),
      },
      {
        key: 'completed',
        label: t('completedTasks', 'Completed tasks'),
        icon: 'completed',
        onSelect: () => nav(paths.completed),
      },

      // Appearance
      {
        key: 'theme',
        label: theme === 'dark' ? t('lightMode', 'Light mode') : t('darkMode', 'Dark mode'),
        icon: theme === 'dark' ? 'light' : 'dark',
        divider: true,
        onSelect: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
      },

      // Settings & Session
      {
        key: 'settings',
        label: t('settings', 'Settings'),
        icon: 'settings',
        divider: true,
        onSelect: () => nav(paths.settings),
      },
      {
        key: 'logout',
        label: t('logOut', 'Log out'),
        icon: 'logout',
        destructive: true,
        onSelect: () => logout.mutate(),
      },
    ],
    [currentFrom, theme, setTheme, nav, logout, t],
  );

  return (
    <header className="border-line bg-bg sticky top-0 z-20 hidden h-[58px] shrink-0 items-center justify-between gap-4 border-b px-8 md:flex lg:px-11">
      <nav aria-label="Breadcrumb" className="text-meta flex items-center gap-2">
        <span className="text-ink-muted">{t('myWorkspace', 'My workspace')}</span>
        <span className="text-ink-subtle" aria-hidden="true">
          /
        </span>
        <span className="text-ink font-medium" aria-current="page">
          {handle?.title ? t(TITLE_MAP[handle.title] ?? handle.title, handle.title) : null}
        </span>
      </nav>
      <div className="flex items-center gap-2">
        <div id={TOPBAR_SLOT_ID} className="flex items-center gap-2" />
        <DropdownMenu
          trigger={
            <IconButton
              icon="more"
              label={t('moreOptions', 'More options')}
              variant="ghost"
              data-testid="topbar-more-button"
            />
          }
          items={moreItems}
        />
      </div>
    </header>
  );
}
