import { Navigate, Outlet, useLocation } from 'react-router';
import { paths } from '@/app/router/paths';
import { ErrorState, Spinner } from '@/shared/ui';
import { useSession } from '../api/session';

/** Layout route: workspace pages render only for a signed-in user; everyone else goes to /login. */
export function RequireAuth() {
  const { data, isPending, isError, refetch } = useSession();
  const loc = useLocation();
  if (isPending) {
    return (
      <div
        className="bg-bg text-ink-muted flex min-h-dvh items-center justify-center"
        data-testid="session-loading"
      >
        <Spinner label="Loading" className="size-6" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="bg-bg flex min-h-dvh items-center justify-center p-6">
        <ErrorState
          title="Couldn’t reach WYSP."
          message="Check your connection, then try again."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }
  if (!data)
    return <Navigate to={paths.logIn} replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}

/** Login/sign-up routes bounce signed-in users into the app. */
export function RedirectIfAuthed() {
  const { data, isPending } = useSession();
  if (isPending) return null;
  if (data) return <Navigate to={paths.today} replace />;
  return <Outlet />;
}
