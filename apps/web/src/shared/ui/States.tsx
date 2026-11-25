import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './icons';
import { LogoMark } from './Logo';
import { Skeleton } from './Spinner';

/** Quiet empty state: the light spirit, one headline, one next step (used sparingly, per the design). */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card
      padding="lg"
      className={cn('flex flex-col items-center py-12 text-center', className)}
      data-testid="empty-state"
    >
      <LogoMark size={56} />
      <h2 className="text-title text-ink mt-4 font-normal">{title}</h2>
      {children ? <p className="text-body text-ink-muted mt-3 max-w-sm">{children}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </Card>
  );
}

/** Plain-language failure with a recovery action. */
export function ErrorState({
  title,
  message,
  onRetry,
  action,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
}) {
  const { t } = useT();
  const resolvedTitle = title ?? t('couldNotLoadTasks', 'Couldn’t load your tasks.');
  const resolvedMessage =
    message ?? t('errorRetryDesc', 'Your saved work is safe. Check your connection, then try again.');

  return (
    <Card padding="lg" role="alert" className={cn('max-w-xl', className)} data-testid="error-state">
      <Icon name="warning" size="lg" className="text-amber" />
      <h2 className="text-title text-ink mt-3 font-normal">{resolvedTitle}</h2>
      <p className="text-body text-ink-muted mt-2">{resolvedMessage}</p>
      {onRetry || action ? (
        <div className="mt-5 flex flex-wrap gap-3">
          {onRetry ? (
            <Button leadingIcon="retry" onClick={onRetry}>
              {t('retry', 'Retry')}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </Card>
  );
}

/** Keeps task-row geometry while loading. */
export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  const { t } = useT();
  return (
    <div
      className={cn('flex flex-col gap-2', className)}
      aria-busy="true"
      aria-label={t('loading', 'Loading tasks')}
      data-testid="list-skeleton"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="bg-surface border-line rounded-card flex items-center gap-4 border p-4"
        >
          <Skeleton className="size-5 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
