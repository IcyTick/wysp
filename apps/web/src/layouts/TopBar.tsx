import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { DropdownMenu, IconButton, type MenuItem } from '@/shared/ui';
import { useRouteHandle } from '@/app/router/handle';
import { paths } from '@/app/router/paths';
import { useT } from '@/shared/lib/i18n';
import { TOPBAR_SLOT_ID } from './portal';

const TITLE_MAP: Record<string, string> = {
  Today: 'today',
  Tasks: 'tasks',
  Upcoming: 'tasks',
  'Add task': 'addTask',
  'Edit task': 'editTask',
  Completed: 'completed',
  Settings: 'settings',
};

/** Desktop/tablet header: breadcrumb left; page-supplied actions (portal) + overflow right. */
export function TopBar() {
  const handle = useRouteHandle();
  const nav = useNavigate();
  const location = useLocation();
  const { t } = useT();

  const currentFrom = encodeURIComponent(location.pathname + location.search);

  const moreItems: MenuItem[] = useMemo(
    () => [
      {
        key: 'new-task',
        label: t('newTask', 'New task'),
        icon: 'add',
        onSelect: () => nav(`${paths.taskNew}?from=${currentFrom}`),
      },
      {
        key: 'completed',
        label: t('completedTasks', 'Completed tasks'),
        icon: 'completed',
        divider: true,
        onSelect: () => nav(paths.completed),
      },
      {
        key: 'settings',
        label: t('settings', 'Settings'),
        icon: 'settings',
        onSelect: () => nav(paths.settings),
      },
    ],
    [currentFrom, nav, t],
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
