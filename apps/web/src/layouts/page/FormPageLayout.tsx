import type { ReactNode } from 'react';

/** Form page frame (Add/Edit task/project, Create group, Invite): form column + optional preview aside (≥1024). */
export function FormPageLayout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">{children}</div>
      {aside ? <aside className="hidden lg:block">{aside}</aside> : null}
    </div>
  );
}
