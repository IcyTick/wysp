import { useState, type ReactNode } from 'react';
import { Icon } from '@/shared/ui';

/** "Overdue · 1", "Due today · 6": heading + count, collapsible. */
export function TaskSection({
  title,
  count,
  children,
  tone,
  collapsible = true,
  testId,
}: {
  title: ReactNode;
  count?: number;
  children: ReactNode;
  tone?: string;
  collapsible?: boolean;
  testId?: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className="mt-8 first:mt-0" data-testid={testId}>
      <h2 className="text-body mb-3 flex items-center gap-2 font-semibold">
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="rounded-chip text-ink-muted hover:text-ink -ml-1 inline-flex size-6 items-center justify-center"
            aria-label={open ? 'Collapse section' : 'Expand section'}
          >
            <Icon name={open ? 'down' : 'forward'} size="sm" />
          </button>
        ) : null}
        <span className={tone}>{title}</span>
        {count !== undefined ? <span className="text-ink-muted font-normal">{count}</span> : null}
      </h2>
      {open ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul> : null}
    </section>
  );
}
