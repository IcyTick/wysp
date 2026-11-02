import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';

/**
 * Lets a page put its own actions into the shell's top bar (e.g. Inbox: Search inbox · Sort · Filter)
 * without the shell knowing about features.
 */
export const TOPBAR_SLOT_ID = 'wysp-topbar-actions';

const subscribe = () => () => {};
export function TopBarActions({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribe,
    () => document.getElementById(TOPBAR_SLOT_ID),
    () => null,
  );
  return target ? createPortal(children, target) : null;
}
