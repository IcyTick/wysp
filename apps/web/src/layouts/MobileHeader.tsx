import { Link } from 'react-router';
import { Avatar, IconButton, Logo } from '@/shared/ui';
import { useUser } from '@/features/auth/api/session';
import { paths } from '@/app/router/paths';
import { useT } from '@/shared/lib/i18n';

/** Mobile (<768px): logo · guest badge · settings · guest avatar. */
export function MobileHeader() {
  const { t } = useT();
  const user = useUser();

  return (
    <header className="safe-top bg-bg sticky top-0 z-20 md:hidden">
      <div className="px-(--w-gutter) flex h-16 items-center justify-between">
        <div className="flex items-center gap-2">
          <Link to={paths.today} aria-label="WYSP home" className="rounded-control">
            <Logo markSize={28} />
          </Link>
          <span className="bg-amber-500/15 text-amber-500 rounded-full px-2 py-0.5 text-[10px] font-medium leading-none">
            {t('guestMode', 'Guest mode')}
          </span>
        </div>
        <div className="flex items-center gap-2">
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
          <div className="relative rounded-full" title={user.name}>
            <Avatar name={user.name} size={36} />
            <span className="border-bg absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 bg-amber-500" />
          </div>
        </div>
      </div>
    </header>
  );
}
