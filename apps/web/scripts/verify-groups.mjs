/**
 * End-to-end verification of Projects and Groups against the REAL stack (API + PostgreSQL + web).
 * Drives the UI as an admin and as a member (separate browser contexts) and checks PostgreSQL after each write.
 * Prereqs: DB migrated + freshly seeded (`pnpm db:seed`), API on :3000, web on :5173.
 *   pnpm --filter @wysp/web verify:groups
 */
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = process.env.OUT_DIR ?? 'verification/groups';
const DB = process.env.VERIFY_DB ?? 'postgresql://wysp:wysp@localhost:5432/wysp';
const PASSWORD = 'wysp-dev-password';
mkdirSync(OUT, { recursive: true });

const sql = (q) =>
  execFileSync('psql', [DB, '-At', '-F', '|', '-c', q], { encoding: 'utf8' }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pollSql = async (q, expected, ms = 6000) => {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) {
    v = sql(q);
    if (v === expected) return v;
    await sleep(150);
  }
  return v;
};
const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`FAIL  ${name}\n      ${String(e.message).split('\n')[0]}`);
  }
}
const assert = (c, msg) => {
  if (!c) throw new Error(msg);
};
const eq = (a, b, msg) =>
  assert(
    JSON.stringify(a) === JSON.stringify(b),
    `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`,
  );

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: 'shell',
});
const extra = [];
/** Each separate user gets their own browser process (isolated cookies; this Chromium has no extra contexts). */
const userPage = async (w, h, m) => {
  const b = await puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: 'shell',
  });
  extra.push(b);
  return newPage(w, h, m, b);
};
const TS = Date.now().toString().slice(-6);

