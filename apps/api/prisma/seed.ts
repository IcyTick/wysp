/**
 * DEVELOPMENT SEED — fake data only.
 *
 *  • Every seed account uses the reserved domain  @seed.wysp.test  (never routable) and the
 *    well-known password below. Real users can never collide with it.
 *  • Idempotent: re-running deletes ONLY seed accounts (and the workspaces they created), then recreates them.
 *  • Refuses to run when NODE_ENV=production, or against a non-local database unless SEED_ALLOW_REMOTE=true.
 *  • Content mirrors the supplied screens (Jamie Lee, Brand team, "Review homepage concepts", …) so the UI
 *    can be built against realistic data. Dates are relative to the day you run it.
 *
 *  Run:  pnpm db:seed
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Priority, type ProjectColor, type TaskStatus } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { createHash } from 'node:crypto';

export const SEED_DOMAIN = 'seed.wysp.test';
export const SEED_PASSWORD = 'wysp-dev-password';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV=production');
const host = new URL(url).hostname;
if (
  !['localhost', '127.0.0.1', '::1', 'postgres', 'db'].includes(host) &&
  process.env.SEED_ALLOW_REMOTE !== 'true'
) {
  throw new Error(
    `Refusing to seed non-local database host "${host}" (set SEED_ALLOW_REMOTE=true to override)`,
  );
}

const u = new URL(url);
const schema = u.searchParams.get('schema') ?? undefined;
u.searchParams.delete('schema');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: u.toString() }, schema ? { schema } : undefined),
});

const day = (offset: number) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
};
const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const email = (local: string) => `${local}@${SEED_DOMAIN}`;

async function wipeSeedData() {
  const users = await prisma.user.findMany({
    where: { email: { endsWith: `@${SEED_DOMAIN}` } },
    select: { id: true },
  });
  const ids = users.map((x) => x.id);
  if (!ids.length) return 0;
  // Workspaces first (cascades tasks/projects/tags/members) so the sole-admin guard never blocks user deletion.
  await prisma.group.deleteMany({
    where: { OR: [{ createdById: { in: ids } }, { personalOwnerId: { in: ids } }] },
  });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
}

async function main() {
  const removed = await wipeSeedData();
  const passwordHash = await hash(SEED_PASSWORD, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const mkUser = async (local: string, name: string, timeZone = 'UTC') => {
    const user = await prisma.user.create({
      data: { email: email(local), name, passwordHash, settings: { create: { timeZone } } },
    });
    const personal = await prisma.group.create({
      data: {
        name: 'Personal workspace',
        personalOwnerId: user.id,
        createdById: user.id,
        members: { create: { userId: user.id, role: 'ADMIN' } },
      },
    });
    return { user, personal };
  };
  const jamie = await mkUser('jamie.lee', 'Jamie Lee');
  const maya = await mkUser('maya.chen', 'Maya Chen');

  // ── Jamie's personal workspace: projects, tags, tasks (Today / Upcoming / Completed / Inbox screens) ──
  const ws = jamie.personal.id;
  const proj: Record<string, string> = {};
  const colors: Record<string, ProjectColor> = {
    'Brand refresh': 'LAVENDER',
    'Content studio': 'CYAN',
    Personal: 'AMBER',
    'Website launch': 'MINT',
  };
  const descr: Record<string, string> = {
    'Brand refresh': 'A considered new identity, from first concepts to launch.',
    'Content studio': 'Stories, newsletters, and the content library.',
    Personal: 'The everyday things that matter.',
    'Website launch': 'A focused space for the website launch.',
  };
  for (const name of Object.keys(colors)) {
    proj[name] = (
      await prisma.project.create({
        data: {
          groupId: ws,
          name,
          description: descr[name],
          color: colors[name]!,
          createdById: jamie.user.id,
        },
      })
    ).id;
  }
  // An ARCHIVED project: its tasks are hidden by the default "Active" filter and shown by "Archived" / "All".
  proj['Spring campaign'] = (
    await prisma.project.create({
      data: {
        groupId: ws,
        name: 'Spring campaign',
        description: 'Finished work, kept for reference.',
        color: 'AMBER',
        status: 'ARCHIVED',
        createdById: jamie.user.id,
      },
    })
  ).id;
  const tag: Record<string, string> = {};
  for (const name of [
    'Design',
    'Website',
    'Review',
    'Health',
    'Writing',
    'Reading',
    'Launch',
    'Print',
    'Handoff',
  ]) {
    tag[name] = (
      await prisma.tag.create({ data: { groupId: ws, name, slug: name.toLowerCase() } })
    ).id;
  }

  interface T {
    title: string;
    project?: string;
    start?: number;
    startAt?: string;
    due?: number;
    at?: string;
    status?: TaskStatus;
    priority?: Priority;
    tags?: string[];
    category?: string;
    description?: string;
    subtasks?: [string, boolean][];
    done?: number;
  }
  const personalTasks: T[] = [
    {
      title: 'Follow up on the creative brief',
      project: 'Brand refresh',
      due: -1,
      at: '17:00',
      priority: 'HIGH',
    },
    {
      title: 'Review homepage concepts',
      project: 'Brand refresh',
      due: 0,
      at: '10:00',
      priority: 'HIGH',
      tags: ['Design', 'Website'],
      category: 'Design exploration',
      description:
        'Compare the three directions for the new homepage. Leave clear notes on hierarchy, tone, and the strongest route forward.',
      subtasks: [
        ['Review the creative brief', true],
        ['Gather visual inspiration', true],
        ['Compare three design directions', false],
        ['Record the chosen design direction', false],
      ],
    },
    {
      title: 'Send feedback to Maya',
      project: 'Brand refresh',
      due: 0,
      at: '11:30',
      priority: 'MEDIUM',
      tags: ['Review'],
      subtasks: [['Write feedback', false]],
    },
    {
      title: 'Book dentist appointment',
      project: 'Personal',
      due: 0,
      priority: 'LOW',
      tags: ['Health'],
      subtasks: [['Pick a time', false]],
    },
    {
      title: 'Outline November newsletter',
      project: 'Content studio',
      due: 0,
      at: '14:00',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      tags: ['Writing'],
      subtasks: [
        ['Collect stories', false],
        ['Draft intro', false],
        ['Pick images', false],
      ],
    },
    {
      title: 'Read 20 pages',
      project: 'Personal',
      due: 0,
      at: '20:30',
      priority: 'LOW',
      tags: ['Reading'],
    },
    {
      title: 'Check launch links',
      project: 'Brand refresh',
      due: 0,
      at: '16:00',
      priority: 'MEDIUM',
      tags: ['Launch'],
    },
    {
      title: 'Confirm print specifications',
      project: 'Brand refresh',
      due: -1,
      at: '16:00',
      priority: 'HIGH',
      tags: ['Print'],
    },
    {
      title: 'Send the launch checklist to Maya',
      project: 'Brand refresh',
      due: 1,
      at: '09:00',
      priority: 'HIGH',
      tags: ['Handoff'],
      category: 'Launch preparation',
    },
    {
      title: 'Prepare launch checklist',
      project: 'Brand refresh',
      due: 1,
      at: '09:00',
      priority: 'MEDIUM',
      category: 'Launch preparation',
    },
    {
      title: 'Draft social captions',
      project: 'Content studio',
      due: 1,
      at: '10:00',
      priority: 'LOW',
    },
    {
      title: 'Refine the chosen homepage direction',
      project: 'Brand refresh',
      due: 3,
      at: '10:00',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      subtasks: [
        ['Pick type pairing', false],
        ['Adjust spacing', false],
        ['Export mockups', false],
      ],
    },
    {
      title: 'Draft November newsletter',
      project: 'Content studio',
      due: 3,
      at: '14:00',
      priority: 'MEDIUM',
    },
    {
      title: 'Wrap up spring campaign report',
      project: 'Spring campaign',
      due: 2,
      at: '15:00',
      priority: 'LOW',
    },
    {
      title: 'Archive spring campaign assets',
      project: 'Spring campaign',
      due: -1,
      status: 'DONE',
      priority: 'LOW',
      done: 1,
    },
    {
      title: 'Morning stretch',
      project: 'Personal',
      due: 0,
      at: '07:30',
      status: 'DONE',
      priority: 'LOW',
      tags: ['Health'],
      done: 0,
    },
    {
      title: 'Collect homepage inspiration',
      project: 'Brand refresh',
      due: -1,
      at: '16:10',
      status: 'DONE',
      priority: 'MEDIUM',
      done: 1,
    },
    {
      title: 'Research newsletter themes',
      project: 'Content studio',
      due: -1,
      at: '14:35',
      status: 'DONE',
      priority: 'LOW',
      done: 1,
    },
    // Inbox: project-less "unsorted thoughts"
    {
      title: 'Explore a quieter color palette for onboarding',
      description: 'Try warm neutrals with a single luminous accent.',
      priority: 'LOW',
    },
    {
      title: 'Look into a standing desk',
      description: 'A little more movement during the workday.',
      priority: 'LOW',
    },
    {
      title: 'Listen to the Design Notes episode',
      description: 'Shared from Podcasts',
      priority: 'LOW',
    },
    {
      title: 'Plan a weekend away',
      description: 'Somewhere with trees, no itinerary needed.',
      priority: 'LOW',
    },
  ];
  let n = 0;
  for (const t of personalTasks) {
    const status = t.status ?? 'TODO';
    const task = await prisma.task.create({
      data: {
        groupId: ws,
        projectId: t.project ? proj[t.project] : null,
        creatorId: jamie.user.id,
        title: t.title,
        description: t.description,
        status,
        priority: t.priority ?? 'MEDIUM',
        startDate: t.start === undefined ? null : day(t.start),
        startTime: t.startAt ? time(t.startAt) : null,
        dueDate: t.due === undefined ? null : day(t.due),
        dueTime: t.at ? time(t.at) : null,
        category: t.category,
        completedAt: status === 'DONE' ? ago(60 * (t.done === 1 ? 26 : 2)) : null,
        createdAt: ago(8 + 16 * n++), // gives the Inbox its "8 min ago / 24 min ago" ordering
        subtasks: {
          create: (t.subtasks ?? []).map(([title, done], i) => ({
            title,
            done,
            position: i,
            completedAt: done ? ago(120) : null,
          })),
        },
      },
    });
    // TaskTag carries groupId (composite FKs keep task and tag in one workspace), so it is written directly.
    if (t.tags?.length)
      await prisma.taskTag.createMany({
        data: t.tags.map((name) => ({ taskId: task.id, tagId: tag[name]!, groupId: ws })),
      });
  }

  // ── Shared group "Brand team": Jamie ADMIN, Maya MEMBER, two pending invitations ──
  const team = await prisma.group.create({
    data: {
      name: 'Brand team',
      description: 'Shared work for the brand refresh, launch checklist, and concept review.',
      createdById: jamie.user.id,
      members: {
        create: [
          { userId: jamie.user.id, role: 'ADMIN' },
          { userId: maya.user.id, role: 'MEMBER' },
        ],
      },
    },
  });
  const teamProject = await prisma.project.create({
    data: {
      groupId: team.id,
      name: 'Brand refresh',
      color: 'LAVENDER',
      createdById: jamie.user.id,
    },
  });
  const groupTasks: {
    title: string;
    assignee: string;
    status: TaskStatus;
    due: number;
    at: string;
    priority: Priority;
  }[] = [
    {
      title: 'Review homepage concepts',
      assignee: jamie.user.id,
      status: 'TODO',
      due: 0,
      at: '10:00',
      priority: 'HIGH',
    },
    {
      title: 'Send feedback to Maya',
      assignee: maya.user.id,
      status: 'TODO',
      due: 0,
      at: '11:30',
      priority: 'MEDIUM',
    },
    {
      title: 'Collect inspiration',
      assignee: maya.user.id,
      status: 'IN_PROGRESS',
      due: 1,
      at: '16:00',
      priority: 'MEDIUM',
    },
    {
      title: 'Draft concept copy',
      assignee: maya.user.id,
      status: 'TODO',
      due: 2,
      at: '17:00',
      priority: 'LOW',
    },
    {
      title: 'Refine homepage copy',
      assignee: jamie.user.id,
      status: 'IN_PROGRESS',
      due: 2,
      at: '17:00',
      priority: 'MEDIUM',
    },
  ];
  for (const g of groupTasks) {
    await prisma.task.create({
      data: {
        groupId: team.id,
        projectId: teamProject.id,
        creatorId: jamie.user.id,
        assigneeId: g.assignee,
        title: g.title,
        status: g.status,
        priority: g.priority,
        dueDate: day(g.due),
        dueTime: time(g.at),
      },
    });
  }
  for (const [local, role] of [
    ['sam.patel', 'MEMBER'],
    ['alex.rivera', 'MEMBER'],
  ] as const) {
    await prisma.groupInvitation.create({
      data: {
        groupId: team.id,
        email: email(local),
        role,
        tokenHash: sha(`seed-invite-token-${local}`),
        invitedById: jamie.user.id,
        expiresAt: day(7),
      },
    });
  }

  const counts = {
    users: await prisma.user.count({ where: { email: { endsWith: `@${SEED_DOMAIN}` } } }),
    groups: await prisma.group.count({
      where: { createdById: { in: [jamie.user.id, maya.user.id] } },
    }),
    projects: await prisma.project.count({ where: { createdById: jamie.user.id } }),
    tasks: await prisma.task.count({ where: { creatorId: jamie.user.id } }),
    subtasks: await prisma.subtask.count(),
    tags: await prisma.tag.count(),
    pendingInvitations: await prisma.groupInvitation.count({ where: { status: 'PENDING' } }),
  };
  console.log(`\nSeed complete (replaced ${removed} previous seed users).`);
  console.table(counts);
  console.log(
    `Log in with any of:\n  ${email('jamie.lee')}   (Admin of "Brand team")\n  ${email('maya.chen')}   (Member of "Brand team")\n  password: ${SEED_PASSWORD}\n`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
