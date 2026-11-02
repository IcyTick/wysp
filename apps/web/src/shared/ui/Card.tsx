import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'md' | 'lg';
  /** Hover/active affordance for clickable cards (rows, option cards). */
  interactive?: boolean;
  /** Selected/focused treatment: 2px cyan outline (TaskRow · Focus, selected option). */
  selected?: boolean;
}

export function Card({ padding = 'md', interactive, selected, className, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'bg-surface rounded-card border',
        selected ? 'border-focus ring-focus ring-1' : 'border-line',
        padding === 'md' && 'p-4 md:p-5',
        padding === 'lg' && 'p-5 md:p-6',
        interactive &&
          'hover:border-line-strong hover:bg-surface-raised cursor-pointer transition-colors',
        className,
      )}
      {...rest}
    />
  );
}