async function newPage(width = 1440, height = 900, mobile = false, b) {
  const page = await (b ?? browser).newPage();
  page.errors = [];
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', async (m) => {
    if (m.type() !== 'error' || /Failed to load resource|net::ERR/.test(m.text())) return;
    const a = await Promise.all(m.args().map((x) => x.jsonValue().catch(() => '')));
    page.errors.push(a.join(' ').slice(0, 600));
  });
  await page.setViewport({
    width,
    height,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  return page;
}
const go = async (p, path) => {
  await p.goto(BASE + path, { waitUntil: 'networkidle0' });
  await sleep(500);
};
const post = (p, path, body) =>
  p.evaluate(
    async (path, body) => {
      const r = await fetch('/api/v1' + path, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    path,
    body,
  );
const login = async (p, email) => {
  await go(p, '/login');
  const r = await post(p, '/auth/login', { email, password: PASSWORD });
  assert(r.status === 200, `login ${email} ${r.status}`);
};
const waitSel = (p, sel, t = 8000) => p.waitForSelector(sel, { timeout: t });
const text = (p, sel) => p.$eval(sel, (e) => e.textContent ?? '');
const exists = async (p, sel) => !!(await p.$(sel));
const clickText = async (p, selector, label) => {
  const ok = await p.evaluate(
    (s, l) => {
      const el = [...document.querySelectorAll(s)].find((e) =>
        (e.textContent ?? '').trim().includes(l),
      );
      if (!el) return false;
      el.click();
      return true;
    },
    selector,
    label,
  );
  assert(ok, `no ${selector} containing "${label}"`);
};
const setValue = (p, selector, value) =>
  p.evaluate(
    (selector, value) => {
      const el = document.querySelector(selector);
      const proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : el instanceof HTMLSelectElement
            ? HTMLSelectElement.prototype
            : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    selector,
    value,
  );
const uid = (email) => sql(`SELECT id FROM "User" WHERE email='${email}'`);
const JAMIE = 'jamie.lee@seed.wysp.test',
  MAYA = 'maya.chen@seed.wysp.test';
const WS = `(SELECT id FROM "Group" WHERE "personalOwnerId"=(SELECT id FROM "User" WHERE email='${JAMIE}'))`;
const TEAM = sql(`SELECT id FROM "Group" WHERE name='Brand team' AND "personalOwnerId" IS NULL`);

// ═════════════════════════ PROJECTS (admin = Jamie, personal workspace) ═════════════════════════
const a = await newPage();
await login(a, JAMIE);

await step(
  'projects list: sections, Active/Archived/All counts from PostgreSQL, "No tasks yet" empty section',
  async () => {
    await go(a, '/projects');
    await waitSel(a, '[data-testid=project-section]');
    const active = sql(`SELECT count(*) FROM "Project" WHERE "groupId"=${WS} AND status='ACTIVE'`);
    const archived = sql(
      `SELECT count(*) FROM "Project" WHERE "groupId"=${WS} AND status='ARCHIVED'`,
    );
    const filters = await text(a, '[data-testid=project-filters]');
    assert(
      filters.includes(`Active · ${active}`) &&
        filters.includes(`Archived · ${archived}`) &&
        filters.includes(`All · ${Number(active) + Number(archived)}`),
      `chips: ${filters}`,
    );
    eq(
      String((await a.$$('[data-testid=project-section]')).length),
      active,
      'sections = active projects',
    );
    assert(
      (await text(a, 'body')).includes('No tasks yet. Add the first task from Project Details.'),
      'empty project message',
    );
    await a.screenshot({ path: `${OUT}/desktop-projects.png` });
  },
);
await step('projects list: Archived and All filters, search and sort via the URL', async () => {
  await clickText(a, '[data-testid=project-filters] label', 'Archived');
  await a.waitForFunction(() => location.search.includes('status=ARCHIVED'));
  await a.waitForFunction(
    () => document.querySelectorAll('[data-testid=project-section]').length === 1,
    { timeout: 6000 },
  );
  assert(
    (await text(a, '[data-testid=project-section]')).includes('Spring campaign'),
    'archived project',
  );
  await clickText(a, '[data-testid=project-filters] label', 'All');
  await a.waitForFunction(
    () => document.querySelectorAll('[data-testid=project-section]').length === 5,
    { timeout: 6000 },
  );
  await a.type('[data-testid=project-search]', 'content');
  await a.waitForFunction(
    () =>
      document.querySelectorAll('[data-testid=project-section]').length === 1 &&
      location.search.includes('q=content'),
    { timeout: 6000 },
  );
  await go(a, '/projects?sort=name');
  const names = await a.$$eval('[data-testid=project-link]', (l) => l.map((x) => x.textContent));
  eq(
    names,
    [...names].sort((x, y) => x.localeCompare(y)),
    'sorted by name',
  );
});

const NEW = `E2E project ${TS}`;
await step(
  'add project: client validation, then a duplicate name is rejected inline by the API',
  async () => {
    await go(a, '/projects/new');
    await waitSel(a, '[data-testid=project-form]');
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(() => document.body.innerText.includes('Enter a project name'), {
      timeout: 4000,
    });
    await setValue(a, 'input[placeholder="e.g. Website launch"]', 'brand REFRESH');
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(
      () => document.body.innerText.includes('This project name is already in use.'),
      { timeout: 6000 },
    );
    eq(
      sql(`SELECT count(*) FROM "Project" WHERE lower(name)='brand refresh' AND "groupId"=${WS}`),
      '1',
      'no duplicate stored',
    );
  },
);
await step(
  'add project: live preview, colour, success → saved in PostgreSQL + "Project added" notice',
  async () => {
    await setValue(a, 'input[placeholder="e.g. Website launch"]', NEW);
    await setValue(a, 'textarea', 'Created by the e2e check');
    await a.evaluate(() => document.querySelector('input[name=project-color][value=MINT]').click());
    assert(
      (await text(a, '[data-testid=project-preview]')).includes(NEW),
      'preview shows the name',
    );
    await a.screenshot({ path: `${OUT}/desktop-add-project.png` });
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(() => location.pathname === '/projects', { timeout: 8000 });
    await a.waitForFunction(
      (n) =>
        document.body.innerText.includes('Project added') && document.body.innerText.includes(n),
      { timeout: 5000 },
      NEW,
    );
    eq(
      sql(
        `SELECT color||'|'||status||'|'||description FROM "Project" WHERE name='${NEW}' AND "groupId"=${WS}`,
      ),
      'MINT|ACTIVE|Created by the e2e check',
      'DB row',
    );
  },
);

let pid;
await step(
  'project details: progress, metadata, categories and completed section match PostgreSQL',
  async () => {
    pid = sql(`SELECT id FROM "Project" WHERE name='Brand refresh' AND "groupId"=${WS}`);
    await go(a, `/projects/${pid}`);
    await waitSel(a, '[data-testid=project-progress]');
    const total = sql(
      `SELECT count(*) FROM "Task" WHERE "projectId"='${pid}' AND "deletedAt" IS NULL`,
    );
    const done = sql(
      `SELECT count(*) FROM "Task" WHERE "projectId"='${pid}' AND "deletedAt" IS NULL AND status='DONE'`,
    );
    assert(
      (await text(a, '[data-testid=project-progress]')).includes(
        `${done} of ${total} tasks complete`,
      ),
      `progress: ${await text(a, '[data-testid=project-progress]')}`,
    );
    assert(
      (await text(a, '[data-testid=project-meta]')).includes('Active') &&
        (await text(a, '[data-testid=project-meta]')).includes('Created'),
      'metadata',
    );
    const cats = await a.$$eval('[data-testid=project-category]', (s) =>
      s.map((x) => x.textContent),
    );
    assert(
      cats.some((c) => c.includes('Design exploration')) &&
        cats.some((c) => c.includes('Launch preparation')),
      `categories: ${cats.map((c) => c.slice(0, 30))}`,
    );
    assert(await exists(a, '[data-testid=project-completed]'), 'completed section');
    await a.screenshot({ path: `${OUT}/desktop-project-detail.png` });
  },
);
await step(
  'project details: open a task (panel), add a task to this project (project preselected) → persisted',
  async () => {
    await (await a.$('[data-testid=project-category] button[aria-label^="Open"]')).click();
    await waitSel(a, '[data-testid=task-detail]');
    await a.click('[data-testid=add-task]');
    await a.waitForFunction(() => location.pathname === '/tasks/new');
    await waitSel(a, '[data-testid=form-submit]');
    const sel = await a.$$eval('form select', (s) =>
      s.map((x) => x.selectedOptions[0].textContent),
    );
    assert(sel.includes('Brand refresh'), `project preselected: ${sel}`);
    await setValue(a, 'input[placeholder="Task title"]', `Project task ${TS}`);
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(
      (id) => location.pathname === `/projects/${id}`,
      { timeout: 8000 },
      pid,
    );
    eq(
      await pollSql(
        `SELECT count(*) FROM "Task" WHERE title='Project task ${TS}' AND "projectId"='${pid}'`,
        '1',
      ),
      '1',
      'task in project',
    );
  },
);
await step(
  'edit project: change name/colour, archive → DB; archived project leaves the Active list',
  async () => {
    const id = sql(`SELECT id FROM "Project" WHERE name='${NEW}'`);
    await go(a, `/projects/${id}/edit`);
    await waitSel(a, '[data-testid=project-form]');
    assert(
      (await a.$eval('input[placeholder="e.g. Website launch"]', (e) => e.value)) === NEW,
      'prefilled',
    );
    await setValue(a, 'input[placeholder="e.g. Website launch"]', `${NEW} v2`);
    await a.evaluate(() => document.querySelector('input[name=project-color][value=CYAN]').click());
    await (await a.$$('form select'))[1].select('ARCHIVED');
    await a.screenshot({ path: `${OUT}/desktop-edit-project.png` });
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(
      () => location.pathname.startsWith('/projects') && !location.pathname.endsWith('/edit'),
      { timeout: 8000 },
    );
    eq(
      await pollSql(
        `SELECT name||'|'||color||'|'||status FROM "Project" WHERE id='${id}'`,
        `${NEW} v2|CYAN|ARCHIVED`,
      ),
      `${NEW} v2|CYAN|ARCHIVED`,
      'DB row',
    );
    await go(a, '/projects');
    assert(!(await text(a, 'body')).includes(`${NEW} v2`), 'archived project hidden from Active');
  },
);
await step(
  'edit project: unsaved-changes guard; delete shows where tasks go, then tasks move to the Inbox',
  async () => {
    const tmp = await (await a.evaluateHandle(() => 0)).jsonValue();
    void tmp;
    const r = await post(a, '/projects', { name: `Doomed ${TS}` });
    const id = r.body.id;
    const t1 = await post(a, '/tasks', { title: `Doomed task ${TS}`, projectId: id });
    assert(r.status === 201 && t1.status === 201, 'setup');
    await go(a, `/projects/${id}/edit`);
    await waitSel(a, '[data-testid=project-form]');
    await setValue(a, 'input[placeholder="e.g. Website launch"]', 'changed');
    await a.click('[data-testid=form-cancel]');
    await a.waitForFunction(
      () => document.querySelector('dialog[open]')?.textContent?.includes('Discard your changes?'),
      { timeout: 4000 },
    );
    await clickText(a, 'dialog[open] button', 'Keep editing');
    await a.click('[data-testid=project-delete]');
    await a.waitForFunction(
      () => document.querySelector('dialog[open]')?.textContent?.includes('move to your Inbox'),
      { timeout: 4000 },
    );
    assert(
      (await a.evaluate(() => document.activeElement?.textContent)) === 'Cancel',
      'focus starts on Cancel',
    );
    await a.click('[data-testid=confirm-delete-project]');
    await a.waitForFunction(() => location.pathname === '/projects', { timeout: 8000 });
    await a.waitForFunction(() => document.body.innerText.includes('Project deleted'), {
      timeout: 5000,
    });
    eq(sql(`SELECT count(*) FROM "Project" WHERE id='${id}'`), '0', 'project gone');
    eq(
      sql(
        `SELECT ("projectId" IS NULL)::text||'|'||("deletedAt" IS NULL)::text FROM "Task" WHERE title='Doomed task ${TS}'`,
      ),
      'true|true',
      'task kept, now in Inbox',
    );
  },
);

// ═════════════════════════ GROUPS: admin flows ═════════════════════════
const GNAME = `E2E group ${TS}`;
await step(
  'groups (admin): workspace shows group card, members, projects, assigned tasks from PostgreSQL',
  async () => {
    await go(a, '/groups');
    await waitSel(a, '[data-testid=group-workspace]');
    assert((await text(a, '[data-testid=group-name]')) === 'Brand team', 'first group selected');
    const members = sql(`SELECT count(*) FROM "GroupMember" WHERE "groupId"='${TEAM}'`);
    eq((await a.$$('[data-testid=member-row]')).length, Number(members), 'member rows');
    assert(
      (await text(a, '[data-testid=member-count]')).includes(`${members} total`),
      'member count',
    );
    assert(
      (await exists(a, '[data-testid=add-group-task]')) &&
        (await exists(a, '[data-testid=invite-members]')),
      'admin controls present',
    );
    assert(
      await exists(a, '[data-testid=group-tasks] [data-testid=task-row]'),
      'group tasks listed',
    );
    await a.screenshot({ path: `${OUT}/desktop-group-admin.png` });
  },
);
await step('create group: validation, then created (creator is ADMIN) and opened', async () => {
  await a.click('[data-testid=create-group]');
  await a.waitForFunction(() => location.pathname === '/groups/new');
  await waitSel(a, '[data-testid=group-form]');
  await a.click('[data-testid=form-submit]');
  await a.waitForFunction(() => document.body.innerText.includes('Enter a group name'), {
    timeout: 4000,
  });
  assert((await text(a, '[data-testid=admin-note]')).includes('Admin'), 'admin note');
  await a.screenshot({ path: `${OUT}/desktop-create-group.png` });
  await setValue(a, 'input[placeholder="e.g. Brand team"]', GNAME);
  await setValue(a, 'textarea', 'Made by the e2e check');
  await a.click('[data-testid=form-submit]');
  await a.waitForFunction(() => /^\/groups\/[0-9a-f-]{36}$/.test(location.pathname), {
    timeout: 8000,
  });
  eq(
    sql(
      `SELECT m.role||'|'||g.description FROM "Group" g JOIN "GroupMember" m ON m."groupId"=g.id WHERE g.name='${GNAME}'`,
    ),
    'ADMIN|Made by the e2e check',
    'DB group + admin membership',
  );
});
const GID = () => sql(`SELECT id FROM "Group" WHERE name='${GNAME}'`);

await step(
  'invite members: invalid email → error; invite by email → pending in PostgreSQL; success alert; list shows it',
  async () => {
    await go(a, `/groups/${GID()}/invite`);
    await waitSel(a, '[data-testid=invite-form]');
    await setValue(a, 'input[type=email]', 'not-an-email');
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(() => document.body.innerText.includes('Enter a valid email address'), {
      timeout: 4000,
    });
    await setValue(a, 'input[type=email]', `invitee.${TS}@example.com`);
    await a.evaluate(() => document.querySelector('input[name=invite-role][value=ADMIN]').click());
    await a.screenshot({ path: `${OUT}/desktop-invite.png` });
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction(() => document.body.innerText.includes('Invitation sent'), {
      timeout: 6000,
    });
    eq(
      await pollSql(
        `SELECT status||'|'||role FROM "GroupInvitation" WHERE email='invitee.${TS}@example.com'`,
        'PENDING|ADMIN',
      ),
      'PENDING|ADMIN',
      'DB invitation',
    );
    await a.waitForFunction(
      () =>
        document
          .querySelector('[data-testid=pending-invitations]')
          ?.textContent?.includes('invitee.'),
      { timeout: 5000 },
    );
  },
);
await step(
  'invite members: an existing member is rejected (ALREADY_MEMBER); cancelling removes the pending invitation',
  async () => {
    await post(a, `/groups/${TEAM}/invitations`, { email: MAYA }).then((r) =>
      assert(r.body.code === 'ALREADY_MEMBER', 'api rule'),
    );
    await a.click('[data-testid=pending-invitations] button[aria-label^="Cancel invitation"]');
    eq(
      await pollSql(
        `SELECT status FROM "GroupInvitation" WHERE email='invitee.${TS}@example.com'`,
        'REVOKED',
      ),
      'REVOKED',
      'revoked in DB',
    );
  },
);

// invitation acceptance: Sam (link) and Alex (in-app card)
await step(
  'invitation: invitee opens the emailed link, accepts, and is a member in PostgreSQL',
  async () => {
    const s = await userPage();
    const reg = await (async () => {
      await go(s, '/login');
      return post(s, '/auth/register', {
        name: 'Sam Patel',
        email: 'sam.patel@seed.wysp.test',
        password: PASSWORD,
      });
    })();
    assert(reg.status === 201, `register sam ${reg.status}`);
    await go(s, '/invitations/seed-invite-token-sam.patel');
    await waitSel(s, '[data-testid=invitation-card]');
    assert((await text(s, 'body')).includes('Join Brand team'), 'card names the group');
    await s.click('[data-testid=accept-by-link]');
    await s.waitForFunction(() => /^\/groups\/[0-9a-f-]{36}$/.test(location.pathname), {
      timeout: 8000,
    });
    eq(
      await pollSql(
        `SELECT role FROM "GroupMember" WHERE "groupId"='${TEAM}' AND "userId"=(SELECT id FROM "User" WHERE email='sam.patel@seed.wysp.test')`,
        'MEMBER',
      ),
      'MEMBER',
      'membership',
    );
    eq(
      sql(`SELECT status FROM "GroupInvitation" WHERE email='sam.patel@seed.wysp.test'`),
      'ACCEPTED',
      'invitation accepted',
    );
    await s.close();
  },
);
await step(
  'invitation: a pending invitation shows on /groups and can be accepted in-app; wrong account is refused',
  async () => {
    const al = await userPage();
    await go(al, '/login');
    assert(
      (
        await post(al, '/auth/register', {
          name: 'Alex Rivera',
          email: 'alex.rivera@seed.wysp.test',
          password: PASSWORD,
        })
      ).status === 201,
      'register',
    );
    await go(al, '/groups');
    await waitSel(al, '[data-testid=my-invitation]');
    const other = await userPage();
    await login(other, MAYA);
    await go(other, '/invitations/seed-invite-token-alex.rivera');
    await waitSel(other, '[data-testid=error-state]');
    assert(
      (await text(other, '[data-testid=error-state]')).includes('different email'),
      'wrong account explained',
    );
    await other.close();
    await al.click('[data-testid=accept-invitation]');
    await al.waitForFunction(() => /^\/groups\/[0-9a-f-]{36}$/.test(location.pathname), {
      timeout: 8000,
    });
    eq(
      await pollSql(`SELECT count(*) FROM "GroupMember" WHERE "groupId"='${TEAM}'`, '4'),
      '4',
      'now 4 members',
    );
    await al.close();
  },
);

await step(
  'roles: admin promotes then demotes a member; removing assigns tasks to nobody',
  async () => {
    await go(a, '/groups');
    await waitSel(a, '[data-testid=group-workspace]');
    const mayaId = uid(MAYA);
    const row = `[data-user-id="${mayaId}"]`;
    await a.click(`${row} button[aria-label^="Manage"]`);
    await clickText(a, '[role=menuitem]', 'Make admin');
    eq(
      await pollSql(
        `SELECT role FROM "GroupMember" WHERE "groupId"='${TEAM}' AND "userId"='${mayaId}'`,
        'ADMIN',
      ),
      'ADMIN',
      'promoted',
    );
    await a.waitForFunction(
      (r) =>
        document.querySelector(`${r} [data-testid=member-role]`)?.textContent?.startsWith('Admin'),
      {},
      row,
    );
    await a.click(`${row} button[aria-label^="Manage"]`);
    await clickText(a, '[role=menuitem]', 'Make member');
    eq(
      await pollSql(
        `SELECT role FROM "GroupMember" WHERE "groupId"='${TEAM}' AND "userId"='${mayaId}'`,
        'MEMBER',
      ),
      'MEMBER',
      'demoted',
    );
  },
);
await step(
  'group task: admin creates a task assigned to a member (assignee field) → persisted',
  async () => {
    await go(a, `/tasks/new?groupId=${TEAM}&from=${encodeURIComponent('/groups/' + TEAM)}`);
    await waitSel(a, '[data-testid=form-submit]');
    const labels = await a.$$eval('form label', (l) => l.map((x) => x.textContent));
    assert(
      labels.some((l) => l?.startsWith('Assignee')),
      'assignee field for admins',
    );
    await setValue(a, 'input[placeholder="Task title"]', `Group task ${TS}`);
    const selects = await a.$$('form select');
    await selects[3].select(uid(MAYA));
    await a.click('[data-testid=form-submit]');
    await a.waitForFunction((g) => location.pathname === `/groups/${g}`, { timeout: 8000 }, TEAM);
    eq(
      await pollSql(
        `SELECT ("assigneeId"='${uid(MAYA)}')::text||'|'||("groupId"='${TEAM}')::text FROM "Task" WHERE title='Group task ${TS}'`,
        'true|true',
      ),
      'true|true',
      'assigned group task',
    );
  },
);

// ═════════════════════════ GROUPS: member view (Maya) ═════════════════════════
const m = await userPage();
await login(m, MAYA);
await step(
  'member view: permissions callout, no admin controls, assigned-to-you list',
  async () => {
    await go(m, `/groups/${TEAM}`);
    await waitSel(m, '[data-testid=group-workspace]');
    assert((await text(m, 'body')).includes('Member permissions'), 'callout');
    for (const sel of [
      '[data-testid=add-group-task]',
      '[data-testid=invite-members]',
      '[data-testid=add-group-project]',
      '[data-testid=member-row] button[aria-label^="Manage"]',
    ])
      assert(!(await exists(m, sel)), `member must not see ${sel}`);
    assert(
      await exists(m, '[data-testid=assigned-to-you] [data-testid=task-row]'),
      'assigned-to-you list',
    );
    await m.screenshot({ path: `${OUT}/desktop-group-member.png` });
  },
);
await step(
  'member: updates the status of an assigned task (persists); cannot edit it; detail is read-only',
  async () => {
    const tid = sql(`SELECT id FROM "Task" WHERE title='Group task ${TS}'`);
    const picked = await m.evaluate((title) => {
      const group = [...document.querySelectorAll('[role=radiogroup]')].find(
        (g) => g.getAttribute('aria-label') === `Status of ${title}`,
      );
      const label = [...(group?.querySelectorAll('label') ?? [])].find((l) =>
        l.textContent?.includes('In Progress'),
      );
      label?.click();
      return !!label;
    }, `Group task ${TS}`);
    assert(picked, 'status control for the assigned task');
    eq(
      await pollSql(`SELECT status FROM "Task" WHERE id='${tid}'`, 'IN_PROGRESS'),
      'IN_PROGRESS',
      'status persisted',
    );
    await m.click(`[data-task-id="${tid}"] button[aria-label^="Open"]`);
    await waitSel(m, 'dialog[open] [data-testid=task-detail]');
    const detail = await text(m, 'dialog[open] [data-testid=task-detail]');
    assert(
      !detail.includes('Delete') && detail.includes('assigned to you'),
      'read-only detail for members',
    );
    await m.keyboard.press('Escape');
    const r = await post(m, '/tasks', { title: 'nope', groupId: TEAM });
    eq(r.status, 403, 'API refuses member task creation');
  },
);
await step(
  'member: leave group → confirm → membership removed, assigned tasks unassigned',
  async () => {
    await m.click('[data-testid=leave-group]');
    await m.waitForFunction(
      () => document.querySelector('dialog[open]')?.textContent?.includes('Leave this group?'),
      { timeout: 4000 },
    );
    await m.click('[data-testid=confirm-leave]');
    await m.waitForFunction(() => location.pathname === '/groups', { timeout: 8000 });
    eq(
      await pollSql(
        `SELECT count(*) FROM "GroupMember" WHERE "groupId"='${TEAM}' AND "userId"='${uid(MAYA)}'`,
        '0',
      ),
      '0',
      'left',
    );
    eq(
      sql(`SELECT ("assigneeId" IS NULL)::text FROM "Task" WHERE title='Group task ${TS}'`),
      'true',
      'task unassigned',
    );
  },
);
await step('admin: removes a member through the confirm dialog; deletes a group', async () => {
  const sam = uid('sam.patel@seed.wysp.test');
  await go(a, `/groups/${TEAM}`);
  await waitSel(a, `[data-user-id="${sam}"]`);
  await a.click(`[data-user-id="${sam}"] button[aria-label^="Manage"]`);
  await clickText(a, '[role=menuitem]', 'Remove from group');
  await a.waitForFunction(
    () => document.querySelector('dialog[open]')?.textContent?.includes('Remove this member?'),
    { timeout: 4000 },
  );
  await a.click('[data-testid=confirm-remove-member]');
  eq(
    await pollSql(
      `SELECT count(*) FROM "GroupMember" WHERE "groupId"='${TEAM}' AND "userId"='${sam}'`,
      '0',
    ),
    '0',
    'removed',
  );
  const gid = GID();
  await go(a, `/groups/${gid}`);
  await waitSel(a, '[data-testid=group-card]');
  await a.click('[data-testid=group-card] button[aria-label="Group actions"]');
  await clickText(a, '[role=menuitem]', 'Delete group');
  await a.click('[data-testid=confirm-delete-group]');
  await a.waitForFunction(() => location.pathname === '/groups', { timeout: 8000 });
  eq(await pollSql(`SELECT count(*) FROM "Group" WHERE id='${gid}'`, '0'), '0', 'group deleted');
});
await step('groups: no console errors for admin and member', async () => {
  assert(
    a.errors.length === 0 && m.errors.length === 0,
    [...a.errors, ...m.errors].slice(0, 2).join(' | '),
  );
});
await a.close();
await m.close();

// ═════════════════════════ responsive ═════════════════════════
const PROJ = sql(`SELECT id FROM "Project" WHERE name='Brand refresh' AND "groupId"=${WS}`);
const GID2 = sql(`SELECT id FROM "Group" WHERE name='Brand team'`);
const routes = [
  '/projects',
  `/projects/${PROJ}`,
  '/projects/new',
  `/projects/${PROJ}/edit`,
  '/groups',
  `/groups/${GID2}`,
  '/groups/new',
  `/groups/${GID2}/invite`,
];
for (const vp of [
  { name: 'tablet', w: 820, h: 1180, mob: false },
  { name: 'mobile', w: 390, h: 844, mob: true },
]) {
  const p = await newPage(vp.w, vp.h, vp.mob);
  await login(p, JAMIE);
  for (const route of routes) {
    await step(
      `${vp.name} ${route.replace(/[0-9a-f-]{36}/g, ':id')}: renders, no horizontal overflow`,
      async () => {
        await go(p, route);
        await sleep(400);
        const overflow = await p.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        assert(overflow <= 0, `overflow ${overflow}px`);
        const immersive = /\/(new|edit|invite)$/.test(route);
        if (vp.mob)
          assert(
            (await exists(p, 'nav[aria-label=Primary].fixed')) === !immersive,
            immersive ? 'bottom nav must be hidden on forms' : 'bottom nav expected',
          );
        await p.screenshot({
          path: `${OUT}/${vp.name}${route.replace(/[0-9a-f-]{36}/g, 'ID').replace(/\//g, '-')}.png`,
          fullPage: immersive,
        });
      },
    );
  }
  if (vp.mob) {
    await step(
      'mobile: form actions are a sticky 44px bar (Add project, Create group, Send invitation)',
      async () => {
        for (const r of ['/projects/new', '/groups/new', `/groups/${GID2}/invite`]) {
          await go(p, r);
          const h = await p.$eval('[data-testid=form-submit]', (b) =>
            Math.round(b.getBoundingClientRect().height),
          );
          eq(h, 44, `${r} submit height`);
        }
      },
    );
    await step('mobile: add a project end to end through the form', async () => {
      await go(p, '/projects/new');
      await setValue(p, 'input[placeholder="e.g. Website launch"]', `Mobile project ${TS}`);
      await p.click('[data-testid=form-submit]');
      await p.waitForFunction(() => location.pathname === '/projects', { timeout: 8000 });
      eq(sql(`SELECT count(*) FROM "Project" WHERE name='Mobile project ${TS}'`), '1', 'persisted');
    });
    await step('mobile: send an invitation through the form', async () => {
      await go(p, `/groups/${GID2}/invite`);
      await setValue(p, 'input[type=email]', `mobile.${TS}@example.com`);
      await p.click('[data-testid=form-submit]');
      await p.waitForFunction(() => document.body.innerText.includes('Invitation sent'), {
        timeout: 6000,
      });
      eq(
        sql(`SELECT status FROM "GroupInvitation" WHERE email='mobile.${TS}@example.com'`),
        'PENDING',
        'persisted',
      );
    });
  }
  await step(`${vp.name}: no console errors`, async () =>
    assert(p.errors.length === 0, p.errors.slice(0, 2).join(' | ')),
  );
  await p.close();
}

sql(`DELETE FROM "Project" WHERE name LIKE '%${TS}%'`);
await browser.close();
for (const b of extra) await b.close().catch(() => {});
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
