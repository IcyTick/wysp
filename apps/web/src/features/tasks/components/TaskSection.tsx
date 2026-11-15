import { useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui';
import { useT, toPersianDigits } from '@/shared/lib/i18n';

/** "Overdue · 1", "Due today · 6": heading + count, collapsible. */
export function TaskSection({
  title,
  count,
  children,
  tone,
  collapsible = true,
  testId,
  isDropTarget,
  onDragOver,
  onDragLeave,
  onDrop,
  className,
}: {
  title: ReactNode;
  count?: number;
  children: ReactNode;
  tone?: string;
  collapsible?: boolean;
  testId?: string;
  isDropTarget?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  const { t, language } = useT();

  return (
    <section
      className={cn(
        'mt-8 rounded-2xl transition-all duration-200 first:mt-0',
        isDropTarget &&
          'bg-primary/10 ring-primary/60 border-primary/50 -mx-2 border-2 border-dashed p-3 ring-2',
        className,
      )}
      data-testid={testId}
      data-drop-zone={onDrop ? 'date-group' : undefined}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <h2 className="text-body mb-3 flex items-center gap-2 font-semibold">
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="rounded-chip text-ink-muted hover:text-ink -ml-1 rtl:-ml-0 rtl:-mr-1 inline-flex size-6 items-center justify-center"
            aria-label={open ? t('collapseSection', 'Collapse section') : t('expandSection', 'Expand section')}
          >
            <Icon
              name={open ? 'down' : 'forward'}
              size="sm"
            />
          </button>
        ) : null}
        <span className={tone}>{title}</span>
        {count !== undefined ? (
          <span className="text-ink-muted font-normal">
            {language === 'fa' ? toPersianDigits(count) : count}
          </span>
        ) : null}
        {isDropTarget ? (
          <span className="text-caption text-primary ml-auto rtl:ml-0 rtl:mr-auto animate-pulse font-medium">
            {t('dropToMoveHere', 'Drop to move here')}
          </span>
        ) : null}
      </h2>
      {open ? <ul className="m-0 flex list-none flex-col gap-2 p-0 px-1">{children}</ul> : null}
    </section>
  );
}
