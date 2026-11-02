import type { CookieOptions, Response } from 'express';
import type { Env } from '../../config/env';

/** httpOnly (no JS access), SameSite=Lax (not sent on cross-site POSTs), Secure in production. */
const base = (env: Env): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.COOKIE_SECURE,
  path: '/',
});

export const setSessionCookie = (res: Response, env: Env, token: string, maxAgeMs: number) =>
  res.cookie(env.SESSION_COOKIE_NAME, token, { ...base(env), maxAge: maxAgeMs });

export const clearSessionCookie = (res: Response, env: Env) =>
  res.clearCookie(env.SESSION_COOKIE_NAME, base(env));
