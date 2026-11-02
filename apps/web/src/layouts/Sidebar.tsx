import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Avatar, Button, DropdownMenu, Logo } from '@/shared/ui';
import { useLogout, useUser } from '@/features/auth/api/session';
import { Icon } from '@/shared/ui/icons';
import { sidebarNav } from '@/app/navigation';
import { useRouteHandle } from '@/app/router/handle';
import { useUiStore } from '@/stores/ui.store';
import { paths } from '@/app/router/paths';

/**
 * Desktop ≥1024: 240px (or 76px when collapsed). Tablet 768–1023: always the 76px rail.
 * Rail items stack icon over a small label, as in the Upcoming screen.
 */
export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const handle = useRouteHandle();
  const user = useUser();
  const logout = useLogout();

  return (
    <aside
      aria-label="Primary"
      className={cn(
        'bg-sidebar border-line sticky top-0 hidden h-dvh shrink-0 flex-col border-r md:flex',
        collapsed
          ? 'w-(--w-sidebar-w-collapsed)'
          : 'w-(--w-sidebar-w-collapsed) lg:w-(--w-sidebar-w)',
      )}
    >
      <div
        className={cn(
          'flex h-24 items-center px-4',
          collapsed ? 'justify-center' : 'justify-center lg:justify-start lg:px-7',
        )}
      >
        <NavLink to={paths.today} aria-label="WYSP home" className="rounded-control">
          <Logo wordmarkClassName={collapsed ? 'hidden' : 'hidden lg:inline'} />
        </NavLink>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pt-4">
        <ul className="flex flex-col gap-1.5">
          {sidebarNav.map((item) => {
            const active = handle?.nav === item.key;
            return (
              <li key={item.key}>
                <NavLink
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'rounded-control text-body flex items-center transition-colors',
                    collapsed
                      ? 'flex-col gap-1 px-1 py-2 text-[11px] lg:h-[42px] lg:flex-row lg:gap-3 lg:px-4 lg:py-0 lg:text-sm'
                      : 'flex-col gap-1 px-1 py-2 text-[11px] lg:h-[42px] lg:flex-row lg:gap-3 lg:px-4 lg:py-0 lg:text-sm',
                    active
                      ? 'bg-nav-active text-nav-active-fg font-medium'
                      : 'text-ink hover:bg-surface hover:text-ink',
                  )}
                >
                  <Icon name={item.icon} />
                  <span className={cn('whitespace-nowrap', collapsed && 'hidden')}>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
        <Button
          variant="secondary"
          onClick={toggle}
          aria-expanded={!collapsed}
          className={cn(
            'text-nav-active-fg mt-3 w-full max-lg:hidden',
            collapsed
              ? 'bg-surface px-0 text-[11px]'
              : 'bg-nav-active dark:bg-nav-active/40 border-transparent',
          )}
        >
          {collapsed ? 'Expand' : 'Collapse sidebar'}
        </Button>
      </nav>

      <div
        className={cn(
          'border-line m-3 border-t pt-4',
          collapsed ? 'flex justify-center' : 'flex justify-center lg:justify-start lg:px-3',
        )}
      >
        <DropdownMenu
          align="start"
          className="[&>[role=menu]]:bottom-full [&>[role=menu]]:top-auto [&>[role=menu]]:mb-2 [&>[role=menu]]:mt-0"
          trigger={
            <button
              type="button"
              aria-label={`Account menu for ${user.name}`}
              data-testid="account-menu"
              className="rounded-control hover:bg-surface flex items-center gap-3 p-1 text-left"
            >
              <Avatar name={user.name} />
              <span
                className={cn('min-w-0 leading-tight', collapsed ? 'hidden' : 'hidden lg:block')}
              >
                <span className="text-body text-ink block truncate font-medium">{user.name}</span>
                <span className="text-caption text-ink-muted block truncate">
                  Personal workspace
                </span>
              </span>
            </button>
          }
          items={[
            { key: 'logout', label: 'Log out', icon: 'logout', onSelect: () => logout.mutate() },
          ]}
        />
      </div>
    </aside>
  );
}
