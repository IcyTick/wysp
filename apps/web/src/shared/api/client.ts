import type { ApiErrorBody, ApiErrorDetail, ErrorCode } from '@wysp/shared';

const BASE = import.meta.env.VITE_API_URL ?? '/api';

/** Any non-2xx response. `code` and `details` mirror the API's ApiErrorBody, so UI can branch on codes. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode | 'NETWORK',
    message: string,
    public readonly details: ApiErrorDetail[] = [],
    public readonly requestId?: string,
  ) {
    super(message);
  }

  /** First message for a form field, e.g. `err.fieldMessage('email')`. */
  fieldMessage(field: string): string | undefined {
    return this.details.find((d) => d.field === field)?.messages[0];
  }
}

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
