import { Outlet } from 'react-router';
import { Suspense, useEffect } from 'react';
import { useT } from '@/shared/lib/i18n';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileHeader } from './MobileHeader';
import { BottomNav } from './BottomNav';
import { TaskDragTrashZone } from '@/features/tasks/components/TaskDragTrashZone';
import { useRouteHandle } from '@/app/router/handle';

const TITLE_MAP: Record<string, string> = {
  Today: 'today',
  Tasks: 'tasks',
  Upcoming: 'tasks',
  'Add task': 'addTask',
  'Edit task': 'editTask',
  Completed: 'completed',
  Settings: 'settings',
};

/**
 * Workspace frame for v0.2.
 *  ≥768  sidebar (240/76) + top bar + content
 *  <768  compact header + content + bottom nav (content gets bottom padding for it)
 */
export function AppShellLayout() {
  const handle = useRouteHandle();
  const { t } = useT();

  useEffect(() => {
    const title = handle?.title ? t(TITLE_MAP[handle.title] ?? handle.title, handle.title) : undefined;
    document.title = title ? `${title} · WYSP` : 'WYSP';
  }, [handle?.title, t]);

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
