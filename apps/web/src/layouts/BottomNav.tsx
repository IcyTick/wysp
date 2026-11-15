import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icons';
import { mobileTabs, moreItems } from '@/app/navigation';
import { useRouteHandle } from '@/app/router/handle';
import { useT, type TranslationKey } from '@/shared/lib/i18n';

/** Mobile bottom navigation (<768px). "More" stays active inside the destinations it opens. */
export function BottomNav() {
  const handle = useRouteHandle();
  const { t } = useT();
  return (
    <nav
      aria-label="Primary"
      className="safe-bottom bg-sidebar border-line fixed inset-x-0 bottom-0 z-30 border-t md:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {mobileTabs.map((tab) => {
          const active =
            handle?.nav === tab.key ||
            (tab.key === 'more' &&
              (handle?.nav === 'more' || moreItems.some((m) => m.key === handle?.nav)));
          return (
            <li key={tab.key}>
              <NavLink
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium',
                  active ? 'text-nav-active-fg' : 'text-ink-muted',
                )}
              >
                <Icon name={tab.icon} />
                {t(tab.key as TranslationKey, tab.label)}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
