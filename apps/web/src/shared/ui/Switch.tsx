import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export const Switch = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'> & { label: string }
>(function Switch({ label, className, ...rest }, ref) {
  return (
    <span className={cn('relative inline-flex h-6 w-11 shrink-0', className)}>
      <input
        ref={ref}
        type="checkbox"
        role="switch"
        aria-label={label}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="bg-surface-raised border-line-strong peer-checked:bg-accent peer-checked:border-accent peer-focus-visible:outline-focus pointer-events-none absolute inset-0 rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50"
      />
      <span
        aria-hidden="true"
        className="bg-ink-muted peer-checked:bg-bg pointer-events-none absolute left-1 top-1 size-4 rounded-full transition-transform peer-checked:translate-x-5"
      />
    </span>
  );
});
