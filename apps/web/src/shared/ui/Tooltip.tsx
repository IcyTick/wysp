import { useId, type ReactElement, cloneElement } from 'react';
import { cn } from '@/shared/lib/cn';

/** CSS tooltip: shows on hover AND keyboard focus; the trigger gets aria-describedby. */
export function Tooltip({
  content,
  children,
  side = 'bottom',
  className,
}: {
  content: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
  side?: 'top' | 'bottom';
  className?: string;
}) {
  const id = useId();
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className={cn(
          'bg-surface-raised text-ink shadow-popover text-caption rounded-chip pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap px-2 py-1 font-medium opacity-0 transition-opacity delay-300 group-focus-within/tip:opacity-100 group-hover/tip:opacity-100',
          side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
        )}
      >
        {content}
      </span>
    </span>
  );
}
