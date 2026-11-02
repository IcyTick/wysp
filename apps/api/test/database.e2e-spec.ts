import { Client } from 'pg';
import { compareDatabaseWithPrismaSchema } from './helpers/schema-compare';
import { createTestApp, truncateAll, type TestContext } from './helpers/app';

/** Verifies the schema AS MIGRATED: every constraint is enforced by PostgreSQL itself. */
describe('database: connectivity, schema and integrity rules', () => {
  let ctx: TestContext;
  let db: Client;

  beforeAll(async () => {
    ctx = await createTestApp();
    const url = new URL(process.env.DATABASE_URL!);
    url.searchParams.delete('schema');
    db = new Client({ connectionString: url.toString() });
    await db.connect();
  });
  afterAll(async () => {
    await db.end();
    await ctx.close();
  });
  beforeEach(() => truncateAll(ctx.prisma));

  // ── tiny SQL helpers ──
  const one = async <T = { id: string }>(sql: string, params: unknown[] = []) =>
    (await db.query(sql, params)).rows[0] as T;
  const user = (email: string) =>
    one<{ id: string }>(
      `INSERT INTO "User"("email","name","passwordHash","updatedAt") VALUES ($1,'T','x',now()) RETURNING id`,
      [email],
    ).then((r) => r.id);
  const group = (name: string, personalOwnerId: string | null = null) =>
    one<{ id: string }>(
      `INSERT INTO "Group"("name","personalOwnerId","updatedAt") VALUES ($1,$2,now()) RETURNING id`,
      [name, personalOwnerId],
    ).then((r) => r.id);
  const member = (groupId: string, userId: string, role = 'MEMBER') =>
    db.query(
      `INSERT INTO "GroupMember"("groupId","userId","role") VALUES ($1,$2,$3::"GroupRole")`,
      [groupId, userId, role],
    );
  const project = (groupId: string, name: string) =>
    one<{ id: string }>(
      `INSERT INTO "Project"("groupId","name","updatedAt") VALUES ($1,$2,now()) RETURNING id`,
      [groupId, name],
    ).then((r) => r.id);
  const task = (
    groupId: string,
    creatorId: string,
    extra: {
      projectId?: string | null;
      assigneeId?: string | null;
      title?: string;
      status?: string;
      completedAt?: string | null;
      dueDate?: string | null;
      dueTime?: string | null;
    } = {},
  ) =>
    one<{ id: string }>(
      `INSERT INTO "Task"("groupId","creatorId","projectId","assigneeId","title","status","completedAt","dueDate","dueTime","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6::"TaskStatus",$7,$8,$9,now()) RETURNING id`,
      [
        groupId,
        creatorId,
        extra.projectId ?? null,
        extra.assigneeId ?? null,
        extra.title ?? 'A task',
        extra.status ?? 'TODO',
        extra.completedAt ?? null,
        extra.dueDate ?? null,
        extra.dueTime ?? null,
      ],
    ).then((r) => r.id);

  /** Asserts PostgreSQL rejects the statement and names the SQLSTATE and (optionally) the constraint. */
  async function rejects(p: Promise<unknown>, sqlstate: string, constraint?: string) {
    const err = (await p.then(
      () => null,
      (e: unknown) => e,
    )) as { code?: string; constraint?: string } | null;
    expect(err).not.toBeNull();
    expect(err?.code).toBe(sqlstate);
    if (constraint) expect(err?.constraint).toBe(constraint);
  }

  it('connects (Prisma adapter + raw pg) and reports ready', async () => {
    await expect(ctx.prisma.$queryRaw`SELECT 1 AS ok`).resolves.toEqual([{ ok: 1 }]);
    const res = await ctx.http().get('/api/health/ready');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('migrated structure matches prisma/schema.prisma (tables, columns, nullability, types, enums, keys)', async () => {
    expect(await compareDatabaseWithPrismaSchema(db)).toEqual([]);
  });

  describe('identity', () => {
    it('emails are unique and must be normalised (lower-case)', async () => {
      await user('jamie@x.com');
      await rejects(user('jamie@x.com'), '23505', 'User_email_key');
      await rejects(user('Jamie2@x.com'), '23514', 'User_email_normalized_chk');
      await rejects(user('not-an-email'), '23514', 'User_email_normalized_chk');
    });

    it('a user has at most one personal workspace', async () => {
      const u = await user('a@x.com');
      await group('Personal workspace', u);
      await rejects(group('Another', u), '23505', 'Group_personalOwnerId_key');
    });

    it('deleting a user cascades to settings, sessions and the personal workspace', async () => {
      const u = await user('a@x.com');
      await db.query(`INSERT INTO "UserSettings"("userId","updatedAt") VALUES ($1,now())`, [u]);
      await db.query(
        `INSERT INTO "Session"("userId","tokenHash","expiresAt") VALUES ($1,'h',now()+interval '1 day')`,
        [u],
      );
      const g = await group('Personal workspace', u);
      await member(g, u, 'ADMIN');
      await task(g, u);
      // the user's personal workspace and the tasks inside it cascade away with the account
      await db.query(`DELETE FROM "User" WHERE id=$1`, [u]);
      for (const t of ['UserSettings', 'Session', 'Group', 'Task'])
        expect((await db.query(`SELECT 1 FROM "${t}"`)).rowCount).toBe(0);
    });
  });

  describe('workspaces & membership', () => {
    it('a personal workspace holds only its owner, as ADMIN, and takes no invitations', async () => {
      const owner = await user('o@x.com');
      const other = await user('p@x.com');
      const g = await group('Personal workspace', owner);
      await rejects(member(g, other), '23514', 'GroupMember_personal_workspace_trg');
      await rejects(member(g, owner, 'MEMBER'), '23514', 'GroupMember_personal_workspace_trg');
      await member(g, owner, 'ADMIN');
      await rejects(
        db.query(
          `INSERT INTO "GroupInvitation"("groupId","email","tokenHash","invitedById","expiresAt") VALUES ($1,'z@x.com','t',$2,now()+interval '1 day')`,
          [g, owner],
        ),
        '23514',
        'GroupInvitation_personal_workspace_trg',
      );
    });

    it('a group that still has members must keep an ADMIN (no delete / demote of the last admin)', async () => {
      const a = await user('a@x.com');
      const b = await user('b@x.com');
      const g = await group('Brand team');
      await member(g, a, 'ADMIN');
      await member(g, b, 'MEMBER');
      await rejects(
        db.query(`DELETE FROM "GroupMember" WHERE "groupId"=$1 AND "userId"=$2`, [g, a]),
        '23514',
        'GroupMember_last_admin_trg',
      );
      await rejects(
        db.query(`UPDATE "GroupMember" SET role='MEMBER' WHERE "groupId"=$1 AND "userId"=$2`, [
          g,
          a,
        ]),
        '23514',
        'GroupMember_last_admin_trg',
      );
      await db.query(`UPDATE "GroupMember" SET role='ADMIN' WHERE "groupId"=$1 AND "userId"=$2`, [
        g,
        b,
      ]); // promote first…
      await db.query(`DELETE FROM "GroupMember" WHERE "groupId"=$1 AND "userId"=$2`, [g, a]); // …then the old admin may leave
      expect((await db.query(`SELECT 1 FROM "GroupMember" WHERE "groupId"=$1`, [g])).rowCount).toBe(
        1,
      );
    });

    it('deleting a whole group is allowed even though it removes its last admin', async () => {
      const a = await user('a@x.com');
      const g = await group('Brand team');
      await member(g, a, 'ADMIN');
      await db.query(`DELETE FROM "Group" WHERE id=$1`, [g]);
      expect((await db.query(`SELECT 1 FROM "GroupMember"`)).rowCount).toBe(0);
    });

    it('one invitation row per (group, email); respondedAt tracks status', async () => {
      const a = await user('a@x.com');
      const g = await group('Brand team');
      await member(g, a, 'ADMIN');
      const ins = (token: string, status = 'PENDING', responded: string | null = null) =>
        db.query(
          `INSERT INTO "GroupInvitation"("groupId","email","status","tokenHash","invitedById","expiresAt","respondedAt") VALUES ($1,'s@x.com',$2::"InvitationStatus",$3,$4,now()+interval '1 day',$5)`,
          [g, status, token, a, responded],
        );
      await ins('t1');
      await rejects(ins('t2'), '23505', 'GroupInvitation_groupId_email_key');
      await db.query(`DELETE FROM "GroupInvitation"`);
      await rejects(ins('t3', 'ACCEPTED', null), '23514', 'GroupInvitation_responded_chk');
      await rejects(
        ins('t4', 'PENDING', new Date().toISOString()),
        '23514',
        'GroupInvitation_responded_chk',
      );
    });
  });

  describe('tenancy of work items (composite foreign keys)', () => {
    it('a task can only use a project from its own workspace; no project = Inbox', async () => {
      const u = await user('a@x.com');
      const g1 = await group('G1');
      const g2 = await group('G2');
      await member(g1, u, 'ADMIN');
      await member(g2, u, 'ADMIN');
      const p2 = await project(g2, 'Other');
      await task(g1, u); // Inbox
      await task(g2, u, { projectId: p2 });
      await rejects(task(g1, u, { projectId: p2 }), '23503', 'Task_projectId_groupId_fkey');
    });

    it('an assignee must be a member of the task’s workspace; removing an assigned member is blocked', async () => {
      const admin = await user('a@x.com');
      const m = await user('m@x.com');
      const outsider = await user('o@x.com');
      const g = await group('G');
      await member(g, admin, 'ADMIN');
      await member(g, m);
      await task(g, admin, { assigneeId: m });
      await rejects(
        task(g, admin, { assigneeId: outsider }),
        '23503',
        'Task_groupId_assigneeId_fkey',
      );
      await rejects(
        db.query(`DELETE FROM "GroupMember" WHERE "groupId"=$1 AND "userId"=$2`, [g, m]),
        '23503',
        'Task_groupId_assigneeId_fkey',
      );
      await db.query(`UPDATE "Task" SET "assigneeId"=NULL WHERE "assigneeId"=$1`, [m]); // service unassigns first
      await db.query(`DELETE FROM "GroupMember" WHERE "groupId"=$1 AND "userId"=$2`, [g, m]);
    });

    it('tags attach only within one workspace', async () => {
      const u = await user('a@x.com');
      const g1 = await group('G1');
      const g2 = await group('G2');
      await member(g1, u, 'ADMIN');
      await member(g2, u, 'ADMIN');
      const t1 = await task(g1, u);
      const tag1 = (
        await one(
          `INSERT INTO "Tag"("groupId","name","slug") VALUES ($1,'Design','design') RETURNING id`,
          [g1],
        )
      ).id;
      const tag2 = (
        await one(
          `INSERT INTO "Tag"("groupId","name","slug") VALUES ($1,'Design','design') RETURNING id`,
          [g2],
        )
      ).id; // same slug, other workspace: fine
      await db.query(`INSERT INTO "TaskTag"("taskId","tagId","groupId") VALUES ($1,$2,$3)`, [
        t1,
        tag1,
        g1,
      ]);
      await rejects(
        db.query(`INSERT INTO "TaskTag"("taskId","tagId","groupId") VALUES ($1,$2,$3)`, [
          t1,
          tag2,
          g1,
        ]),
        '23503',
        'TaskTag_tagId_groupId_fkey',
      );
      await rejects(
        db.query(`INSERT INTO "Tag"("groupId","name","slug") VALUES ($1,'DESIGN','design')`, [g1]),
        '23505',
        'Tag_groupId_slug_key',
      );
    });

    it('project names are unique per workspace, not globally', async () => {
      const g1 = await group('G1');
      const g2 = await group('G2');
      await project(g1, 'Brand refresh');
      await project(g2, 'Brand refresh');
      await rejects(project(g1, 'Brand refresh'), '23505', 'Project_groupId_name_key');
    });

    it('deleting a workspace removes everything inside it', async () => {
      const u = await user('a@x.com');
      const g = await group('G');
      await member(g, u, 'ADMIN');
      const p = await project(g, 'P');
      const t = await task(g, u, { projectId: p });
      await db.query(`INSERT INTO "Subtask"("taskId","title") VALUES ($1,'s')`, [t]);
      const tag = (
        await one(`INSERT INTO "Tag"("groupId","name","slug") VALUES ($1,'x','x') RETURNING id`, [
          g,
        ])
      ).id;
      await db.query(`INSERT INTO "TaskTag"("taskId","tagId","groupId") VALUES ($1,$2,$3)`, [
        t,
        tag,
        g,
      ]);
      await db.query(`DELETE FROM "Group" WHERE id=$1`, [g]);
      for (const tbl of ['Project', 'Task', 'Subtask', 'Tag', 'TaskTag', 'GroupMember'])
        expect((await db.query(`SELECT 1 FROM "${tbl}"`)).rowCount).toBe(0);
    });

    it('tasks outlive the account of the member who created them (creator becomes NULL)', async () => {
      const owner = await user('o@x.com');
      const leaver = await user('g@x.com');
      const g = await group('Shared');
      await member(g, owner, 'ADMIN');
      await member(g, leaver);
      const t = await task(g, leaver);
      await db.query(`DELETE FROM "User" WHERE id=$1`, [leaver]);
      expect(
        (await one<{ creatorId: string | null }>(`SELECT "creatorId" FROM "Task" WHERE id=$1`, [t]))
          .creatorId,
      ).toBeNull();
    });

    it('a sole admin of a group that still has members cannot be deleted (transfer admin first)', async () => {
      const a = await user('a@x.com');
      const b = await user('b@x.com');
      const g = await group('Shared');
      await member(g, a, 'ADMIN');
      await member(g, b);
      await rejects(
        db.query(`DELETE FROM "User" WHERE id=$1`, [a]),
        '23514',
        'GroupMember_last_admin_trg',
      );
    });
  });

  describe('task and subtask rules', () => {
    let u: string, g: string;
    beforeEach(async () => {
      u = await user('a@x.com');
      g = await group('G');
      await member(g, u, 'ADMIN');
    });

    it('completedAt is set exactly when status is DONE', async () => {
      await rejects(task(g, u, { status: 'DONE' }), '23514', 'Task_completedAt_matches_status_chk');
      await rejects(
        task(g, u, { status: 'TODO', completedAt: new Date().toISOString() }),
        '23514',
        'Task_completedAt_matches_status_chk',
      );
      await task(g, u, { status: 'DONE', completedAt: new Date().toISOString() });
    });

    it('a due time needs a due date; title cannot be blank', async () => {
      await rejects(task(g, u, { dueTime: '10:00' }), '23514', 'Task_dueTime_requires_dueDate_chk');
      await task(g, u, { dueDate: '2026-10-23', dueTime: '10:00' });
      await task(g, u, { dueDate: '2026-10-23' });
      await rejects(task(g, u, { title: '   ' }), '23514', 'Task_title_not_blank_chk');
    });

    it('subtask completedAt matches done', async () => {
      const t = await task(g, u);
      await rejects(
        db.query(`INSERT INTO "Subtask"("taskId","title","done") VALUES ($1,'s',true)`, [t]),
        '23514',
        'Subtask_completedAt_matches_done_chk',
      );
      await db.query(
        `INSERT INTO "Subtask"("taskId","title","done","completedAt") VALUES ($1,'s',true,now())`,
        [t],
      );
    });
  });

  it('Prisma Client round-trips typed data through the adapter (uuid defaults, enums, date/time)', async () => {
    const u = await ctx.prisma.user.create({
      data: { email: 'p@x.com', name: 'P', passwordHash: 'x', settings: { create: {} } },
      include: { settings: true },
    });
    expect(u.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(u.settings).toMatchObject({ theme: 'DARK', dueReminders: true, timeZone: 'UTC' });
    const g = await ctx.prisma.group.create({
      data: { name: 'G', members: { create: { userId: u.id, role: 'ADMIN' } } },
    });
    const t = await ctx.prisma.task.create({
      data: {
        groupId: g.id,
        creatorId: u.id,
        title: 'Review',
        dueDate: new Date('2026-10-23'),
        dueTime: new Date('1970-01-01T10:00:00Z'),
        priority: 'HIGH',
      },
    });
    const back = await ctx.prisma.task.findUniqueOrThrow({ where: { id: t.id } });
    expect(back.status).toBe('TODO');
    expect(back.dueDate?.toISOString().slice(0, 10)).toBe('2026-10-23');
    expect(back.dueTime?.toISOString().slice(11, 16)).toBe('10:00');
  });
});
