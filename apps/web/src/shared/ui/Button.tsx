import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-fg font-semibold hover:bg-primary/85 active:bg-primary/75 disabled:bg-primary/40',
  secondary:
    'bg-surface text-ink border border-line font-medium hover:bg-surface-raised hover:border-line-strong active:bg-surface-raised disabled:text-ink-subtle',
  danger:
    'bg-danger-bg text-danger border border-danger/40 font-medium hover:border-danger active:brightness-110 disabled:opacity-50',
  ghost: 'text-ink-muted font-medium hover:bg-surface hover:text-ink active:bg-surface-raised',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  fullWidth?: boolean;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    loading,
    leadingIcon,
    trailingIcon,
    fullWidth,
    className,
    children,
    disabled,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-add-button={leadingIcon === 'add' || trailingIcon === 'add' ? 'true' : undefined}
      className={cn(
        'rounded-control text-body h-(--w-control-h) inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap px-4 transition-colors disabled:cursor-not-allowed',
        variants[variant],
        loading && 'bg-primary! opacity-100',
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : leadingIcon ? <Icon name={leadingIcon} /> : null}
      {children}
      {!loading && trailingIcon ? <Icon name={trailingIcon} /> : null}
    </button>
  );
});
