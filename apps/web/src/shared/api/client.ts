import type { ApiErrorBody } from '@wysp/shared';
import { ApiError } from './errors';
import { handleGuestRequest, isGuestHandledPath, isGuestMode } from '@/features/auth/lib/guest-storage';

export { ApiError };

const BASE = import.meta.env.VITE_API_URL ?? '/api';

type Params = Record<string, string | number | boolean | string[] | undefined>;

export function toSearch(params: Params): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    sp.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export async function api<T = void>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  if (isGuestMode() && isGuestHandledPath(path, init)) {
    return handleGuestRequest<T>(path, init);
  }

  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      credentials: 'include',
      ...rest,
      headers: {
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK',
      'We couldn’t reach the server. Check your connection and try again.',
    );
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as (Partial<ApiErrorBody> & T) | null;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.code ?? 'INTERNAL_ERROR',
      body?.message ?? 'Something went wrong. Please try again.',
      body?.details,
      body?.requestId,
    );
  }
  return body as T;
}

export const get = <T>(path: string, params: Params = {}) => api<T>(`${path}${toSearch(params)}`);
export const post = <T = void>(path: string, json?: unknown) =>
  api<T>(path, { method: 'POST', json: json ?? {} });
export const patch = <T>(path: string, json: unknown) => api<T>(path, { method: 'PATCH', json });
export const del = <T = void>(path: string) => api<T>(path, { method: 'DELETE' });
