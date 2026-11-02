import { cn } from '@/shared/lib/cn';
import { Icon } from './icons';

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role={label ? 'status' : undefined} aria-label={label} className="inline-flex">
      <Icon name="spinner" className={cn('motion-safe:animate-spin', className)} />
    </span>
  );
}

/** Static placeholder geometry; pulses only when motion is allowed. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('bg-surface-raised rounded-chip motion-safe:animate-pulse', className)}
    />
  );
}
