import { Outlet } from 'react-router';
import { useEffect } from 'react';
import { Logo } from '@/shared/ui';
import { useRouteHandle } from '@/app/router/handle';

/** Frame for /welcome, /signup, /login, /forgot-password*: logo + tagline header, centred content, footer. */
export function AuthLayout() {
  const handle = useRouteHandle();
  useEffect(() => {
    document.title = handle?.title ? `${handle.title} · WYSP` : 'WYSP';
  }, [handle?.title]);
  return (
    <div className="bg-bg text-ink flex min-h-dvh flex-col">
      <header className="safe-top px-(--w-gutter) flex items-center justify-between py-6 md:px-12">
        <Logo markSize={28} />
        <p className="text-meta text-ink-muted hidden md:block">A little light for what’s next.</p>
      </header>
      <main className="px-(--w-gutter) flex flex-1 items-center justify-center py-8">
        <Outlet />
      </main>
      <footer className="text-caption text-ink-subtle safe-bottom px-(--w-gutter) py-6 text-center md:px-12 md:text-left">
        WYSP · Your personal tasks stay private. Group tasks are shared with their group.
      </footer>
    </div>
  );
}
