import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiUser } from '@wysp/shared';
import { ApiError, api, post } from '@/shared/api/client';
import { useUiStore } from '@/stores/ui.store';
import { getGuestUser, isGuestMode, setGuestMode } from '../lib/guest-storage';

export const sessionKey = ['session'] as const;

/** The signed-in user, or `null` when logged out (a 401 is an answer, not an error). */
export function useSession() {
  const language = useUiStore((s) => s.language);
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: async (): Promise<ApiUser | null> => {
      if (isGuestMode()) {
        return getGuestUser();
      }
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

  if (isGuestMode() && query.data) {
    const isFa = language === 'fa';
    let name = isFa ? 'مهمان' : 'Guest';
    try {
      const raw = localStorage.getItem('wysp_guest_user');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.name && parsed.name !== 'Guest' && parsed.name !== 'مهمان') {
          name = parsed.name;
        }
      }
    } catch {
      /* ignore */
    }
    const guestUser: ApiUser = {
      ...query.data,
      email: '',
      name,
    };
    return {
      ...query,
      data: guestUser,
    };
  }

  return query;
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
    mutationFn: (vars: TVars) => {
      setGuestMode(false);
      return post<{ user: ApiUser }>(path, vars);
    },
    onSuccess: ({ user }) => {
      setGuestMode(false);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' }); // never show a previous user's data
      qc.setQueryData(sessionKey, user);
    },
  });
}

export const useLogin = () =>
  useAuthMutation<{ email: string; password: string }>('/v1/auth/login');
export const useRegister = () =>
  useAuthMutation<{ name: string; email: string; password: string }>('/v1/auth/register');

export function useLoginAsGuest() {
  const qc = useQueryClient();
  return async () => {
    setGuestMode(true);
    let user = getGuestUser();
    try {
      const res = await post<{ user: ApiUser }>('/v1/auth/guest');
      if (res?.user) {
        user = {
          ...res.user,
          email: '',
          name: getGuestUser().name,
        };
      }
    } catch {
      /* device-local fallback */
    }
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
    qc.setQueryData(sessionKey, user);
    return user;
  };
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      setGuestMode(false);
      try {
        await post('/v1/auth/logout');
      } catch {
        /* ignore if offline or local */
      }
    },
    onSettled: () => {
      setGuestMode(false);
      // keep the session query (the route guard observes it); drop everything else so no data leaks to the next user
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
      qc.setQueryData(sessionKey, null);
    },
  });
}
