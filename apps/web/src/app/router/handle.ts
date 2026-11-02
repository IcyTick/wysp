import { useMatches } from 'react-router';

/** Route metadata consumed by the shell (breadcrumb, document title, nav highlight). */
export interface RouteHandle {
  title: string;
  /** Sidebar/tab key to keep highlighted for nested routes (e.g. /projects/:id/edit → projects). */
  nav?: string;
  /** Form pages: on mobile hide the header and bottom nav (the page has its own back link + sticky actions). */
  immersive?: boolean;
}

export function useRouteHandle(): RouteHandle | undefined {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const h = matches[i]?.handle as RouteHandle | undefined;
    if (h?.title) return h;
  }
  return undefined;
}
