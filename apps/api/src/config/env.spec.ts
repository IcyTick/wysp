import { loadEnv } from './env';

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' } as NodeJS.ProcessEnv;

describe('loadEnv', () => {
  it('applies safe development defaults', () => {
    const env = loadEnv(base);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      COOKIE_SECURE: false,
      API_DOCS_ENABLED: true,
      MAIL_MODE: 'console',
    });
  });

  it('fails fast and lists every problem', () => {
    const run = () => loadEnv({ DATABASE_URL: 'mysql://x', PORT: 'abc' } as NodeJS.ProcessEnv);
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).toThrow(/PORT/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => loadEnv({} as NodeJS.ProcessEnv)).toThrow(/DATABASE_URL/);
  });

  it('production defaults: Secure cookies on, docs off; Secure cannot be disabled', () => {
    const env = loadEnv({ ...base, NODE_ENV: 'production' });
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.API_DOCS_ENABLED).toBe(false);
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' })).toThrow(
      /COOKIE_SECURE/,
    );
  });
});
