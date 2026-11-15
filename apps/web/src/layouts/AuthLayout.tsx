import { Outlet } from 'react-router';
import { Suspense, useEffect } from 'react';
import { Logo } from '@/shared/ui';
import { useRouteHandle } from '@/app/router/handle';
import { useT } from '@/shared/lib/i18n';

/** Frame for /welcome, /signup, /login, /forgot-password*: logo + tagline header, centred content, footer. */
export function AuthLayout() {
  const handle = useRouteHandle();
  const { t } = useT();

  useEffect(() => {
    document.title = handle?.title ? `${handle.title} · WYSP` : 'WYSP';
  }, [handle?.title]);

  return (
    <div className="bg-bg text-ink flex min-h-dvh flex-col py-4">
      <header className="safe-top px-(--w-gutter) flex items-center justify-between py-6 md:px-12">
        <Logo markSize={28} animated={false}/>
        <p className="text-meta text-ink-muted hidden md:block">
          {t('authTagline', 'A little light for what’s next.')}
        </p>
      </header>
      <main className="px-(--w-gutter) flex flex-1 items-center justify-center py-8">
        <Suspense
          fallback={
            <div className="flex h-48 items-center justify-center" aria-busy="true">
              <div className="border-primary/20 border-t-primary size-6 animate-spin rounded-full border-2" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <footer className="text-caption text-ink-subtle safe-bottom px-(--w-gutter) py-6 text-center md:px-12 md:text-left rtl:md:text-right">
        {t(
          'authFooter',
          'WYSP · Your personal tasks stay private. Group tasks are shared with their group.',
        )}
      </footer>
    </div>
  );
}
