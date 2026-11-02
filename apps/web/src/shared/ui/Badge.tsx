import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';

export type BadgeVariant = 'neutral' | 'primary' | 'lavender' | 'amber' | 'danger' | 'success';

const variants: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-raised text-ink-muted border-line',
  primary: 'bg-nav-active text-nav-active-fg border-transparent',
  lavender: 'bg-info-bg text-lavender border-lavender/30',
  amber: 'bg-warning-bg text-amber border-amber/30',
  danger: 'bg-danger-bg text-danger border-danger/30',
  success: 'bg-success-bg text-success border-success/30',
};

/** Status/priority/tag pill. Always pair colour with an icon or text (never colour alone). */
export function Badge({
  variant = 'neutral',
  icon,
  children,
  className,
}: {
  variant?: BadgeVariant;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'text-caption rounded-chip inline-flex items-center gap-1 whitespace-nowrap border px-2 py-0.5 font-medium',
        variants[variant],
        className,
      )}
    >
      {icon ? <Icon name={icon} size="sm" className="size-3.5" /> : null}
      {children}
    </span>
  );
}
