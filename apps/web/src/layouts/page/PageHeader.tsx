import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatEyebrowDate } from '@/shared/lib/date';
import { useT } from '@/shared/lib/i18n';

/**
 * Eyebrow (date or context) · display title · subtitle · actions.
 * Actions sit to the right on ≥768 and drop below the text on mobile (full width when `stackActions`).
 */
export function PageHeader({
  eyebrow,
  title,
  titleAdornment,
  subtitle,
  actions,
  className,
}: {
  eyebrow?: string | null;
  title: string;
  titleAdornment?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const { language } = useT();
  const displayEyebrow = eyebrow === undefined ? formatEyebrowDate(new Date(), language) : eyebrow;

  return (
    <div
      className={cn('flex flex-col gap-5 md:flex-row md:items-start md:justify-between', className)}
    >
      <div className="min-w-0">
        {displayEyebrow ? (
          <p className="text-caption text-ink-muted uppercase tracking-[0.02em]">{displayEyebrow}</p>
        ) : null}
        <h1 className="text-display text-ink mt-3 flex items-center gap-3 font-medium">
          {title}
          {titleAdornment}
        </h1>
        {subtitle ? <p className="text-body text-ink-muted mt-3">{subtitle}</p> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2 max-md:[&>*]:w-full">{actions}</div>
      ) : null}
    </div>
  );
}
