import { useId } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

/** Radio-group semantics: Calendar|List, Light|Dark|System, status buttons. Selected shows ✓ + fill. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  fullWidth,
  compact,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentOption<T>[];
  label: string;
  className?: string;
  fullWidth?: boolean;
  compact?: boolean;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'bg-surface border-line rounded-control inline-flex gap-1 border p-1',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <label
            key={o.value}
            className={cn(
              compact ? 'text-meta px-2' : 'text-body px-3.5',
              'has-[:focus-visible]:outline-focus inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1',
              fullWidth && 'flex-1',
              selected ? 'bg-nav-active text-nav-active-fg' : 'text-ink-muted hover:text-ink',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={selected}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.icon ? <Icon name={o.icon} size="sm" /> : null}
            {o.label}
            {selected ? <Icon name="check" size="sm" /> : null}
          </label>
        );
      })}
    </div>
  );
}
