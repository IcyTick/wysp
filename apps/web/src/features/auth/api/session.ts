import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiUser } from '@wysp/shared';
import { ApiError, api, post } from '@/shared/api/client';

export const sessionKey = ['session'] as const;

/** The signed-in user, or `null` when logged out (a 401 is an answer, not an error). */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async (): Promise<ApiUser | null> => {
      try {
        return await api<ApiUser>('/v1/users/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** For components rendered inside <RequireAuth>, where the user is guaranteed. */
export function useUser(): ApiUser {
  const { data } = useSession();
  if (!data) throw new Error('useUser called without a session');
  return data;
}

function useAuthMutation<TVars>(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: TVars) => post<{ user: ApiUser }>(path, vars),
    onSuccess: ({ user }) => {
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' }); // never show a previous user's data
      qc.setQueryData(sessionKey, user);
    },
  });
}

export const useLogin = () =>
  useAuthMutation<{ email: string; password: string }>('/v1/auth/login');
export const useRegister = () =>
  useAuthMutation<{ name: string; email: string; password: string }>('/v1/auth/register');

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => post('/v1/auth/logout'),
    onSettled: () => {
      // keep the session query (the route guard observes it); drop everything else so no data leaks to the next user
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
      qc.setQueryData(sessionKey, null);
    },
  });
}
