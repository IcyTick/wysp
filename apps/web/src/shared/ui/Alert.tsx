import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from './icons';

type Tone = 'success' | 'info' | 'warning' | 'error';
const tones: Record<Tone, { box: string; icon: IconName }> = {
  success: { box: 'bg-success-bg border-success/50 [&_.t]:text-success', icon: 'success' },
  info: { box: 'bg-info-bg border-info/50 [&_.t]:text-info', icon: 'info' },
  warning: { box: 'bg-warning-bg border-warning/50 [&_.t]:text-warning', icon: 'warning' },
  error: { box: 'bg-danger-bg border-danger/50 [&_.t]:text-danger', icon: 'error' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-card flex gap-3 border p-4', t.box, className)}
    >
      <span className="t mt-0.5">
        <Icon name={t.icon} />
      </span>
      <div className="min-w-0">
        <p className="text-body text-ink font-semibold">{title}</p>
        {children ? <div className="text-meta text-ink-muted mt-0.5">{children}</div> : null}
      </div>
    </div>
  );
}
