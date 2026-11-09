import { useEffect, useRef, type MutableRefObject, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { Button, Dialog } from '@/shared/ui';

/**
 * "Discard your changes?" for any form: blocks in-app navigation and refresh while `dirty`.
 * Call `markSaved()` right before navigating away after a successful save (it is read synchronously).
 */
export function useUnsavedGuard(
  dirty: boolean,
  bypass?: MutableRefObject<boolean>,
): { markSaved: () => void; dialog: ReactNode } {
  const saved = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !saved.current &&
      !bypass?.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!saved.current && !bypass?.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, bypass]);
  return {
    markSaved: () => {
      saved.current = true;
    },
    dialog: (
      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        icon="warning"
        tone="warning"
        title="Discard your changes?"
        description="Your changes haven’t been saved. Keep editing to avoid losing them."
        actions={
          <>
            <Button autoFocus onClick={() => blocker.reset?.()}>
              Keep editing
            </Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              Discard changes
            </Button>
          </>
        }
      />
    ),
  };
}
