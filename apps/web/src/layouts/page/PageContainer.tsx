import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** Standard content frame: 24px gutters on mobile, 32px tablet, 44px desktop; consistent top rhythm. */
export function PageContainer({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-(--w-gutter) pb-10 pt-6 md:px-8 md:pt-10 lg:px-11', className)}
      {...rest}
    />
  );
}
