import { Link, useNavigate } from 'react-router';
import { Avatar, DropdownMenu, IconButton, Logo } from '@/shared/ui';
import { useLogout, useUser } from '@/features/auth/api/session';
import { paths } from '@/app/router/paths';

/** Mobile (<768px): logo · search · settings · avatar, as in the mobile screens. */
export function MobileHeader() {
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  return (
    <header className="safe-top bg-bg sticky top-0 z-20 md:hidden">
      <div className="px-(--w-gutter) flex h-16 items-center justify-between">
        <Link to={paths.today} aria-label="WYSP home" className="rounded-control">
          <Logo markSize={28} />
        </Link>
        <div className="flex items-center gap-1">
          <Link to={paths.search} aria-label="Search" className="contents">
            <IconButton
              icon="search"
              label="Search"
              variant="ghost"
              tooltip={false}
              tabIndex={-1}
              aria-hidden
            />
          </Link>
          <Link to={paths.settings} aria-label="Settings" className="contents">
            <IconButton
              icon="settings"
              label="Settings"
              variant="ghost"
              tooltip={false}
              tabIndex={-1}
              aria-hidden
            />
          </Link>
          <DropdownMenu
            className="ml-1"
            trigger={
              <button
                type="button"
                aria-label={`Account menu for ${user.name}`}
                data-testid="account-menu"
                className="rounded-full"
              >
                <Avatar name={user.name} size={36} />
              </button>
            }
            items={[
              {
                key: 'settings',
                label: 'Settings',
                icon: 'settings',
                onSelect: () => nav(paths.settings),
              },
              { key: 'logout', label: 'Log out', icon: 'logout', onSelect: () => logout.mutate() },
            ]}
          />
        </div>
      </div>
    </header>
  );
}
