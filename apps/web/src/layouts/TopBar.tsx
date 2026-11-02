import { useUiStore } from '@/stores/ui.store';
import { DropdownMenu, IconButton } from '@/shared/ui';
import { useRouteHandle } from '@/app/router/handle';
import { TOPBAR_SLOT_ID } from './portal';

/** Desktop/tablet header: breadcrumb left; page-supplied actions (portal) + panel toggle + overflow right. */
export function TopBar() {
  const handle = useRouteHandle();
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  return (
    <header className="border-line bg-bg sticky top-0 z-20 hidden h-[58px] shrink-0 items-center justify-between gap-4 border-b px-8 md:flex lg:px-11">
      <nav aria-label="Breadcrumb" className="text-meta flex items-center gap-2">
        <span className="text-ink-muted">My workspace</span>
        <span className="text-ink-subtle" aria-hidden="true">
          /
        </span>
        <span className="text-ink font-medium" aria-current="page">
          {handle?.title}
        </span>
      </nav>
      <div className="flex items-center gap-2">
        <div id={TOPBAR_SLOT_ID} className="flex items-center gap-2" />
        <IconButton
          icon="panel"
          label="Toggle sidebar"
          variant="ghost"
          onClick={toggleSidebar}
          className="max-lg:hidden"
        />
        <DropdownMenu
          trigger={<IconButton icon="more" label="More options" variant="ghost" />}
          items={[{ key: 'noop', label: 'No actions yet', disabled: true, onSelect: () => {} }]}
        />
      </div>
    </header>
  );
}
