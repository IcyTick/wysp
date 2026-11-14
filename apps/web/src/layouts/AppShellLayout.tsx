import { Outlet, useNavigate } from 'react-router';
import { useEffect } from 'react';
import { TaskDragTrashZone } from '@/features/tasks/components/TaskDragTrashZone';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileHeader } from './MobileHeader';
import { BottomNav } from './BottomNav';
import { useRouteHandle } from '@/app/router/handle';
import { paths } from '@/app/router/paths';

/**
 * Workspace frame.
 *  ≥768  sidebar (240/76) + top bar + content
 *  <768  compact header + content + bottom nav (content gets bottom padding for it)
 */
export function AppShellLayout() {
  const handle = useRouteHandle();
  const nav = useNavigate();

  useEffect(() => {
    document.title = handle?.title ? `${handle.title} · WYSP` : 'WYSP';
  }, [handle?.title]);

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
        className="bg-primary text-primary-fg rounded-control sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        {!handle?.immersive && <MobileHeader />}
        <main
          id="main"
          className={handle?.immersive ? 'flex-1 pb-6 md:pb-12' : 'flex-1 pb-24 md:pb-12'}
        >
          <Outlet />
        </main>
      </div>
      {!handle?.immersive && <BottomNav />}
      <TaskDragTrashZone />
    </div>
  );
}
