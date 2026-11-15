import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import { Icon, type IconName } from './icons';
import { IconButton } from './IconButton';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  icon?: IconName;
  tone?: 'default' | 'danger' | 'warning';
  /** dialog = centred modal · sheet = bottom sheet on mobile (centred modal from md up) */
  variant?: 'dialog' | 'sheet';
  /** Footer actions. Desktop: inline row. Mobile: stacked full-width, safe action first (Cancel above Delete). */
  actions?: ReactNode;
  children?: ReactNode;
  showClose?: boolean;
  className?: string;
}

const toneIcon = {
  default: 'text-ink-muted',
  danger: 'text-danger',
  warning: 'text-amber',
} as const;

/**
 * Built on the native <dialog>: focus trap, Escape, inert background and top-layer for free.
 * Put `autoFocus` on the safe action (e.g. Cancel) for destructive confirmations — focus starts there.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  tone = 'default',
  variant = 'dialog',
  actions,
  children,
  showClose = false,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const { t } = useT();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose(); // backdrop click
      }}
      className={cn(
        'bg-surface text-ink border-line shadow-dialog backdrop:bg-overlay m-auto w-[calc(100%-2rem)] max-w-md border p-0',
        variant === 'sheet'
          ? 'max-md:rounded-t-sheet md:rounded-dialog max-md:mb-0 max-md:w-full max-md:max-w-none max-md:rounded-b-none'
          : 'rounded-dialog',
        className,
      )}
    >
      {open ? (
        <div className="relative p-6">
          {showClose ? (
            <div className="absolute right-3 top-3 rtl:right-auto rtl:left-3">
              <IconButton
                icon="close"
                label={t('close', 'Close')}
                variant="ghost"
                tooltip={false}
                onClick={onClose}
              />
            </div>
          ) : null}
          {icon ? <Icon name={icon} size="lg" className={cn('mb-4', toneIcon[tone])} /> : null}
          <h2 id={titleId} className="text-title text-ink font-medium">
            {title}
          </h2>
          {description ? (
            <p id={descId} className="text-body text-ink-muted mt-3">
              {description}
            </p>
          ) : null}
          {children ? <div className="mt-5">{children}</div> : null}
          {actions ? (
            <div className="mt-6 flex flex-col gap-3 md:flex-row md:justify-end [&>*]:max-md:w-full">
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
