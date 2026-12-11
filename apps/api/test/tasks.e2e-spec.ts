import { cookieOf, cookieValue, createTestApp, truncateAll, type TestContext } from './helpers/app';

interface Actor {
  cookie: string;
  id: string;
  ws: string;
}

describe('tasks API', () => {
  let ctx: TestContext;
  let jamie: Actor, maya: Actor, olive: Actor;
  let team: string; // shared group: jamie ADMIN, maya MEMBER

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
  const mk = async (a: Actor, body: Record<string, unknown>) => {
    const res = await api(a).post('/tasks', body);
    expect(res.status).toBe(201);
    return res.body as import('@wysp/shared').TaskDto;
  };

  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    jamie = await signUp('jamie@example.com', 'Jamie Lee');
    maya = await signUp('maya@example.com', 'Maya Chen');
    olive = await signUp('olive@example.com', 'Olive Outsider');
    const g = await ctx.prisma.group.create({
      data: {
        name: 'Brand team',
        members: {
          create: [
            { userId: jamie.id, role: 'ADMIN' },
            { userId: maya.id, role: 'MEMBER' },
          ],
        },
      },
    });
    team = g.id;
  });

  describe('create & read', () => {
    it('creates a task with every field and persists it in PostgreSQL', async () => {
      const project = await ctx.prisma.project.create({
        data: { groupId: jamie.ws, name: 'Brand refresh' },
      });
      const t = await mk(jamie, {
        title: '  Review homepage concepts ',
        description: 'Compare the three directions.',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: '2026-10-23',
        dueTime: '10:00',
        category: 'Design exploration',
        projectId: project.id,
        tags: ['#Design', 'design', ' Website '],
        subtasks: ['Review the brief', 'Gather inspiration'],
      });
      expect(t).toMatchObject({
        title: 'Review homepage concepts',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: '2026-10-23',
        dueTime: '10:00',
        category: 'Design exploration',
        groupId: jamie.ws,
        creatorId: jamie.id,
        completedAt: null,
        projectId: project.id,
        project: { id: project.id, name: 'Brand refresh', color: 'LAVENDER', status: 'ACTIVE' },
      });
      expect(t.tags.map((x) => x.name)).toEqual(['Design', 'Website']); // normalised + de-duplicated (case-insensitive)
      expect(t.subtasks.map((s) => [s.title, s.position, s.done])).toEqual([
        ['Review the brief', 0, false],
        ['Gather inspiration', 1, false],
      ]);

      const row = await ctx.prisma.task.findUniqueOrThrow({
        where: { id: t.id },
        include: { subtasks: true, tags: true },
      });
      expect(row.dueDate?.toISOString().slice(0, 10)).toBe('2026-10-23');
      expect(row.dueTime?.toISOString().slice(11, 16)).toBe('10:00');
      expect(row.subtasks).toHaveLength(2);
      expect(row.tags).toHaveLength(2);
    });

    it('applies defaults (TODO, MEDIUM, Inbox, no date)', async () => {
      const t = await mk(jamie, { title: 'Look into a standing desk' });
      expect(t).toMatchObject({
        status: 'TODO',
        priority: 'MEDIUM',
        projectId: null,
        project: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        tags: [],
        subtasks: [],
      });
    });

    it('validates input with field-level errors', async () => {
      const bad = await api(jamie).post('/tasks', {
        title: '   ',
        dueDate: '2026-02-31',
        status: 'NOPE',
        priority: 'URGENT',
        tags: ['x'.repeat(41)],
      });
      expect(bad.status).toBe(400);
      expect(bad.body.code).toBe('VALIDATION_FAILED');
      expect(bad.body.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'dueDate',
        'priority',
        'status',
        'tags',
        'title',
      ]);
      const noDate = await api(jamie).post('/tasks', { title: 'x', dueTime: '10:00' });
      expect(noDate.body.details).toEqual([
        { field: 'dueTime', messages: ['Add a due date to set a time.'] },
      ]);
      const noStartDate = await api(jamie).post('/tasks', { title: 'x', startTime: '09:00' });
      expect(noStartDate.body.details).toEqual([
        { field: 'startTime', messages: ['Add a start date to set a time.'] },
      ]);
      const startDateNoDueDate = await api(jamie).post('/tasks', {
        title: 'x',
        startDate: '2026-10-25',
      });
      expect(startDateNoDueDate.body.details).toEqual([
        { field: 'dueDate', messages: ['Add a due date when a start date is set.'] },
      ]);
      const invertedDates = await api(jamie).post('/tasks', {
        title: 'x',
        startDate: '2026-10-25',
        dueDate: '2026-10-20',
      });
      expect(invertedDates.body.details).toEqual([
        { field: 'dueDate', messages: ['Due date cannot be earlier than start date.'] },
      ]);
      const invertedTimes = await api(jamie).post('/tasks', {
        title: 'x',
        startDate: '2026-10-23',
        dueDate: '2026-10-23',
        startTime: '14:00',
        dueTime: '10:00',
      });
      expect(invertedTimes.body.details).toEqual([
        { field: 'dueTime', messages: ['Due time cannot be earlier than start time.'] },
      ]);
      expect(
        (await api(jamie).post('/tasks', { title: 'x', dueTime: '25:99', dueDate: '2026-10-23' }))
          .status,
      ).toBe(400);
      expect((await api(jamie).post('/tasks', { title: 'x', isAdmin: true })).status).toBe(400); // unknown property
      expect(await ctx.prisma.task.count()).toBe(0);
    });

    it('rejects a project from another workspace (friendly 400; the composite FK is the safety net)', async () => {
      const foreign = await ctx.prisma.project.create({ data: { groupId: maya.ws, name: 'Mine' } });
      const res = await api(jamie).post('/tasks', { title: 'x', projectId: foreign.id });
      expect(res.status).toBe(400);
      expect(res.body.details[0]).toMatchObject({ field: 'projectId' });
    });

    it('returns details, and hides tasks from other users, malformed ids and deleted tasks as 404', async () => {
      const t = await mk(jamie, { title: 'Private' });
      expect((await api(jamie).get(`/tasks/${t.id}`)).body.title).toBe('Private');
      expect((await api(olive).get(`/tasks/${t.id}`)).status).toBe(404);
      expect((await api(maya).get(`/tasks/${t.id}`)).status).toBe(404); // personal tasks are private
      expect((await api(jamie).get('/tasks/not-a-uuid')).status).toBe(404);
      expect(
        (
          await api(jamie).patch('/tasks/00000000-0000-4000-8000-000000000000', {
            title: 'Missing task',
          })
        ).status,
      ).toBe(404);
      expect((await ctx.http().get(`/api/v1/tasks/${t.id}`)).status).toBe(401);
    });
  });

  describe('edit & completion', () => {
    it('applies partial updates, clears fields with null, replaces tags', async () => {
      const t = await mk(jamie, {
        title: 'Draft',
        priority: 'LOW',
        dueDate: '2026-10-23',
        dueTime: '09:00',
        category: 'X',
        tags: ['a', 'b'],
      });
      const r = await api(jamie).patch(`/tasks/${t.id}`, {
        title: 'Final',
        priority: 'HIGH',
        tags: ['b', 'c'],
      });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({
        title: 'Final',
        priority: 'HIGH',
        dueDate: '2026-10-23',
        dueTime: '09:00',
        category: 'X',
      });
      expect(r.body.tags.map((x: { name: string }) => x.name)).toEqual(['b', 'c']);

      const cleared = await api(jamie).patch(`/tasks/${t.id}`, {
        dueDate: null,
        category: null,
        description: null,
      });
      expect(cleared.body).toMatchObject({
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        category: null,
        description: null,
      }); // time goes with the date
      expect((await api(jamie).patch(`/tasks/${t.id}`, { dueTime: '10:00' })).status).toBe(400); // no date → can't set a time
      expect((await api(jamie).patch(`/tasks/${t.id}`, { startTime: '10:00' })).status).toBe(400); // no start date → can't set a time
      expect((await api(jamie).patch(`/tasks/${t.id}`, {})).status).toBe(200); // empty patch is a no-op
    });

    it('moves a task between a project and the Inbox', async () => {
      const p = await ctx.prisma.project.create({ data: { groupId: jamie.ws, name: 'P' } });
      const t = await mk(jamie, { title: 'x' });
      expect(
        (await api(jamie).patch(`/tasks/${t.id}`, { projectId: p.id })).body.project.name,
      ).toBe('P');
      expect(
        (await api(jamie).patch(`/tasks/${t.id}`, { projectId: null })).body.project,
      ).toBeNull();
    });

    it('completion sets completedAt; restore clears it; status and timestamp stay consistent', async () => {
      const t = await mk(jamie, { title: 'Morning stretch' });
      const done = await api(jamie).post(`/tasks/${t.id}/complete`);
      expect(done.body).toMatchObject({ status: 'DONE' });
      expect(done.body.completedAt).toEqual(expect.any(String));
      const again = await api(jamie).post(`/tasks/${t.id}/complete`);
      expect(again.body.completedAt).toBe(done.body.completedAt); // idempotent: timestamp not reset
      const back = await api(jamie).post(`/tasks/${t.id}/restore`);
      expect(back.body).toMatchObject({ status: 'TODO', completedAt: null });
      const viaPatch = await api(jamie).patch(`/tasks/${t.id}`, { status: 'IN_PROGRESS' });
      expect(viaPatch.body).toMatchObject({ status: 'IN_PROGRESS', completedAt: null });
    });

    it('cannot edit someone else’s task', async () => {
      const t = await mk(jamie, { title: 'x' });
      expect((await api(olive).patch(`/tasks/${t.id}`, { title: 'hacked' })).status).toBe(404);
      expect((await ctx.prisma.task.findUniqueOrThrow({ where: { id: t.id } })).title).toBe('x');
    });
  });

  describe('delete & undo', () => {
    it('soft-deletes, hides everywhere, and can be undone (subtasks and tags intact)', async () => {
      const t = await mk(jamie, { title: 'Delete me', tags: ['x'], subtasks: ['s1', 's2'] });
      expect((await api(jamie).del(`/tasks/${t.id}`)).status).toBe(204);
      expect((await api(jamie).get(`/tasks/${t.id}`)).status).toBe(404);
      expect((await api(jamie).get('/tasks')).body.total).toBe(0);
      expect((await api(jamie).patch(`/tasks/${t.id}`, { title: 'zombie' })).status).toBe(404);
      expect(await ctx.prisma.task.count({ where: { id: t.id } })).toBe(1); // still in the database

      const back = await api(jamie).post(`/tasks/${t.id}/undelete`);
      expect(back.status).toBe(200);
      expect(back.body.subtasks).toHaveLength(2);
      expect(back.body.tags).toHaveLength(1);
      expect((await api(jamie).get('/tasks')).body.total).toBe(1);
    });

    it('undo expires after 7 days; strangers cannot undo', async () => {
      const t = await mk(jamie, { title: 'Old' });
      await api(jamie).del(`/tasks/${t.id}`);
      expect((await api(olive).post(`/tasks/${t.id}/undelete`)).status).toBe(404);
      await ctx.prisma.task.update({
        where: { id: t.id },
        data: { deletedAt: new Date(Date.now() - 8 * 86_400_000) },
      });
      expect((await api(jamie).post(`/tasks/${t.id}/undelete`)).status).toBe(404);
    });
  });

  describe('subtasks', () => {
    it('adds, ticks, renames, reorders and deletes; progress is derivable', async () => {
      const t = await mk(jamie, { title: 'Parent' });
      let r = await api(jamie).post(`/tasks/${t.id}/subtasks`, { title: ' First ' });
      r = await api(jamie).post(`/tasks/${t.id}/subtasks`, { title: 'Second' });
      expect(
        r.body.subtasks.map((s: { title: string; position: number }) => [s.title, s.position]),
      ).toEqual([
        ['First', 0],
        ['Second', 1],
      ]);
      const [a, b] = r.body.subtasks;

      r = await api(jamie).patch(`/tasks/${t.id}/subtasks/${a.id}`, { done: true });
      expect(r.body.subtasks[0].done).toBe(true);
      expect(
        (await ctx.prisma.subtask.findUniqueOrThrow({ where: { id: a.id } })).completedAt,
      ).not.toBeNull();
      r = await api(jamie).patch(`/tasks/${t.id}/subtasks/${a.id}`, { done: false });
      expect(
        (await ctx.prisma.subtask.findUniqueOrThrow({ where: { id: a.id } })).completedAt,
      ).toBeNull();

      r = await api(jamie).patch(`/tasks/${t.id}/subtasks/${b.id}`, {
        title: 'Second!',
        position: 0,
      });
      expect(
        r.body.subtasks.map((x: { id: string; position: number }) => [x.id, x.position]),
      ).toEqual([
        [b.id, 0],
        [a.id, 1],
      ]); // renumbered, no ties
      expect(r.body.subtasks[0].title).toBe('Second!');
      r = await api(jamie).del(`/tasks/${t.id}/subtasks/${a.id}`);
      expect(r.body.subtasks).toHaveLength(1);
      expect((await api(jamie).post(`/tasks/${t.id}/subtasks`, { title: '' })).status).toBe(400);
      expect(
        (await api(jamie).patch(`/tasks/${t.id}/subtasks/${a.id}`, { done: true })).status,
      ).toBe(404); // already deleted
    });

    it('subtasks of someone else’s task are unreachable', async () => {
      const t = await mk(jamie, { title: 'P', subtasks: ['s'] });
      expect((await api(olive).post(`/tasks/${t.id}/subtasks`, { title: 'x' })).status).toBe(404);
      expect(
        (await api(olive).patch(`/tasks/${t.id}/subtasks/${t.subtasks[0]!.id}`, { done: true }))
          .status,
      ).toBe(404);
    });
  });

  describe('listing: filters, search, sorting, pagination', () => {
    const TODAY = '2026-10-23';
    beforeEach(async () => {
      const brand = await ctx.prisma.project.create({
        data: { groupId: jamie.ws, name: 'Brand refresh' },
      });
      const old = await ctx.prisma.project.create({
        data: { groupId: jamie.ws, name: 'Spring campaign', status: 'ARCHIVED' },
      });
      const specs: Record<string, unknown>[] = [
        {
          title: 'Follow up on the brief',
          dueDate: '2026-10-22',
          dueTime: '17:00',
          priority: 'HIGH',
          projectId: brand.id,
        },
        {
          title: 'Review homepage concepts',
          dueDate: TODAY,
          dueTime: '10:00',
          priority: 'HIGH',
          projectId: brand.id,
          tags: ['Design'],
          category: 'Concepts',
        },
        {
          title: 'Send feedback to Maya',
          dueDate: TODAY,
          dueTime: '11:30',
          priority: 'MEDIUM',
          projectId: brand.id,
          tags: ['Review'],
        },
        {
          title: 'Read 20 pages',
          dueDate: TODAY,
          dueTime: '20:30',
          priority: 'LOW',
          description: 'Homepage of the book club',
        },
        {
          title: 'Morning stretch',
          dueDate: TODAY,
          dueTime: '07:30',
          priority: 'LOW',
          status: 'DONE',
        },
        {
          title: 'Send the launch checklist',
          dueDate: '2026-10-24',
          dueTime: '09:00',
          priority: 'HIGH',
          projectId: brand.id,
        },
        { title: 'Draft November newsletter', dueDate: '2026-10-26', priority: 'MEDIUM' },
        { title: 'Explore a quieter palette' }, // inbox, undated
        { title: 'Wrap up spring campaign', dueDate: '2026-10-25', projectId: old.id },
      ];
      for (const s of specs) await mk(jamie, s);
    });

    const titles = async (qs: string) =>
      ((await api(jamie).get(`/tasks?${qs}`)).body.items as { title: string }[]).map(
        (t) => t.title,
      );

    it('relative due buckets use the caller’s `today`', async () => {
      expect(await titles(`due=overdue&today=${TODAY}&projectStatus=ALL`)).toEqual([
        'Follow up on the brief',
      ]);
      expect(await titles(`due=today&today=${TODAY}`)).toEqual([
        'Morning stretch',
        'Review homepage concepts',
        'Send feedback to Maya',
        'Read 20 pages',
      ]);
      expect(await titles(`due=upcoming&today=${TODAY}`)).toEqual([
        'Send the launch checklist',
        'Draft November newsletter',
      ]);
      expect(await titles('due=none')).toEqual(['Explore a quieter palette']);
      // time zones: the same instant is a different "today" elsewhere
      expect(await titles('due=today&today=2026-10-24')).toEqual(['Send the launch checklist']);
    });

    it('date ranges (calendar month queries)', async () => {
      expect(await titles('dueFrom=2026-10-24&dueTo=2026-10-26&projectStatus=ALL')).toEqual([
        'Send the launch checklist',
        'Wrap up spring campaign',
        'Draft November newsletter',
      ]);
    });

    it('filters by status, priority, tag, project, hideCompleted and combinations', async () => {
      expect(await titles('status=DONE')).toEqual(['Morning stretch']);
      expect((await titles('hideCompleted=true')).includes('Morning stretch')).toBe(false);
      expect(await titles('priority=LOW&sort=title')).toEqual(['Morning stretch', 'Read 20 pages']);
      expect(await titles('priority=HIGH,MEDIUM&due=today&today=2026-10-23')).toEqual([
        'Review homepage concepts',
        'Send feedback to Maya',
      ]);
      expect(await titles('tag=design')).toEqual(['Review homepage concepts']);
      expect(await titles('tag=%23Review')).toEqual(['Send feedback to Maya']);
      expect(await titles('projectId=inbox&sort=title')).toEqual([
        'Draft November newsletter',
        'Explore a quieter palette',
        'Morning stretch',
        'Read 20 pages',
      ]);
      expect((await titles('status=TODO&status=IN_PROGRESS&priority=HIGH')).length).toBe(3);
    });

    it('Active / Archived / All project filter (default Active; Inbox tasks always match Active/All)', async () => {
      const active = await titles('sort=title');
      expect(active).not.toContain('Wrap up spring campaign');
      expect(active).toContain('Explore a quieter palette');
      expect(await titles('projectStatus=ARCHIVED')).toEqual(['Wrap up spring campaign']);
      const all = await titles('projectStatus=ALL');
      expect(all).toHaveLength(9);
      expect(all).toContain('Wrap up spring campaign');
      const archivedId = (
        await ctx.prisma.project.findFirstOrThrow({ where: { status: 'ARCHIVED' } })
      ).id;
      expect(await titles(`projectId=${archivedId}`)).toEqual(['Wrap up spring campaign']); // explicit project wins over the status filter
      expect((await api(jamie).get('/tasks?projectStatus=NOPE')).status).toBe(400);
    });

    it('searches title, description, category and tags case-insensitively', async () => {
      expect(await titles('q=HOMEPAGE&sort=title')).toEqual([
        'Read 20 pages',
        'Review homepage concepts',
      ]); // title + description
      expect(await titles('q=concepts')).toContain('Review homepage concepts'); // category / title
      expect(await titles('q=design')).toEqual(['Review homepage concepts']); // tag name
      expect(await titles('q=zzzz')).toEqual([]);
    });

    it('sorts by due (undated last), priority, title, created; asc/desc', async () => {
      const due = await titles(`sort=due&projectStatus=ALL`);
      expect(due.slice(0, 3)).toEqual([
        'Follow up on the brief',
        'Morning stretch',
        'Review homepage concepts',
      ]);
      expect(due.at(-1)).toBe('Explore a quieter palette'); // nulls last
      expect((await titles('sort=due&order=desc&projectStatus=ALL')).at(-1)).toBe(
        'Explore a quieter palette',
      ); // …in both directions
      expect((await titles('sort=priority')).slice(0, 3).sort()).toEqual([
        'Follow up on the brief',
        'Review homepage concepts',
        'Send the launch checklist',
      ]);
      expect(await titles('sort=title&order=desc&due=today&today=2026-10-23')).toEqual([
        'Send feedback to Maya',
        'Review homepage concepts',
        'Read 20 pages',
        'Morning stretch',
      ]);
      expect((await titles('sort=created&order=desc'))[0]).toBe('Explore a quieter palette'); // newest active task
      expect((await titles('sort=created&order=asc'))[0]).toBe('Follow up on the brief'); // oldest
    });

    it('paginates with stable ordering and totals', async () => {
      const p1 = (await api(jamie).get('/tasks?sort=title&pageSize=3&page=1&projectStatus=ALL'))
        .body;
      const p2 = (await api(jamie).get('/tasks?sort=title&pageSize=3&page=2&projectStatus=ALL'))
        .body;
      const p4 = (await api(jamie).get('/tasks?sort=title&pageSize=3&page=4&projectStatus=ALL'))
        .body;
      expect(p1).toMatchObject({ total: 9, page: 1, pageSize: 3, hasMore: true });
      expect(p2.hasMore).toBe(true);
      expect(p4).toMatchObject({ items: [], hasMore: false });
      const seen = [
        ...p1.items,
        ...p2.items,
        ...(await api(jamie).get('/tasks?sort=title&pageSize=3&page=3&projectStatus=ALL')).body
          .items,
      ].map((t: { id: string }) => t.id);
      expect(new Set(seen).size).toBe(9); // no overlaps, no gaps
      expect((await api(jamie).get('/tasks?pageSize=500')).status).toBe(400);
      expect((await api(jamie).get('/tasks?page=0')).status).toBe(400);
    });

    it('is isolated per user and per workspace', async () => {
      expect((await api(maya).get('/tasks')).body.total).toBe(0);
      expect((await api(maya).get(`/tasks?groupId=${jamie.ws}`)).status).toBe(404); // someone else's personal workspace
      expect((await api(olive).get(`/tasks?groupId=${team}`)).status).toBe(404);
      expect((await api(jamie).get(`/tasks?groupId=${team}`)).body.total).toBe(0);
    });
  });

  describe('groups: roles and assignment', () => {
    let assigned: import('@wysp/shared').TaskDto, unassigned: import('@wysp/shared').TaskDto;
    beforeEach(async () => {
      assigned = await mk(jamie, {
        groupId: team,
        title: 'Send feedback',
        assigneeId: maya.id,
        subtasks: ['Write it'],
      });
      unassigned = await mk(jamie, { groupId: team, title: 'Admin only' });
    });

    it('admins create and assign; assignee shows with name; the assignee must be a member', async () => {
      expect(assigned.assignee).toEqual({ id: maya.id, name: 'Maya Chen' });
      const res = await api(jamie).post('/tasks', {
        groupId: team,
        title: 'x',
        assigneeId: olive.id,
      });
      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('assigneeId');
    });

    it('members read the group’s tasks and filter “assigned to me”', async () => {
      expect((await api(maya).get(`/tasks?groupId=${team}`)).body.total).toBe(2);
      const mine = (await api(maya).get(`/tasks?groupId=${team}&assigneeId=me`)).body.items;
      expect(mine.map((t: { id: string }) => t.id)).toEqual([assigned.id]);
      expect((await api(maya).get(`/tasks/${assigned.id}`)).status).toBe(200);
    });

    it('members cannot create, delete, assign or edit anything but the status of their own tasks', async () => {
      expect((await api(maya).post('/tasks', { groupId: team, title: 'nope' })).status).toBe(403);
      expect((await api(maya).del(`/tasks/${assigned.id}`)).status).toBe(403);
      expect((await api(maya).patch(`/tasks/${assigned.id}`, { title: 'renamed' })).status).toBe(
        403,
      );
      expect(
        (await api(maya).patch(`/tasks/${assigned.id}`, { status: 'DONE', priority: 'LOW' }))
          .status,
      ).toBe(403);
      expect((await api(maya).patch(`/tasks/${assigned.id}`, { assigneeId: maya.id })).status).toBe(
        403,
      );
      expect((await api(maya).patch(`/tasks/${unassigned.id}`, { status: 'DONE' })).status).toBe(
        403,
      ); // not theirs
      expect((await api(maya).post(`/tasks/${assigned.id}/subtasks`, { title: 'x' })).status).toBe(
        403,
      );
      expect((await ctx.prisma.task.findUniqueOrThrow({ where: { id: assigned.id } })).title).toBe(
        'Send feedback',
      );
    });

    it('members can complete/restore their own task and tick its subtasks', async () => {
      expect(
        (await api(maya).patch(`/tasks/${assigned.id}`, { status: 'IN_PROGRESS' })).body.status,
      ).toBe('IN_PROGRESS');
      expect((await api(maya).post(`/tasks/${assigned.id}/complete`)).body.status).toBe('DONE');
      expect((await api(maya).post(`/tasks/${assigned.id}/restore`)).body.status).toBe('TODO');
      const sub = assigned.subtasks[0]!;
      expect(
        (await api(maya).patch(`/tasks/${assigned.id}/subtasks/${sub.id}`, { done: true })).body
          .subtasks[0].done,
      ).toBe(true);
      expect(
        (await api(maya).patch(`/tasks/${assigned.id}/subtasks/${sub.id}`, { title: 'rename' }))
          .status,
      ).toBe(403);
      expect((await api(maya).del(`/tasks/${assigned.id}/subtasks/${sub.id}`)).status).toBe(403);
      expect((await api(maya).post(`/tasks/${unassigned.id}/complete`)).status).toBe(403);
    });

    it('outsiders see nothing', async () => {
      const attempts = [
        () => api(olive).get(`/tasks/${assigned.id}`),
        () => api(olive).patch(`/tasks/${assigned.id}`, { status: 'DONE' }),
        () => api(olive).del(`/tasks/${assigned.id}`),
        () => api(olive).post('/tasks', { groupId: team, title: 'x' }),
      ];
      for (const attempt of attempts) expect((await attempt()).status).toBe(404);
    });

    it('removing an assigned member is blocked until the task is unassigned (database rule)', async () => {
      await expect(
        ctx.prisma.groupMember.delete({
          where: { groupId_userId: { groupId: team, userId: maya.id } },
        }),
      ).rejects.toBeDefined();
      await api(jamie).patch(`/tasks/${assigned.id}`, { assigneeId: null });
      await expect(
        ctx.prisma.groupMember.delete({
          where: { groupId_userId: { groupId: team, userId: maya.id } },
        }),
      ).resolves.toBeDefined();
    });
  });

  describe('projects & tags endpoints', () => {
    it('lists projects with the Active / Archived / All filter and open-task counts', async () => {
      const a = await ctx.prisma.project.create({
        data: { groupId: jamie.ws, name: 'Active one' },
      });
      await ctx.prisma.project.create({
        data: { groupId: jamie.ws, name: 'Old one', status: 'ARCHIVED' },
      });
      await mk(jamie, { title: 't1', projectId: a.id });
      const done = await mk(jamie, { title: 't2', projectId: a.id });
      await api(jamie).post(`/tasks/${done.id}/complete`);
      const names = async (s: string) =>
        ((await api(jamie).get(`/projects${s}`)).body as { name: string }[]).map((p) => p.name);
      expect(await names('')).toEqual(['Active one']); // default = Active
      expect(await names('?status=ARCHIVED')).toEqual(['Old one']);
      expect(await names('?status=ALL&sort=name')).toEqual(['Active one', 'Old one']);
      expect((await api(jamie).get('/projects')).body[0].openTaskCount).toBe(1);
      expect((await api(jamie).get('/projects?status=NOPE')).status).toBe(400);
      expect((await api(maya).get(`/projects?groupId=${jamie.ws}`)).status).toBe(404);
    });

    it('lists tags with usage counts', async () => {
      await mk(jamie, { title: 'a', tags: ['Design', 'Website'] });
      const b = await mk(jamie, { title: 'b', tags: ['design'] });
      expect((await api(jamie).get('/tags')).body).toEqual([
        expect.objectContaining({ name: 'Design', slug: 'design', taskCount: 2 }),
        expect.objectContaining({ name: 'Website', taskCount: 1 }),
      ]);
      await api(jamie).del(`/tasks/${b.id}`);
      expect((await api(jamie).get('/tags')).body[0].taskCount).toBe(1); // deleted tasks don't count
      expect((await api(olive).get(`/tags?groupId=${jamie.ws}`)).status).toBe(404);
    });
  });

  it('documents the task endpoints in OpenAPI', async () => {
    const res = await ctx.http().get('/api/docs-json');
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/tasks',
        '/api/v1/tasks/{id}',
        '/api/v1/tasks/{id}/complete',
        '/api/v1/tasks/{id}/subtasks/{subtaskId}',
        '/api/v1/projects',
        '/api/v1/tags',
      ]),
    );
    expect(res.body.components.schemas.CreateTaskDto.properties).toHaveProperty('startDate');
    expect(res.body.components.schemas.CreateTaskDto.properties).toHaveProperty('dueDate');
  });
});
