import type { ReactNode } from 'react';

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="text-caption border-line text-ink-muted rounded-[6px] border px-1.5 py-0.5 font-sans">
      {children}
    </kbd>
  );
}
