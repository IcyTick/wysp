import type { ProjectDetailDto, ProjectDto, ProjectListItemDto, TaskDto } from '@wysp/shared';
import { cookieOf, cookieValue, createTestApp, truncateAll, type TestContext } from './helpers/app';

interface Actor {
  cookie: string;
  id: string;
  ws: string;
}

describe('projects API', () => {
  let ctx: TestContext;
  let jamie: Actor, maya: Actor, olive: Actor;
  let team: string;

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
  const mkProject = async (a: Actor, body: Record<string, unknown>) => {
    const r = await api(a).post('/projects', body);
    expect(r.status).toBe(201);
    return r.body as ProjectDto;
  };
  const mkTask = async (a: Actor, body: Record<string, unknown>) =>
    (await api(a).post('/tasks', body)).body as TaskDto;

  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    jamie = await signUp('jamie@example.com', 'Jamie Lee');
    maya = await signUp('maya@example.com', 'Maya Chen');
    olive = await signUp('olive@example.com', 'Olive Outsider');
    team = (
      await ctx.prisma.group.create({
        data: {
          name: 'Brand team',
          members: {
            create: [
              { userId: jamie.id, role: 'ADMIN' },
              { userId: maya.id, role: 'MEMBER' },
            ],
          },
        },
      })
    ).id;
  });

  describe('create', () => {
    it('creates a project (defaults) and persists it', async () => {
      const p = await mkProject(jamie, {
        name: '  Brand refresh ',
        description: 'A considered new identity.',
        color: 'CYAN',
      });
      expect(p).toMatchObject({
        name: 'Brand refresh',
        description: 'A considered new identity.',
        color: 'CYAN',
        status: 'ACTIVE',
        groupId: jamie.ws,
        taskCount: 0,
        doneCount: 0,
        openTaskCount: 0,
        createdBy: { name: 'Jamie Lee' },
      });
      const row = await ctx.prisma.project.findUniqueOrThrow({ where: { id: p.id } });
      expect(row).toMatchObject({ name: 'Brand refresh', createdById: jamie.id });
      expect(await mkProject(jamie, { name: 'Defaults' })).toMatchObject({
        color: 'LAVENDER',
        status: 'ACTIVE',
        description: null,
      });
    });

    it('validates name, description, colour and status with field errors', async () => {
      const r = await api(jamie).post('/projects', {
        name: '   ',
        description: 'x'.repeat(501),
        color: 'PINK',
        status: 'DONE',
      });
      expect(r.status).toBe(400);
      expect(r.body.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'color',
        'description',
        'name',
        'status',
      ]);
      expect((await api(jamie).post('/projects', { name: 'x'.repeat(81) })).status).toBe(400);
      expect((await api(jamie).post('/projects', { name: 'ok', owner: 'x' })).status).toBe(400); // unknown property
      expect(await ctx.prisma.project.count()).toBe(0);
    });

    it('rejects a duplicate name (case-insensitive) in the same workspace with a field error; other workspaces are free', async () => {
      await mkProject(jamie, { name: 'Brand refresh' });
      const dup = await api(jamie).post('/projects', { name: 'BRAND REFRESH' });
      expect(dup.status).toBe(409);
      expect(dup.body.details).toEqual([
        { field: 'name', messages: ['This project name is already in use.'] },
      ]);
      expect((await api(maya).post('/projects', { name: 'Brand refresh' })).status).toBe(201); // maya's own workspace
      expect(
        (await api(jamie).post('/projects', { name: 'Brand refresh', groupId: team })).status,
      ).toBe(201); // team workspace
    });
  });

  describe('read', () => {
    it('lists with Active / Archived / All, counts, search and sort', async () => {
      await mkProject(jamie, { name: 'Zeta' });
      await mkProject(jamie, { name: 'Alpha', description: 'launch plans' });
      await mkProject(jamie, { name: 'Old one', status: 'ARCHIVED' });
      const names = async (qs = '') =>
        ((await api(jamie).get(`/projects${qs}`)).body as ProjectListItemDto[]).map((p) => p.name);
      expect(await names('?sort=name')).toEqual(['Alpha', 'Zeta']);
      expect(await names('?status=ARCHIVED')).toEqual(['Old one']);
      expect(await names('?status=ALL&sort=name')).toEqual(['Alpha', 'Old one', 'Zeta']);
      expect(await names('?q=LAUNCH')).toEqual(['Alpha']);
      expect((await api(jamie).get('/projects/counts')).body).toEqual({ active: 2, archived: 1 });
      expect((await api(jamie).get('/projects?sort=nope')).status).toBe(400);
    });

    it('shows progress (done / open) and previews the next open tasks', async () => {
      const p = await mkProject(jamie, { name: 'Brand refresh' });
      const t1 = await mkTask(jamie, { title: 'Later', projectId: p.id, dueDate: '2026-12-01' });
      await mkTask(jamie, { title: 'Soonest', projectId: p.id, dueDate: '2026-11-05' });
      await mkTask(jamie, { title: 'Undated', projectId: p.id });
      const done = await mkTask(jamie, { title: 'Finished', projectId: p.id });
      await api(jamie).post(`/tasks/${done.id}/complete`);
      const gone = await mkTask(jamie, { title: 'Deleted', projectId: p.id });
      await api(jamie).del(`/tasks/${gone.id}`); // soft-deleted tasks don't count
      await mkTask(jamie, { title: 'Elsewhere' }); // Inbox

      const [row] = (await api(jamie).get('/projects?preview=true')).body as ProjectListItemDto[];
      expect(row).toMatchObject({ taskCount: 4, doneCount: 1, openTaskCount: 3 });
      expect(row!.previewTasks.map((t) => t.title)).toEqual(['Soonest', 'Later', 'Undated']);
      expect((await api(jamie).get('/projects')).body[0].previewTasks).toEqual([]); // preview is opt-in

      const detail = (await api(jamie).get(`/projects/${p.id}`)).body as ProjectDetailDto;
      expect(detail).toMatchObject({
        taskCount: 4,
        doneCount: 1,
        stats: { inProgress: 0, nextDueDate: '2026-11-05' },
      });
      await api(jamie).patch(`/tasks/${t1.id}`, { status: 'IN_PROGRESS' });
      expect(
        ((await api(jamie).get(`/projects/${p.id}`)).body as ProjectDetailDto).stats.inProgress,
      ).toBe(1);
    });

    it('is private to workspace members; malformed ids are 404', async () => {
      const mine = await mkProject(jamie, { name: 'Private' });
      expect((await api(olive).get(`/projects/${mine.id}`)).status).toBe(404);
      expect((await api(maya).get(`/projects/${mine.id}`)).status).toBe(404);
      expect((await api(jamie).get('/projects/not-a-uuid')).status).toBe(404);
      expect((await api(olive).get(`/projects?groupId=${team}`)).status).toBe(404);
      expect((await ctx.http().get('/api/v1/projects')).status).toBe(401);
    });
  });

  describe('update, archive, delete', () => {
    it('edits fields; renaming to the same name or only changing case is allowed; clash is not', async () => {
      const a = await mkProject(jamie, { name: 'Alpha' });
      await mkProject(jamie, { name: 'Beta' });
      expect(
        (
          await api(jamie).patch(`/projects/${a.id}`, {
            name: 'ALPHA',
            color: 'AMBER',
            description: 'new',
          })
        ).body,
      ).toMatchObject({ name: 'ALPHA', color: 'AMBER', description: 'new' });
      const clash = await api(jamie).patch(`/projects/${a.id}`, { name: 'beta' });
      expect(clash.status).toBe(409);
      expect(clash.body.details[0].field).toBe('name');
      expect(
        (await api(jamie).patch(`/projects/${a.id}`, { description: null })).body.description,
      ).toBeNull();
      expect((await api(jamie).patch(`/projects/${a.id}`, { color: 'PINK' })).status).toBe(400);
    });

    it('archiving hides it from Active and its tasks from default task lists; unarchiving restores', async () => {
      const p = await mkProject(jamie, { name: 'Spring' });
      await mkTask(jamie, { title: 'Spring task', projectId: p.id });
      expect((await api(jamie).get('/tasks')).body.total).toBe(1);
      await api(jamie).patch(`/projects/${p.id}`, { status: 'ARCHIVED' });
      expect((await api(jamie).get('/projects')).body).toHaveLength(0);
      expect((await api(jamie).get('/tasks')).body.total).toBe(0);
      expect((await api(jamie).get('/tasks?projectStatus=ARCHIVED')).body.total).toBe(1);
      await api(jamie).patch(`/projects/${p.id}`, { status: 'ACTIVE' });
      expect((await api(jamie).get('/tasks')).body.total).toBe(1);
    });

    it('deleting a project moves ALL its tasks (open, done, even deleted) to the Inbox; nothing is lost', async () => {
      const p = await mkProject(jamie, { name: 'Doomed' });
      const open = await mkTask(jamie, { title: 'Open', projectId: p.id });
      const done = await mkTask(jamie, { title: 'Done', projectId: p.id });
      await api(jamie).post(`/tasks/${done.id}/complete`);
      const trashed = await mkTask(jamie, { title: 'Trashed', projectId: p.id });
      await api(jamie).del(`/tasks/${trashed.id}`);

      const res = await api(jamie).del(`/projects/${p.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ movedToInbox: 3 });
      expect(await ctx.prisma.project.count()).toBe(0);
      expect((await api(jamie).get(`/tasks/${open.id}`)).body).toMatchObject({
        projectId: null,
        project: null,
      });
      expect(await ctx.prisma.task.count({ where: { projectId: null } })).toBe(3);
      expect((await api(jamie).get(`/projects/${p.id}`)).status).toBe(404);
    });
  });

  describe('permissions in a shared group', () => {
    it('admins manage projects; members read but cannot create, edit, archive or delete; outsiders see nothing', async () => {
      const p = await mkProject(jamie, { name: 'Team project', groupId: team });
      expect(
        ((await api(maya).get(`/projects?groupId=${team}`)).body as ProjectDto[]).map(
          (x) => x.name,
        ),
      ).toEqual(['Team project']);
      expect((await api(maya).get(`/projects/${p.id}`)).status).toBe(200);

      expect((await api(maya).post('/projects', { name: 'Nope', groupId: team })).status).toBe(403);
      expect((await api(maya).patch(`/projects/${p.id}`, { name: 'Hacked' })).status).toBe(403);
      expect((await api(maya).patch(`/projects/${p.id}`, { status: 'ARCHIVED' })).status).toBe(403);
      expect((await api(maya).del(`/projects/${p.id}`)).status).toBe(403);
      expect((await ctx.prisma.project.findUniqueOrThrow({ where: { id: p.id } })).name).toBe(
        'Team project',
      );

      const attempts = [
        () => api(olive).get(`/projects/${p.id}`),
        () => api(olive).patch(`/projects/${p.id}`, { name: 'x' }),
        () => api(olive).del(`/projects/${p.id}`),
        () => api(olive).post('/projects', { name: 'x', groupId: team }),
      ];
      for (const a of attempts) expect((await a()).status).toBe(404);
    });

    it('group tasks can use group projects only (tenancy), and project progress counts group tasks', async () => {
      const gp = await mkProject(jamie, { name: 'Team project', groupId: team });
      const own = await mkProject(jamie, { name: 'Personal project' });
      expect(
        (await api(jamie).post('/tasks', { title: 'x', groupId: team, projectId: own.id })).status,
      ).toBe(400);
      await mkTask(jamie, { title: 'Group task', groupId: team, projectId: gp.id });
      expect(((await api(maya).get(`/projects/${gp.id}`)).body as ProjectDetailDto).taskCount).toBe(
        1,
      );
    });
  });
});
