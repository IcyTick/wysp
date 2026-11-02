import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';
import { Tooltip } from './Tooltip';

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label'
> {
  icon: IconName;
  /** Required: icon-only controls must be named. Also shown as the tooltip. */
  label: string;
  variant?: 'outline' | 'ghost' | 'primary';
  tooltip?: boolean;
}

const variants = {
  outline: 'bg-surface border border-line text-ink-muted hover:text-ink hover:border-line-strong',
  ghost: 'text-ink-muted hover:bg-surface hover:text-ink',
  primary: 'bg-primary text-primary-fg hover:bg-primary/85',
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'outline', tooltip = true, className, type = 'button', ...rest },
  ref,
) {
  const btn = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(
        'rounded-control size-(--w-control-h) inline-flex shrink-0 items-center justify-center transition-colors disabled:opacity-50',
        variants[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
  return tooltip ? <Tooltip content={label}>{btn}</Tooltip> : btn;
});
