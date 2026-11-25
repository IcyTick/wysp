import { Outlet, useNavigate } from 'react-router';
import { Suspense, useEffect } from 'react';
import { TaskDragTrashZone } from '@/features/tasks/components/TaskDragTrashZone';
import { useT } from '@/shared/lib/i18n';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileHeader } from './MobileHeader';
import { BottomNav } from './BottomNav';
import { useRouteHandle } from '@/app/router/handle';
import { paths } from '@/app/router/paths';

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

/**
 * Workspace frame.
 *  ≥768  sidebar (240/76) + top bar + content
 *  <768  compact header + content + bottom nav (content gets bottom padding for it)
 */
export function AppShellLayout() {
  const handle = useRouteHandle();
  const nav = useNavigate();
  const { t } = useT();

  useEffect(() => {
    const title = handle?.title ? t(TITLE_MAP[handle.title] ?? handle.title, handle.title) : undefined;
    document.title = title ? `${title} · WYSP` : 'WYSP';
  }, [handle?.title, t]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        nav(paths.search);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);

  return (
    <div className="bg-bg text-ink flex min-h-dvh">
      <a
        href="#main"
        className="bg-primary text-primary-fg rounded-control sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 rtl:focus:left-auto rtl:focus:right-3"
      >
        {t('skipToContent', 'Skip to content')}
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        {!handle?.immersive && <MobileHeader />}
        <main
          id="main"
          className={handle?.immersive ? 'flex-1 pb-6 md:pb-12' : 'flex-1 pb-24 md:pb-12'}
        >
          <Suspense
            fallback={
              <div
                className="px-(--w-gutter) mx-auto w-full max-w-5xl animate-pulse py-8"
                aria-busy="true"
              >
                <div className="bg-surface-raised mb-6 h-8 w-44 rounded-md" />
                <div className="space-y-3">
                  <div className="bg-surface-raised rounded-control h-12 w-full" />
                  <div className="bg-surface-raised rounded-control h-12 w-full" />
                  <div className="bg-surface-raised rounded-control h-12 w-full" />
                </div>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
      {!handle?.immersive && <BottomNav />}
      <TaskDragTrashZone />
    </div>
  );
}
