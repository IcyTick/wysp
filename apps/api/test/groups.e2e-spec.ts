import type { GroupDetailDto, GroupSummaryDto, InvitationDto, TaskDto } from '@wysp/shared';
import { cookieOf, cookieValue, createTestApp, truncateAll, type TestContext } from './helpers/app';

interface Actor {
  cookie: string;
  id: string;
  ws: string;
  email: string;
}

describe('groups, memberships and invitations API', () => {
  let ctx: TestContext;
  let jamie: Actor, maya: Actor, sam: Actor, olive: Actor;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  async function signUp(email: string, name: string): Promise<Actor> {
    const res = await ctx
      .http()
      .post('/api/v1/auth/register')
      .send({ name, email, password: 'correct-horse-battery' });
    return {
      cookie: cookieValue(cookieOf(res)!),
      id: res.body.user.id,
      ws: res.body.user.personalWorkspaceId,
      email,
    };
  }
  const api = (a: Actor) => ({
    get: (u: string) => ctx.http().get(`/api/v1${u}`).set('Cookie', a.cookie),
    post: (u: string, b?: object) =>
      ctx
        .http()
        .post(`/api/v1${u}`)
        .set('Cookie', a.cookie)
        .send(b ?? {}),
    patch: (u: string, b: object) =>
      ctx.http().patch(`/api/v1${u}`).set('Cookie', a.cookie).send(b),
    del: (u: string) => ctx.http().delete(`/api/v1${u}`).set('Cookie', a.cookie),
  });
  /** Jamie creates "Brand team" and Maya joins as MEMBER through the real invitation flow. */
  async function team(): Promise<string> {
    const g = await api(jamie).post('/groups', { name: 'Brand team', description: 'Shared work' });
    expect(g.status).toBe(201);
    await join(g.body.id, maya, 'MEMBER');
    return g.body.id as string;
  }
  async function join(groupId: string, who: Actor, role: 'MEMBER' | 'ADMIN') {
    ctx.mail.invitations.length = 0;
    expect(
      (await api(jamie).post(`/groups/${groupId}/invitations`, { email: who.email, role })).status,
    ).toBe(201);
    const token = ctx.mail.invitations.at(-1)!.link.split('/').pop()!;
    const res = await api(who).post('/invitations/accept', { token });
    expect(res.status).toBe(200);
  }

  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    ctx.mail.invitations.length = 0;
    jamie = await signUp('jamie@example.com', 'Jamie Lee');
    maya = await signUp('maya@example.com', 'Maya Chen');
    sam = await signUp('sam@example.com', 'Sam Patel');
    olive = await signUp('olive@example.com', 'Olive Outsider');
  });

  describe('create & view', () => {
    it('creates a group (creator = ADMIN) and lists workspaces with the personal one first', async () => {
      const g = await api(jamie).post('/groups', {
        name: '  Brand team ',
        description: 'Shared work.',
      });
      expect(g.body).toMatchObject({
        name: 'Brand team',
        description: 'Shared work.',
        isPersonal: false,
        role: 'ADMIN',
        memberCount: 1,
      });
      expect(await ctx.prisma.groupMember.findMany({ where: { groupId: g.body.id } })).toEqual([
        expect.objectContaining({ userId: jamie.id, role: 'ADMIN' }),
      ]);
      const list = (await api(jamie).get('/groups')).body as GroupSummaryDto[];
      expect(list.map((x) => [x.name, x.isPersonal])).toEqual([
        ['Personal workspace', true],
        ['Brand team', false],
      ]);
      expect((await api(maya).get('/groups')).body).toHaveLength(1); // only her personal workspace
    });

    it('validates name and description', async () => {
      const r = await api(jamie).post('/groups', { name: ' ', description: 'x'.repeat(501) });
      expect(r.status).toBe(400);
      expect(r.body.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'description',
        'name',
      ]);
      expect((await api(jamie).post('/groups', { name: 'x'.repeat(81) })).status).toBe(400);
      expect((await api(jamie).post('/groups', { name: 'ok', admin: true })).status).toBe(400);
    });

    it('details: members for everyone, emails and pending invitations for admins only', async () => {
      const id = await team();
      await api(jamie).post(`/groups/${id}/invitations`, { email: 'alex@example.com' });
      const asAdmin = (await api(jamie).get(`/groups/${id}`)).body as GroupDetailDto;
      expect(asAdmin.members.map((m) => [m.name, m.role, m.email])).toEqual([
        ['Jamie Lee', 'ADMIN', 'jamie@example.com'],
        ['Maya Chen', 'MEMBER', 'maya@example.com'],
      ]);
      expect(asAdmin.invitations.map((i) => i.email)).toEqual(['alex@example.com']);
      const asMember = (await api(maya).get(`/groups/${id}`)).body as GroupDetailDto;
      expect(asMember).toMatchObject({ role: 'MEMBER', memberCount: 2, invitations: [] });
      expect(asMember.members.find((m) => m.name === 'Jamie Lee')!.email).toBeNull(); // others' emails hidden
      expect(asMember.members.find((m) => m.name === 'Maya Chen')!.email).toBe('maya@example.com'); // her own is fine
      expect(JSON.stringify(asMember)).not.toContain('jamie@example.com');
    });

    it('non-members get 404 for the group and every sub-resource', async () => {
      const id = await team();
      const attempts = [
        () => api(olive).get(`/groups/${id}`),
        () => api(olive).patch(`/groups/${id}`, { name: 'x' }),
        () => api(olive).del(`/groups/${id}`),
        () => api(olive).post(`/groups/${id}/invitations`, { email: 'x@example.com' }),
        () => api(olive).patch(`/groups/${id}/members/${maya.id}`, { role: 'ADMIN' }),
        () => api(olive).del(`/groups/${id}/members/${maya.id}`),
        () => api(olive).get('/groups/not-a-uuid'),
      ];
      for (const a of attempts) expect((await a()).status).toBe(404);
    });

    it('edit/delete group: admins only, never a personal workspace', async () => {
      const id = await team();
      expect((await api(maya).patch(`/groups/${id}`, { name: 'Hacked' })).status).toBe(403);
      expect((await api(maya).del(`/groups/${id}`)).status).toBe(403);
      expect(
        (await api(jamie).patch(`/groups/${id}`, { name: 'Renamed', description: null })).status,
      ).toBe(204);
      expect(await ctx.prisma.group.findUniqueOrThrow({ where: { id } })).toMatchObject({
        name: 'Renamed',
        description: null,
      });
      expect((await api(jamie).patch(`/groups/${jamie.ws}`, { name: 'x' })).status).toBe(403);
      expect((await api(jamie).del(`/groups/${jamie.ws}`)).status).toBe(403);

      const p = await ctx.prisma.project.create({ data: { groupId: id, name: 'P' } });
      await api(jamie).post('/tasks', { title: 'T', groupId: id, projectId: p.id });
      expect((await api(jamie).del(`/groups/${id}`)).status).toBe(204);
      expect(await ctx.prisma.group.count({ where: { id } })).toBe(0);
      expect(await ctx.prisma.task.count({ where: { groupId: id } })).toBe(0); // everything inside goes too
      expect((await api(maya).get(`/groups/${id}`)).status).toBe(404);
    });
  });

  describe('invitations', () => {
    it('admin invites by email → pending, mail sent, token stored only as a hash', async () => {
      const g = (await api(jamie).post('/groups', { name: 'Brand team' })).body.id;
      const r = await api(jamie).post(`/groups/${g}/invitations`, {
        email: '  Alex.Rivera@Example.com ',
        role: 'ADMIN',
      });
      expect(r.status).toBe(201);
      expect(r.body).toMatchObject({
        email: 'alex.rivera@example.com',
        role: 'ADMIN',
        status: 'PENDING',
        groupName: 'Brand team',
        invitedBy: { name: 'Jamie Lee' },
      });
      const token = ctx.mail.invitations[0]!.link.split('/').pop()!;
      expect(ctx.mail.invitations[0]!.link).toContain('/invitations/');
      const row = await ctx.prisma.groupInvitation.findFirstOrThrow();
      expect(row.tokenHash).not.toContain(token);
      expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('validates the email; members cannot invite; personal workspaces cannot be shared; existing members → ALREADY_MEMBER', async () => {
      const g = await team();
      const bad = await api(jamie).post(`/groups/${g}/invitations`, { email: 'alex@' });
      expect(bad.status).toBe(400);
      expect(bad.body.details[0]).toMatchObject({ field: 'email' });
      expect(
        (
          await api(jamie).post(`/groups/${g}/invitations`, {
            email: 'a@example.com',
            role: 'OWNER',
          })
        ).status,
      ).toBe(400);
      expect(
        (await api(maya).post(`/groups/${g}/invitations`, { email: 'a@example.com' })).status,
      ).toBe(403);
      expect(
        (await api(jamie).post(`/groups/${jamie.ws}/invitations`, { email: 'a@example.com' }))
          .status,
      ).toBe(403);
      const dup = await api(jamie).post(`/groups/${g}/invitations`, { email: 'maya@example.com' });
      expect(dup.status).toBe(409);
      expect(dup.body.code).toBe('ALREADY_MEMBER');
    });

    it('re-inviting reuses the row with a fresh token; the old link stops working', async () => {
      const g = (await api(jamie).post('/groups', { name: 'T' })).body.id;
      await api(jamie).post(`/groups/${g}/invitations`, { email: sam.email });
      const first = ctx.mail.invitations[0]!.link.split('/').pop()!;
      await api(jamie).post(`/groups/${g}/invitations`, { email: sam.email, role: 'ADMIN' });
      expect(await ctx.prisma.groupInvitation.count()).toBe(1);
      expect((await api(sam).post('/invitations/accept', { token: first })).body.code).toBe(
        'INVALID_TOKEN',
      );
      const second = ctx.mail.invitations[1]!.link.split('/').pop()!;
      expect((await api(sam).post('/invitations/accept', { token: second })).status).toBe(200);
      expect(
        (await ctx.prisma.groupMember.findFirstOrThrow({ where: { userId: sam.id, groupId: g } }))
          .role,
      ).toBe('ADMIN');
    });

    it('invitee sees it in “mine”, and accepts it by id → becomes a member with the invited role', async () => {
      const g = (await api(jamie).post('/groups', { name: 'Brand team' })).body.id;
      await api(jamie).post(`/groups/${g}/invitations`, { email: sam.email });
      const mine = (await api(sam).get('/invitations/mine')).body as InvitationDto[];
      expect(mine).toHaveLength(1);
      expect((await api(olive).get('/invitations/mine')).body).toEqual([]);
      expect((await api(sam).get(`/groups/${g}`)).status).toBe(404); // access begins only after acceptance
      expect((await api(sam).post(`/invitations/${mine[0]!.id}/accept`)).body).toEqual({
        groupId: g,
      });
      expect(((await api(sam).get(`/groups/${g}`)).body as GroupDetailDto).role).toBe('MEMBER');
      expect(await ctx.prisma.groupInvitation.findFirstOrThrow()).toMatchObject({
        status: 'ACCEPTED',
        respondedAt: expect.any(Date),
      });
      expect((await api(sam).post(`/invitations/${mine[0]!.id}/accept`)).status).toBe(400); // single use
    });

    it('only the invited email can accept or decline; others get 403 (token) / 404 (id)', async () => {
      const g = (await api(jamie).post('/groups', { name: 'T' })).body.id;
      await api(jamie).post(`/groups/${g}/invitations`, { email: sam.email });
      const token = ctx.mail.invitations[0]!.link.split('/').pop()!;
      const id = (await ctx.prisma.groupInvitation.findFirstOrThrow()).id;
      expect((await api(olive).post('/invitations/accept', { token })).status).toBe(403);
      expect((await api(olive).post('/invitations/preview', { token })).status).toBe(403);
      expect((await api(olive).post(`/invitations/${id}/accept`)).status).toBe(404);
      expect((await api(olive).post(`/invitations/${id}/decline`)).status).toBe(404);
      expect(
        (await api(sam).post('/invitations/accept', { token: 'x'.repeat(30) })).body.code,
      ).toBe('INVALID_TOKEN');
      expect(await ctx.prisma.groupMember.count({ where: { groupId: g } })).toBe(1);
      expect((await api(sam).post('/invitations/preview', { token })).body).toMatchObject({
        groupName: 'T',
        email: sam.email,
      });
    });

    it('decline, revoke and expiry all end the invitation', async () => {
      const g = (await api(jamie).post('/groups', { name: 'T' })).body.id;
      await api(jamie).post(`/groups/${g}/invitations`, { email: sam.email });
      const id = (await ctx.prisma.groupInvitation.findFirstOrThrow()).id;
      expect((await api(sam).post(`/invitations/${id}/decline`)).status).toBe(204);
      expect((await api(sam).get('/invitations/mine')).body).toEqual([]);
      expect((await api(sam).post(`/invitations/${id}/accept`)).status).toBe(400);

      await api(jamie).post(`/groups/${g}/invitations`, { email: maya.email });
      const mid = (
        await ctx.prisma.groupInvitation.findFirstOrThrow({ where: { email: maya.email } })
      ).id;
      expect((await api(jamie).del(`/groups/${g}/invitations/${mid}`)).status).toBe(204);
      expect((await api(maya).post(`/invitations/${mid}/accept`)).status).toBe(400);
      expect((await api(jamie).del(`/groups/${g}/invitations/${mid}`)).status).toBe(404);

      await api(jamie).post(`/groups/${g}/invitations`, { email: olive.email });
      await ctx.prisma.groupInvitation.updateMany({
        where: { email: olive.email },
        data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 5000) },
      });
      const oid = (
        await ctx.prisma.groupInvitation.findFirstOrThrow({ where: { email: olive.email } })
      ).id;
      expect((await api(olive).get('/invitations/mine')).body).toEqual([]);
      expect((await api(olive).post(`/invitations/${oid}/accept`)).body.code).toBe(
        'INVITATION_EXPIRED',
      );
    });
  });

  describe('memberships and roles', () => {
    it('admins promote and demote; members cannot change roles', async () => {
      const g = await team();
      expect(
        (await api(maya).patch(`/groups/${g}/members/${maya.id}`, { role: 'ADMIN' })).status,
      ).toBe(403); // no self-promotion
      expect(
        (await api(jamie).patch(`/groups/${g}/members/${maya.id}`, { role: 'ADMIN' })).status,
      ).toBe(204);
      expect(
        (await ctx.prisma.groupMember.findFirstOrThrow({ where: { userId: maya.id, groupId: g } }))
          .role,
      ).toBe('ADMIN');
      expect(
        (await api(maya).patch(`/groups/${g}/members/${jamie.id}`, { role: 'MEMBER' })).status,
      ).toBe(204); // two admins: one may step down
      expect(
        (await api(jamie).patch(`/groups/${g}/members/${maya.id}`, { role: 'MEMBER' })).status,
      ).toBe(403); // Jamie is a member now
      expect(
        (await api(maya).patch(`/groups/${g}/members/${jamie.id}`, { role: 'GOD' })).status,
      ).toBe(400);
      expect(
        (await api(maya).patch(`/groups/${g}/members/${olive.id}`, { role: 'MEMBER' })).status,
      ).toBe(404);
    });

    it('the last admin cannot be demoted, removed or leave while others remain (friendly 409 LAST_ADMIN)', async () => {
      const g = await team();
      for (const attempt of [
        () => api(jamie).patch(`/groups/${g}/members/${jamie.id}`, { role: 'MEMBER' }),
        () => api(jamie).del(`/groups/${g}/members/${jamie.id}`),
      ]) {
        const res = await attempt();
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('LAST_ADMIN');
      }
      expect(await ctx.prisma.groupMember.count({ where: { groupId: g } })).toBe(2);
      await api(jamie).patch(`/groups/${g}/members/${maya.id}`, { role: 'ADMIN' });
      expect((await api(jamie).del(`/groups/${g}/members/${jamie.id}`)).status).toBe(200); // now allowed
    });

    it('admins remove members; their assigned tasks become unassigned; members cannot remove others', async () => {
      const g = await team();
      const t = (
        await api(jamie).post('/tasks', { title: 'Assigned', groupId: g, assigneeId: maya.id })
      ).body as TaskDto;
      expect((await api(maya).del(`/groups/${g}/members/${jamie.id}`)).status).toBe(403);
      expect((await api(jamie).del(`/groups/${g}/members/${maya.id}`)).body).toEqual({
        groupDeleted: false,
      });
      expect((await api(jamie).get(`/tasks/${t.id}`)).body).toMatchObject({
        assigneeId: null,
        assignee: null,
      });
      expect((await api(maya).get(`/groups/${g}`)).status).toBe(404); // access gone immediately
      expect((await api(maya).get(`/tasks/${t.id}`)).status).toBe(404);
    });

    it('members can leave; a personal workspace cannot be left; the last member leaving deletes the group', async () => {
      const g = await team();
      await api(jamie).post('/tasks', { title: 'Mine', groupId: g, assigneeId: maya.id });
      expect((await api(maya).del(`/groups/${g}/members/${maya.id}`)).status).toBe(200);
      expect(await ctx.prisma.task.count({ where: { groupId: g, assigneeId: maya.id } })).toBe(0);
      expect((await api(jamie).del(`/groups/${jamie.ws}/members/${jamie.id}`)).status).toBe(403);
      const left = await api(jamie).del(`/groups/${g}/members/${jamie.id}`);
      expect(left.body).toEqual({ groupDeleted: true });
      expect(await ctx.prisma.group.count({ where: { id: g } })).toBe(0);
    });

    it('group counts: members, open tasks and tasks assigned to me', async () => {
      const g = await team();
      await api(jamie).post('/tasks', { title: 'A', groupId: g, assigneeId: maya.id });
      const b = (await api(jamie).post('/tasks', { title: 'B', groupId: g, assigneeId: maya.id }))
        .body as TaskDto;
      await api(jamie).post('/tasks', { title: 'C', groupId: g });
      await api(maya).post(`/tasks/${b.id}/complete`);
      const mayaView = ((await api(maya).get('/groups')).body as GroupSummaryDto[]).find(
        (x) => x.id === g,
      )!;
      expect(mayaView).toMatchObject({
        memberCount: 2,
        openTaskCount: 2,
        assignedToMeCount: 1,
        role: 'MEMBER',
      });
      const detail = (await api(jamie).get(`/groups/${g}`)).body as GroupDetailDto;
      expect(detail.members.find((m) => m.userId === maya.id)!.openAssignedCount).toBe(1);
    });
  });

  it('documents the group endpoints in OpenAPI', async () => {
    const res = await ctx.http().get('/api/docs-json');
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/groups',
        '/api/v1/groups/{groupId}',
        '/api/v1/groups/{groupId}/members/{userId}',
        '/api/v1/groups/{groupId}/invitations',
        '/api/v1/invitations/mine',
        '/api/v1/invitations/accept',
        '/api/v1/projects/counts',
      ]),
    );
  });
});
