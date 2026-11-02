import type { ReactNode } from 'react';
import { Dialog } from '@/shared/ui';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';

/**
 * Main column + optional 400px detail panel.
 *  ≥1280  panel is inline on the right
 *  <1280  panel becomes a dismissible bottom sheet / modal (same content, same component)
 */
export function SplitLayout({
  children,
  panel,
  panelOpen,
  onClosePanel,
  panelTitle = 'Details',
  inline = true,
}: {
  children: ReactNode;
  panel?: ReactNode;
  panelOpen?: boolean;
  onClosePanel?: () => void;
  panelTitle?: string;
  /** false = always a sheet (e.g. calendar view, where the grid needs the width) */
  inline?: boolean;
}) {
  const wide = useMediaQuery('(min-width: 1280px)') && inline;
  const showInline = wide && panelOpen && panel;
  return (
    <div className="flex items-start gap-8">
      <div className="min-w-0 flex-1">{children}</div>
      {showInline ? (
        <aside
          aria-label={panelTitle}
          className="w-(--w-panel-w) sticky top-20 hidden shrink-0 xl:block"
        >
          {panel}
        </aside>
      ) : null}
      {!wide && panel ? (
        <Dialog
          open={!!panelOpen}
          onClose={onClosePanel ?? (() => {})}
          title={panelTitle}
          variant="sheet"
          showClose
          className="max-w-lg"
        >
          {panel}
        </Dialog>
      ) : null}
    </div>
  );
}
