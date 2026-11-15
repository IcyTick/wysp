import { Link, useNavigate } from 'react-router';
import { Avatar, DropdownMenu, IconButton, Logo } from '@/shared/ui';
import { useLogout, useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { paths } from '@/app/router/paths';
import { useT } from '@/shared/lib/i18n';

/** Mobile (<768px): logo · search · settings · avatar, as in the mobile screens. */
export function MobileHeader() {
  const { t, lang } = useT();
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  const isGuest = isGuestMode();

  return (
    <header className="safe-top bg-bg sticky top-0 z-20 md:hidden">
      <div className="px-(--w-gutter) flex h-16 items-center justify-between">
        <div className="flex items-center gap-2">
          <Link to={paths.today} aria-label="WYSP home" className="rounded-control">
            <Logo markSize={28} />
          </Link>
          {isGuest && (
            <span className="bg-amber-500/15 text-amber-500 rounded-full px-2 py-0.5 text-[10px] font-medium leading-none">
              {t('guestMode', 'Guest mode')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Link to={paths.search} aria-label={t('nav.search')} className="contents">
            <IconButton
              icon="search"
              label={t('nav.search')}
              variant="ghost"
              tooltip={false}
              tabIndex={-1}
              aria-hidden
            />
          </Link>
          <Link to={paths.settings} aria-label={t('nav.settings')} className="contents">
            <IconButton
              icon="settings"
              label={t('nav.settings')}
              variant="ghost"
              tooltip={false}
              tabIndex={-1}
              aria-hidden
            />
          </Link>
          <DropdownMenu
            className="ml-1 rtl:ml-0 rtl:mr-1"
            trigger={
              <button
                type="button"
                aria-label={
                  lang === 'fa'
                    ? `منوی حساب کاربری برای ${user.name}`
                    : `Account menu for ${user.name}`
                }
                data-testid="account-menu"
                className="relative rounded-full"
              >
                <Avatar name={user.name} size={36} />
                <span
                  className={`border-bg absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 ${
                    isGuest ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
              </button>
            }
            items={
              isGuest
                ? [
                    {
                      key: 'signup',
                      label: t('signUp', 'Create account'),
                      icon: 'sparkles',
                      onSelect: () => nav(paths.signUp),
                    },
                    {
                      key: 'login',
                      label: t('signIn', 'Log in'),
                      icon: 'groups',
                      onSelect: () => nav(paths.logIn),
                    },
                    {
                      key: 'settings',
                      label: t('nav.settings'),
                      icon: 'settings',
                      onSelect: () => nav(paths.settings),
                    },
                    {
                      key: 'logout',
                      label: t('exitGuestMode', 'Exit guest mode'),
                      icon: 'logout',
                      onSelect: () => logout.mutate(),
                    },
                  ]
                : [
                    {
                      key: 'settings',
                      label: t('nav.settings'),
                      icon: 'settings',
                      onSelect: () => nav(paths.settings),
                    },
                    {
                      key: 'logout',
                      label: t('auth.logout'),
                      icon: 'logout',
                      onSelect: () => logout.mutate(),
                    },
                  ]
            }
          />
        </div>
      </div>
    </header>
  );
}
