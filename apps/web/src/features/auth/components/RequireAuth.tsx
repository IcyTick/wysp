import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { paths } from '@/app/router/paths';
import { Spinner } from '@/shared/ui';
import { useSession } from '../api/session';
import { isGuestMode, setGuestMode } from '../lib/guest-storage';

/** Layout route: in v0.2 users log in as guest automatically. */
export function RequireAuth() {
  useEffect(() => {
    if (!isGuestMode()) {
      setGuestMode(true);
    }
  }, []);

  const { data, isPending } = useSession();
  if (isPending || !data) {
    return (
      <div
        className="bg-bg text-ink-muted flex min-h-dvh items-center justify-center"
        data-testid="session-loading"
      >
        <Spinner label="Loading" className="size-6" />
      </div>
    );
  }
  return <Outlet />;
}

/** Login/sign-up routes bounce directly into the app in v0.2. */
export function RedirectIfAuthed() {
  return <Navigate to={paths.today} replace />;
}
