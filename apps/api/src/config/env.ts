import { z } from 'zod';

const bool = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true' || v === '1'));

/**
 * The single, validated source of configuration. The app refuses to boot on invalid values, and the
 * error lists every problem at once. Defaults are safe for local development, never for production
 * (see docs/06-backend-foundation.md → Production checklist).
 */
export function buildEnvSchema(nodeEnv: string | undefined) {
  const prod = nodeEnv === 'production';
  return z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z
      .string({ required_error: 'DATABASE_URL is required' })
      .regex(/^postgres(ql)?:\/\//, 'must be a PostgreSQL connection string (postgresql://…)'),
    /** Browser origin allowed by CORS and by the CSRF origin check. */
    WEB_ORIGIN: z.string().url().default('http://localhost:5173'),

    SESSION_COOKIE_NAME: z.string().min(1).default('wysp_sid'),
    /** Sliding idle timeout. */
    SESSION_IDLE_DAYS: z.coerce.number().positive().default(30),
    /** Hard cap regardless of activity. */
    SESSION_ABSOLUTE_DAYS: z.coerce.number().positive().default(90),
    /** `Secure` cookie flag. Must be true in production (HTTPS). */
    COOKIE_SECURE: bool(prod),
    /** Set true when running behind a reverse proxy/load balancer so client IPs and https are trusted. */
    TRUST_PROXY: bool(false),

    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().positive().default(60),
    INVITATION_TTL_DAYS: z.coerce.number().positive().default(7),

    /** Requests/minute per client for every route, and the stricter cap for credential endpoints. */
    THROTTLE_DEFAULT_LIMIT: z.coerce.number().int().positive().default(120),
    THROTTLE_AUTH_LIMIT: z.coerce.number().int().positive().default(10),

    /** Swagger UI at /api/docs. Off by default in production. */
    API_DOCS_ENABLED: bool(!prod),
    /** Only `console` exists: emails are logged. Real provider = see modules/mail/mail.service.ts. */
    MAIL_MODE: z.enum(['console']).default('console'),
  });
}

export type Env = z.infer<ReturnType<typeof buildEnvSchema>>;
export const ENV = Symbol('ENV');

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): Env {
  const result = buildEnvSchema(raw.NODE_ENV).safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map(
      (i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  const env = result.data;
  if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
    throw new Error(
      'Invalid environment configuration:\n  - COOKIE_SECURE must be true in production',
    );
  }
  return env;
}
