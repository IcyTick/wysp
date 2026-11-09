import type { ReactNode } from 'react';

/** Form footer: inline on desktop; sticky full-width bar with 44px targets on mobile. */
export function FormActions({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="max-md:bg-bg max-md:border-line max-md:-mx-(--w-gutter) max-md:px-(--w-gutter) flex flex-col-reverse gap-3 max-md:sticky max-md:bottom-0 max-md:border-t max-md:py-3 md:flex-row md:items-center">
      <div className="flex gap-3 md:order-1 max-md:[&>*]:flex-1">{children}</div>
      {end ? <div className="md:order-2 md:ml-auto max-md:[&>*]:w-full">{end}</div> : null}
    </div>
  );
}
