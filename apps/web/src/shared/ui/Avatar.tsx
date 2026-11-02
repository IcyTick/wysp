import { cn } from '@/shared/lib/cn';

import { initials } from '@/shared/lib/initials';

export function Avatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.33) }}
      className={cn(
        'bg-nav-active text-nav-active-fg inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
