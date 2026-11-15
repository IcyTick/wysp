import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';

export interface MenuItem {
  key: string;
  label: string;
  icon?: IconName;
  iconClassName?: string;
  destructive?: boolean;
  selected?: boolean;
  disabled?: boolean;
  divider?: boolean;
  onSelect: () => void;
}

type TriggerProps = {
  onClick?: () => void;
  onKeyDown?: (e: KeyboardEvent) => void;
  'aria-haspopup'?: 'menu';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
};

export interface DropdownMenuProps {
  trigger: ReactElement<TriggerProps>;
  items: MenuItem[];
  align?: 'start' | 'end';
  side?: 'top' | 'bottom' | 'auto';
  className?: string;
  menuClassName?: string;
}

interface Coords {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  maxHeight?: number;
}

/**
 * Accessible menu: Enter/Space/ArrowDown opens, arrows/Home/End move, Escape closes and restores
 * focus to the trigger, outside click closes. Selected items show a ✓ (never colour alone).
 *
 * Rendered via createPortal to document.body with fixed positioning so it freely overflows any
 * parent container (including compact sidebars, headers, dialogs, and tables) without being clipped.
 */
export function DropdownMenu({
  trigger,
  items,
  align = 'end',
  side = 'auto',
  className,
  menuClassName,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuEl = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const [coords, setCoords] = useState<Coords>({});
  const [computedSide, setComputedSide] = useState<'top' | 'bottom'>(
    side === 'top' ? 'top' : 'bottom',
  );
  const [computedAlign, setComputedAlign] = useState<'left' | 'right'>('right');

  const updatePosition = useCallback(() => {
    if (!root.current) return;
    const rect = root.current.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // Determine vertical side (top vs bottom)
    let nextSide: 'top' | 'bottom';
    if (side === 'top') {
      nextSide = 'top';
    } else if (side === 'bottom') {
      nextSide = 'bottom';
    } else {
      // Auto: if not enough space below (< 280px) and more room above, open on top
      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < 280 && spaceAbove > spaceBelow) {
        nextSide = 'top';
      } else {
        nextSide = 'bottom';
      }
    }
    setComputedSide(nextSide);

    // Determine horizontal physical alignment to prevent viewport clipping
    const isRtl =
      document.documentElement.dir === 'rtl' ||
      document.documentElement.getAttribute('dir') === 'rtl';

    // In LTR: 'start' prefers 'left' (align left, open right), 'end' prefers 'right' (align right, open left).
    // In RTL: 'start' prefers 'right' (align right, open left), 'end' prefers 'left' (align left, open right).
    const preferredPhysical: 'left' | 'right' = isRtl
      ? (align === 'start' ? 'right' : 'left')
      : (align === 'start' ? 'left' : 'right');

    const menuWidth = menuEl.current?.offsetWidth || 240;
    let physicalAlign: 'left' | 'right' = preferredPhysical;

    if (physicalAlign === 'left') {
      // Opening to the right from rect.left: check if it overflows right viewport edge
      if (rect.left + menuWidth > vw - 8 && rect.right >= menuWidth) {
        physicalAlign = 'right';
      }
    } else {
      // Opening to the left from rect.right: check if it overflows left viewport edge
      if (rect.right - menuWidth < 8 && vw - rect.left >= menuWidth) {
        physicalAlign = 'left';
      }
    }

    setComputedAlign(physicalAlign);

    const nextCoords: Coords = {};
    const VERTICAL_GAP = 6;
    const VIEWPORT_PADDING = 8;

    if (nextSide === 'top') {
      nextCoords.bottom = Math.max(VIEWPORT_PADDING, vh - rect.top + VERTICAL_GAP);
      nextCoords.maxHeight = Math.min(416, Math.max(120, rect.top - VIEWPORT_PADDING * 2));
    } else {
      nextCoords.top = Math.max(VIEWPORT_PADDING, rect.bottom + VERTICAL_GAP);
      nextCoords.maxHeight = Math.min(416, Math.max(120, vh - rect.bottom - VIEWPORT_PADDING * 2));
    }

    if (physicalAlign === 'left') {
      let left = rect.left;
      if (left + menuWidth > vw - VIEWPORT_PADDING) {
        left = Math.max(VIEWPORT_PADDING, vw - menuWidth - VIEWPORT_PADDING);
      }
      nextCoords.left = Math.max(VIEWPORT_PADDING, left);
    } else {
      let right = vw - rect.right;
      if (vw - right - menuWidth < VIEWPORT_PADDING) {
        right = Math.max(VIEWPORT_PADDING, vw - menuWidth - VIEWPORT_PADDING);
      }
      nextCoords.right = Math.max(VIEWPORT_PADDING, right);
    }

    setCoords(nextCoords);
  }, [side, align]);

  const focusItem = (i: number) => {
    const els = menuEl.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([disabled])');
    if (!els?.length) return;
    els[(i + els.length) % els.length]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const frameId = requestAnimationFrame(() => updatePosition());
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!root.current?.contains(target) && !menuEl.current?.contains(target)) {
        setOpen(false);
      }
    };
    const onResize = () => updatePosition();
    const onScroll = () => updatePosition();

    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });

    queueMicrotask(() => focusItem(0));

    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [open, updatePosition]);

  const close = () => {
    setOpen(false);
    root.current?.querySelector<HTMLElement>('[aria-haspopup=menu]')?.focus();
  };

  const onMenuKey = (e: KeyboardEvent) => {
    const els = Array.from(
      menuEl.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([disabled])') ?? [],
    );
    const idx = els.indexOf(document.activeElement as HTMLElement);
    const stop = () => e.preventDefault();
    if (e.key === 'ArrowDown') {
      stop();
      focusItem(idx + 1);
    } else if (e.key === 'ArrowUp') {
      stop();
      focusItem(idx - 1);
    } else if (e.key === 'Home') {
      stop();
      focusItem(0);
    } else if (e.key === 'End') {
      stop();
      focusItem(els.length - 1);
    } else if (e.key === 'Escape') {
      stop();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') setOpen(false);
  };

  const menuJsx =
    open && typeof document !== 'undefined' ? (
      <div
        ref={menuEl}
        id={menuId}
        role="menu"
        onKeyDown={onMenuKey}
        style={{
          position: 'fixed',
          top: coords.top !== undefined ? `${coords.top}px` : undefined,
          bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
          left: coords.left !== undefined ? `${coords.left}px` : undefined,
          right: coords.right !== undefined ? `${coords.right}px` : undefined,
          maxHeight: coords.maxHeight !== undefined ? `${coords.maxHeight}px` : undefined,
          visibility:
            coords.top !== undefined || coords.bottom !== undefined ? 'visible' : 'hidden',
        }}
        className={cn(
          'bg-surface shadow-popover rounded-card fixed z-[9999] flex w-max min-w-56 max-w-[calc(100vw-1.5rem)] flex-col gap-1.5 p-2',
          'overflow-y-auto overscroll-contain transition-all duration-150',
          computedSide === 'top'
            ? computedAlign === 'right'
              ? 'origin-bottom-right'
              : 'origin-bottom-left'
            : computedAlign === 'right'
              ? 'origin-top-right'
              : 'origin-top-left',
          menuClassName,
        )}
      >
        {items.map((it) => (
          <div key={it.key} className="contents">
            {it.divider ? (
              <div className="border-line -mx-1 my-1 border-t" role="separator" />
            ) : null}
            <button
              role="menuitem"
              type="button"
              disabled={it.disabled}
              onClick={() => {
                it.onSelect();
                close();
              }}
              className={cn(
                'text-body h-(--w-control-h) flex w-full items-center gap-3 whitespace-nowrap rounded-[8px] px-3 text-left rtl:text-right transition-colors focus-visible:outline-offset-0 disabled:opacity-50 cursor-pointer',
                it.destructive
                  ? 'text-danger hover:bg-danger-bg'
                  : 'text-ink hover:bg-surface-raised',
                it.selected && 'bg-nav-active text-nav-active-fg',
              )}
            >
              {it.icon ? <Icon name={it.icon} className={it.iconClassName} /> : null}
              <span className="flex-1 whitespace-nowrap text-left rtl:text-right">{it.label}</span>
              {it.selected ? <Icon name="check" /> : null}
            </button>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div ref={root} className={cn('relative inline-flex', className)}>
      {cloneElement(trigger, {
        onClick: () => {
          if (!open) updatePosition();
          setOpen((o) => !o);
        },
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            updatePosition();
            setOpen(true);
          }
        },
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
      })}
      {menuJsx ? createPortal(menuJsx, document.body) : null}
    </div>
  );
}
