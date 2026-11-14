import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  cloneElement,
} from 'react';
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
  onSelect: () => void;
}

type TriggerProps = {
  onClick?: () => void;
  onKeyDown?: (e: KeyboardEvent) => void;
  'aria-haspopup'?: 'menu';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
};

/**
 * Accessible menu: Enter/Space/ArrowDown opens, arrows/Home/End move, Escape closes and restores
 * focus to the trigger, outside click closes. Selected items show a ✓ (never colour alone).
 */
export function DropdownMenu({
  trigger,
  items,
  align = 'end',
  className,
}: {
  trigger: ReactElement<TriggerProps>;
  items: MenuItem[];
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const focusItem = (i: number) => {
    const els = root.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([disabled])');
    if (!els?.length) return;
    els[(i + els.length) % els.length]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    queueMicrotask(() => focusItem(0));
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    root.current?.querySelector<HTMLElement>('[aria-haspopup=menu]')?.focus();
  };

  const onMenuKey = (e: KeyboardEvent) => {
    const els = Array.from(
      root.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([disabled])') ?? [],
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

  return (
    <div ref={root} className={cn('relative inline-flex', className)}>
      {cloneElement(trigger, {
        onClick: () => setOpen((o) => !o),
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        },
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
      })}
      {open ? (
        <div
          id={menuId}
          role="menu"
          onKeyDown={onMenuKey}
          className={cn(
            'bg-surface shadow-popover rounded-card absolute top-full z-40 mt-2 flex w-max min-w-56 max-w-xs flex-col gap-1.5 p-2',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((it) => (
            <button
              key={it.key}
              role="menuitem"
              type="button"
              disabled={it.disabled}
              onClick={() => {
                it.onSelect();
                close();
              }}
              className={cn(
                'text-body h-(--w-control-h) flex w-full items-center gap-3 whitespace-nowrap rounded-[8px] px-3 text-left transition-colors focus-visible:outline-offset-0 disabled:opacity-50',
                it.destructive
                  ? 'text-danger hover:bg-danger-bg'
                  : 'text-ink hover:bg-surface-raised',
                it.selected && 'bg-nav-active text-nav-active-fg',
              )}
            >
              {it.icon ? <Icon name={it.icon} className={it.iconClassName} /> : null}
              <span className="flex-1 whitespace-nowrap">{it.label}</span>
              {it.selected ? <Icon name="check" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
