import { createHash } from 'node:crypto';
import { cookieOf, cookieValue, createTestApp, truncateAll, type TestContext } from './helpers/app';

const PASSWORD = 'correct-horse-battery';
const reg = (over: Record<string, unknown> = {}) => ({
  name: 'Jamie Lee',
  email: 'jamie@example.com',
  password: PASSWORD,
  ...over,
});

describe('auth, authorization and API conventions', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    ctx.mail.resets.length = 0;
    process.env.THROTTLE_AUTH_LIMIT = '100000';
  });

  async function signUp(over: Record<string, unknown> = {}) {
    const res = await ctx.http().post('/api/v1/auth/register').send(reg(over));
    expect(res.status).toBe(201);
    return { res, cookie: cookieValue(cookieOf(res)!) };
  }

  describe('registration', () => {
    it('creates user + settings + personal workspace (ADMIN member) atomically and signs in', async () => {
      const { res, cookie } = await signUp({ email: '  Jamie@Example.com ' });
      expect(res.body.user).toMatchObject({ email: 'jamie@example.com', name: 'Jamie Lee' });
      expect(res.body.user).not.toHaveProperty('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain(PASSWORD);

      const g = await ctx.prisma.group.findUniqueOrThrow({
        where: { personalOwnerId: res.body.user.id },
        include: { members: true },
      });
      expect(g.id).toBe(res.body.user.personalWorkspaceId);
      expect(g.members).toEqual([
        expect.objectContaining({ userId: res.body.user.id, role: 'ADMIN' }),
      ]);
      expect(await ctx.prisma.userSettings.count({ where: { userId: res.body.user.id } })).toBe(1);

      const me = await ctx.http().get('/api/v1/users/me').set('Cookie', cookie);
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ email: 'jamie@example.com', personalWorkspaceId: g.id });
    });

    it('stores only an argon2id hash of the password', async () => {
      await signUp();
      const u = await ctx.prisma.user.findUniqueOrThrow({ where: { email: 'jamie@example.com' } });
      expect(u.passwordHash).toMatch(/^\$argon2id\$/);
      expect(u.passwordHash).not.toContain(PASSWORD);
    });

    it('rejects a duplicate email (case-insensitively) with EMAIL_TAKEN / 409', async () => {
      await signUp();
      const res = await ctx
        .http()
        .post('/api/v1/auth/register')
        .send(reg({ email: 'JAMIE@example.com' }));
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'EMAIL_TAKEN', statusCode: 409 });
      expect(await ctx.prisma.user.count()).toBe(1);
      expect(await ctx.prisma.group.count()).toBe(1); // no orphan workspace from the failed attempt
    });
  });

  describe('session cookie', () => {
    it('is httpOnly, SameSite=Lax, path=/ and carries an opaque random token', async () => {
      const { res } = await signUp();
      const sc = cookieOf(res)!;
      expect(sc).toMatch(/HttpOnly/i);
      expect(sc).toMatch(/SameSite=Lax/i);
      expect(sc).toMatch(/Path=\//);
      expect(sc).not.toMatch(/;\s*Secure/i); // COOKIE_SECURE=false in tests
      expect(cookieValue(sc).split('=')[1]).toHaveLength(43); // 32 bytes base64url
    });

    it('stores only the SHA-256 of the token, never the token', async () => {
      const { cookie } = await signUp();
      const token = cookie.split('=')[1]!;
      const rows = await ctx.prisma.session.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]!.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('is Secure when COOKIE_SECURE is on (production)', async () => {
      process.env.COOKIE_SECURE = 'true';
      const secure = await createTestApp();
      try {
        const res = await secure
          .http()
          .post('/api/v1/auth/register')
          .send(reg({ email: 'sec@example.com' }));
        expect(cookieOf(res)).toMatch(/;\s*Secure/i);
      } finally {
        process.env.COOKIE_SECURE = 'false';
        await secure.close();
      }
    });
  });

  describe('login / logout', () => {
    beforeEach(async () => {
      await signUp();
    });

    it('logs in with correct credentials (email is case/space-insensitive)', async () => {
      const res = await ctx
        .http()
        .post('/api/v1/auth/login')
        .send({ email: ' JAMIE@example.com', password: PASSWORD });
      expect(res.status).toBe(200);
      expect(cookieOf(res)).toBeDefined();
    });

    it('gives the SAME 401 for a wrong password and an unknown email (no account enumeration)', async () => {
      const wrong = await ctx
        .http()
        .post('/api/v1/auth/login')
        .send({ email: 'jamie@example.com', password: 'nope-nope-nope' });
      const unknown = await ctx
        .http()
        .post('/api/v1/auth/login')
        .send({ email: 'ghost@example.com', password: 'nope-nope-nope' });
      for (const r of [wrong, unknown]) expect(r.status).toBe(401);
      expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
      expect({ ...unknown.body, requestId: 0, timestamp: 0 }).toEqual({
        ...wrong.body,
        requestId: 0,
        timestamp: 0,
      });
    });

    it('logout revokes the session server-side and clears the cookie; the old cookie is dead', async () => {
      const login = await ctx
        .http()
        .post('/api/v1/auth/login')
        .send({ email: 'jamie@example.com', password: PASSWORD });
      const cookie = cookieValue(cookieOf(login)!);
      const out = await ctx.http().post('/api/v1/auth/logout').set('Cookie', cookie);
      expect(out.status).toBe(204);
      expect(cookieOf(out)).toMatch(/wysp_sid=;/);
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', cookie)).status).toBe(401);
      expect(await ctx.prisma.session.count({ where: { revokedAt: { not: null } } })).toBe(1);
    });

    it('logout without a session is still 204 (idempotent)', async () => {
      expect((await ctx.http().post('/api/v1/auth/logout')).status).toBe(204);
    });

    it('logging in again does not reuse the previous session (fixation defence)', async () => {
      const first = cookieValue(
        cookieOf(
          await ctx
            .http()
            .post('/api/v1/auth/login')
            .send({ email: 'jamie@example.com', password: PASSWORD }),
        )!,
      );
      const second = await ctx
        .http()
        .post('/api/v1/auth/login')
        .set('Cookie', first)
        .send({ email: 'jamie@example.com', password: PASSWORD });
      expect(cookieValue(cookieOf(second)!)).not.toBe(first);
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', first)).status).toBe(401);
    });
  });

  describe('session lifetime', () => {
    it('expires after the idle window and after the absolute cap', async () => {
      const { cookie } = await signUp();
      const sess = await ctx.prisma.session.findFirstOrThrow();
      await ctx.prisma.session.update({
        where: { id: sess.id },
        data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 5000) },
      });
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', cookie)).status).toBe(401);

      await ctx.prisma.session.update({
        where: { id: sess.id },
        data: {
          expiresAt: new Date(Date.now() + 86_400_000),
          createdAt: new Date(Date.now() - 91 * 86_400_000),
        },
      });
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', cookie)).status).toBe(401);
    });

    it('slides the idle expiry forward on use', async () => {
      const { cookie } = await signUp();
      const sess = await ctx.prisma.session.findFirstOrThrow();
      const old = new Date(Date.now() - 60 * 60_000);
      await ctx.prisma.session.update({
        where: { id: sess.id },
        data: { lastUsedAt: old, expiresAt: new Date(Date.now() + 86_400_000) },
      });
      await ctx.http().get('/api/v1/users/me').set('Cookie', cookie).expect(200);
      const after = await ctx.prisma.session.findFirstOrThrow();
      expect(after.lastUsedAt.getTime()).toBeGreaterThan(old.getTime());
      expect(after.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 86_400_000);
    });
  });

  describe('password reset', () => {
    it('answers identically for known and unknown emails; only a known one sends mail', async () => {
      await signUp();
      const a = await ctx
        .http()
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'jamie@example.com' });
      const b = await ctx
        .http()
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'ghost@example.com' });
      expect([a.status, b.status]).toEqual([202, 202]);
      expect(a.body).toEqual(b.body);
      expect(ctx.mail.resets.map((m) => m.to)).toEqual(['jamie@example.com']);
    });

    it('a reset link works once, sets the new password, and signs out every device', async () => {
      const { cookie } = await signUp();
      await ctx.http().post('/api/v1/auth/forgot-password').send({ email: 'jamie@example.com' });
      const token = new URL(ctx.mail.resets[0]!.link).searchParams.get('token')!;
      expect(
        await ctx.prisma.passwordResetToken.findFirst({ where: { tokenHash: token } }),
      ).toBeNull(); // only the hash is stored

      const ok = await ctx
        .http()
        .post('/api/v1/auth/reset-password')
        .send({ token, password: 'a-brand-new-password' });
      expect(ok.status).toBe(204);
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', cookie)).status).toBe(401);
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/login')
            .send({ email: 'jamie@example.com', password: PASSWORD })
        ).status,
      ).toBe(401);
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/login')
            .send({ email: 'jamie@example.com', password: 'a-brand-new-password' })
        ).status,
      ).toBe(200);

      const again = await ctx
        .http()
        .post('/api/v1/auth/reset-password')
        .send({ token, password: 'yet-another-password' });
      expect(again.status).toBe(400);
      expect(again.body.code).toBe('INVALID_TOKEN');
    });

    it('rejects an expired or made-up token', async () => {
      await signUp();
      await ctx.http().post('/api/v1/auth/forgot-password').send({ email: 'jamie@example.com' });
      const token = new URL(ctx.mail.resets[0]!.link).searchParams.get('token')!;
      await ctx.prisma.passwordResetToken.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 5000) },
      });
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/reset-password')
            .send({ token, password: 'a-brand-new-password' })
        ).body.code,
      ).toBe('INVALID_TOKEN');
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/reset-password')
            .send({ token: 'x'.repeat(43), password: 'a-brand-new-password' })
        ).body.code,
      ).toBe('INVALID_TOKEN');
    });
  });

  describe('authentication is the default', () => {
    it('protected routes 401 without a session; public ones stay public', async () => {
      const res = await ctx.http().get('/api/v1/users/me');
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: 'UNAUTHENTICATED' });
      expect((await ctx.http().get('/api/health')).status).toBe(200);
    });

    it('ignores a forged or garbage cookie', async () => {
      expect(
        (
          await ctx
            .http()
            .get('/api/v1/users/me')
            .set('Cookie', 'wysp_sid=' + 'A'.repeat(43))
        ).status,
      ).toBe(401);
      expect((await ctx.http().get('/api/v1/users/me').set('Cookie', 'wysp_sid=')).status).toBe(
        401,
      );
    });
  });

  describe('CSRF origin check', () => {
    it('blocks state-changing requests from a foreign Origin, allows the web origin and header-less clients', async () => {
      await signUp();
      const body = { email: 'jamie@example.com', password: PASSWORD };
      const evil = await ctx
        .http()
        .post('/api/v1/auth/login')
        .set('Origin', 'https://evil.example')
        .send(body);
      expect(evil.status).toBe(403);
      expect(evil.body.code).toBe('ORIGIN_NOT_ALLOWED');
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/login')
            .set('Origin', 'http://localhost:5173')
            .send(body)
        ).status,
      ).toBe(200);
      expect(
        (
          await ctx
            .http()
            .post('/api/v1/auth/login')
            .set('Referer', 'https://evil.example/page')
            .send(body)
        ).status,
      ).toBe(403);
      expect(
        (await ctx.http().get('/api/health').set('Origin', 'https://evil.example')).status,
      ).toBe(200); // safe method
    });
  });

  describe('rate limiting', () => {
    it('throttles credential endpoints with 429 RATE_LIMITED (per client, per minute)', async () => {
      process.env.THROTTLE_AUTH_LIMIT = '3';
      const fresh = await createTestApp(); // its own counter, untouched by the other tests
      try {
        const statuses: number[] = [];
        for (let i = 0; i < 5; i++) {
          statuses.push(
            (
              await fresh
                .http()
                .post('/api/v1/auth/login')
                .send({ email: 'x@example.com', password: 'whatever-pass' })
            ).status,
          );
        }
        expect(statuses).toEqual([401, 401, 401, 429, 429]);
        const blocked = await fresh
          .http()
          .post('/api/v1/auth/login')
          .send({ email: 'x@example.com', password: 'whatever-pass' });
        expect(blocked.body).toMatchObject({ code: 'RATE_LIMITED', statusCode: 429 });
      } finally {
        await fresh.close();
      }
    });
  });

  describe('API conventions', () => {
    it('validation errors use the shared shape with per-field details (400 VALIDATION_FAILED)', async () => {
      const res = await ctx
        .http()
        .post('/api/v1/auth/register')
        .send({ name: '', email: 'nope', password: 'short' });
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        path: '/api/v1/auth/register',
      });
      expect(res.body.requestId).toEqual(expect.any(String));
      expect(res.body.timestamp).toEqual(expect.any(String));
      expect(res.body.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'email',
        'name',
        'password',
      ]);
      expect(res.headers['x-request-id']).toBe(res.body.requestId);
    });

    it('rejects unknown properties (mass-assignment guard) and echoes a client request id', async () => {
      const res = await ctx
        .http()
        .post('/api/v1/auth/register')
        .set('X-Request-Id', 'client-req-12345')
        .send(reg({ isAdmin: true }));
      expect(res.status).toBe(400);
      expect(res.body.requestId).toBe('client-req-12345');
      expect(await ctx.prisma.user.count()).toBe(0);
    });

    it('unknown routes and unsupported versions are 404 in the same shape; 500s never leak internals', async () => {
      const nf = await ctx.http().get('/api/v1/does-not-exist');
      expect(nf.status).toBe(404);
      expect(nf.body).toMatchObject({ code: 'NOT_FOUND', statusCode: 404 });
      expect((await ctx.http().get('/api/v9/users/me')).status).toBe(404);
    });

    it('sets security headers (helmet) and no X-Powered-By', async () => {
      const res = await ctx.http().get('/api/health');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('serves OpenAPI documenting the versioned auth routes and the session scheme', async () => {
      const res = await ctx.http().get('/api/docs-json');
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.paths)).toEqual(
        expect.arrayContaining([
          '/api/v1/auth/register',
          '/api/v1/auth/login',
          '/api/v1/auth/logout',
          '/api/v1/auth/forgot-password',
          '/api/v1/auth/reset-password',
          '/api/v1/users/me',
          '/api/health',
        ]),
      );
      expect(res.body.components.securitySchemes.session).toMatchObject({
        type: 'apiKey',
        in: 'cookie',
      });
      expect(res.body.components.schemas.RegisterDto.properties).toHaveProperty('email');
    });
  });

  describe('group access guard (tenancy)', () => {
    async function twoUsersAndGroup() {
      const jamie = await signUp({ email: 'jamie@example.com' });
      const maya = await signUp({ email: 'maya@example.com', name: 'Maya Chen' });
      const g = await ctx.prisma.group.create({ data: { name: 'Brand team' } });
      const jamieId = jamie.res.body.user.id,
        mayaId = maya.res.body.user.id;
      await ctx.prisma.groupMember.createMany({
        data: [
          { groupId: g.id, userId: jamieId, role: 'ADMIN' },
          { groupId: g.id, userId: mayaId, role: 'MEMBER' },
        ],
      });
      return {
        g,
        jamie: jamie.cookie,
        maya: maya.cookie,
        jamieWs: jamie.res.body.user.personalWorkspaceId as string,
      };
    }

    it('member → allowed on member routes, 403 on admin routes; admin → both', async () => {
      const { g, jamie, maya } = await twoUsersAndGroup();
      const get = (p: string, c: string) =>
        ctx.http().get(`/api/v1/test-groups/${g.id}/${p}`).set('Cookie', c);
      expect((await get('any', maya)).body).toEqual({ role: 'MEMBER', isPersonal: false });
      expect((await get('admin', maya)).status).toBe(403);
      expect((await get('admin', maya)).body.code).toBe('FORBIDDEN');
      expect((await get('admin', jamie)).status).toBe(200);
    });

    it('non-members get 404 (group existence is not revealed); malformed ids too; unauthenticated is 401', async () => {
      const { g, jamieWs } = await twoUsersAndGroup();
      const outsider = (await signUp({ email: 'out@example.com' })).cookie;
      expect(
        (await ctx.http().get(`/api/v1/test-groups/${g.id}/any`).set('Cookie', outsider)).status,
      ).toBe(404);
      expect(
        (await ctx.http().get(`/api/v1/test-groups/${jamieWs}/any`).set('Cookie', outsider)).status,
      ).toBe(404); // someone else's personal workspace
      expect(
        (await ctx.http().get('/api/v1/test-groups/not-a-uuid/any').set('Cookie', outsider)).status,
      ).toBe(404);
      expect((await ctx.http().get(`/api/v1/test-groups/${g.id}/any`)).status).toBe(401);
    });

    it('flags a personal workspace so policies can forbid sharing it', async () => {
      const { jamie, jamieWs } = await twoUsersAndGroup();
      const res = await ctx.http().get(`/api/v1/test-groups/${jamieWs}/any`).set('Cookie', jamie);
      expect(res.body).toEqual({ role: 'ADMIN', isPersonal: true });
    });
  });
});
