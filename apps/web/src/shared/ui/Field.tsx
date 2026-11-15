import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon } from './icons';

interface FieldShellProps {
  label: string;
  required?: boolean;
  helper?: ReactNode;
  error?: string;
  id: string;
  children: ReactNode;
}

/** Label + control + helper/error text. Error is explicit text with an icon — never colour only. */
export function FieldShell({ label, required, helper, error, id, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-meta text-ink-muted font-medium">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-caption text-danger flex items-center gap-1.5">
          <Icon name="error" size="sm" />
          {error}
        </p>
      ) : helper ? (
        <p id={`${id}-msg`} className="text-caption text-ink-subtle">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

export const fieldControlClass =
  'w-full rounded-control border bg-field text-body text-ink placeholder:text-ink-subtle transition-colors outline-none ' +
  'focus:border-focus focus:ring-1 focus:ring-focus disabled:opacity-50';
export const fieldStateClass = (error?: string) =>
  error ? 'border-danger' : 'border-line hover:border-line-strong';

const control = fieldControlClass;
const state = fieldStateClass;

interface BaseProps {
  label: string;
  helper?: ReactNode;
  error?: string;
}

export const TextField = forwardRef<
  HTMLInputElement,
  BaseProps & InputHTMLAttributes<HTMLInputElement> & { endAdornment?: ReactNode }
>(function TextField(
  { label, helper, error, required, className, endAdornment, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} required={required} helper={helper} error={error}>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? `${fid}-msg` : undefined}
          className={cn(
            control,
            state(error),
            'h-(--w-control-h) px-3.5',
            endAdornment && 'pr-20 rtl:pr-3.5 rtl:pl-20',
            className,
          )}
          {...rest}
        />
        {endAdornment ? (
          <div className="absolute inset-y-0 right-1.5 rtl:right-auto rtl:left-1.5 flex items-center">{endAdornment}</div>
        ) : null}
      </div>
    </FieldShell>
  );
});

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ label, helper, error, required, className, id, rows = 3, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} required={required} helper={helper} error={error}>
      <textarea
        ref={ref}
        id={fid}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || helper ? `${fid}-msg` : undefined}
        className={cn(control, state(error), 'min-h-24 resize-y px-3.5 py-2.5', className)}
        {...rest}
      />
    </FieldShell>
  );
});

/** Native <select> (best mobile UX + a11y) styled to match; for rich menus use DropdownMenu. */
export const Select = forwardRef<
  HTMLSelectElement,
  BaseProps & SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ label, helper, error, required, className, id, children, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} required={required} helper={helper} error={error}>
      <div className="relative">
        <select
          ref={ref}
          id={fid}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? `${fid}-msg` : undefined}
          className={cn(
            control,
            state(error),
            'h-(--w-control-h) appearance-none pl-3.5 pr-10 rtl:pr-3.5 rtl:pl-10 text-left rtl:text-right',
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <Icon
          name="down"
          className="text-ink-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rtl:right-auto rtl:left-3"
        />
      </div>
    </FieldShell>
  );
});
