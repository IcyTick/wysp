import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon } from './icons';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size'
> {
  /** Visible label. For label-less use (task rows) pass aria-label instead. */
  label?: ReactNode;
  /** square = form checkbox · circle = task completion toggle */
  shape?: 'square' | 'circle';
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, shape = 'square', className, ...rest },
  ref,
) {
  return (
    <label
      className={cn(
        'group/cb inline-flex min-h-6 items-center gap-3',
        rest.disabled ? 'opacity-50' : 'cursor-pointer',
        className,
      )}
    >
      <span className="relative inline-flex size-5 shrink-0">
        <input
          ref={ref}
          type="checkbox"
          className="peer absolute inset-0 z-10 m-0 size-5 cursor-[inherit] opacity-0"
          {...rest}
        />
        <span
          aria-hidden="true"
          className={cn(
            'border-ink-muted text-primary-fg peer-checked:bg-primary peer-checked:border-primary group-hover/cb:border-ink peer-focus-visible:outline-focus pointer-events-none inline-flex size-5 items-center justify-center border-[1.5px] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-[:not(:checked)]:[&>svg]:hidden',
            shape === 'circle' ? 'rounded-full' : 'rounded-[6px]',
          )}
        >
          <Icon name="check" size="sm" className="size-3.5" />
        </span>
      </span>
      {label ? <span className="text-body text-ink">{label}</span> : null}
    </label>
  );
});
