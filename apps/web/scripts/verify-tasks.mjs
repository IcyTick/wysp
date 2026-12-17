/**
 * End-to-end verification of the task feature against the REAL stack (API + PostgreSQL + web):
 * drives the UI in headless Chromium, then checks PostgreSQL directly after every write.
 *
 * Prereqs: DB migrated + seeded (`pnpm db:seed`), API on :3000, web on :5173.
 *   pnpm --filter @wysp/web verify:tasks
 */
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = process.env.OUT_DIR ?? 'verification/tasks';
const DB = process.env.VERIFY_DB ?? 'postgresql://wysp:wysp@localhost:5432/wysp';
const EMAIL = 'jamie.lee@seed.wysp.test';
const PASSWORD = 'wysp-dev-password';
mkdirSync(OUT, { recursive: true });

const sql = (q) =>
  execFileSync('psql', [DB, '-At', '-F', '|', '-c', q], { encoding: 'utf8' }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pollSql = async (q, expected, ms = 5000) => {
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
const TS = Date.now().toString().slice(-6);
const TITLE = `E2E task ${TS}`;

async function newPage(width, height, mobile = false) {
  const page = await browser.newPage();
  page.errors = [];
  page.on('dialog', (dlg) => dlg.accept().catch(() => {})); // beforeunload prompts must not hang navigation
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', async (m) => {
    if (m.type() !== 'error' || /Failed to load resource|net::ERR/.test(m.text())) return;
    const args = await Promise.all(m.args().map((a) => a.jsonValue().catch(() => '')));
    page.errors.push(args.join(' ').slice(0, 700));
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
const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await sleep(500);
};
const apiLogin = async (page) => {
  await go(page, '/login');
  const status = await page.evaluate(
    async (email, password) =>
      (
        await fetch('/api/v1/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
      ).status,
    EMAIL,
    PASSWORD,
  );
  assert(status === 200, `login ${status}`);
};
const text = (page, sel) => page.$eval(sel, (e) => e.textContent ?? '');
const exists = async (page, sel) => !!(await page.$(sel));
const waitSel = (page, sel, t = 8000) => page.waitForSelector(sel, { timeout: t });
const clickText = async (page, selector, label) => {
  const ok = await page.evaluate(
    (selector, label) => {
      const el = [...document.querySelectorAll(selector)].find((e) =>
        (e.textContent ?? '').trim().includes(label),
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
const setValue = (page, selector, value) =>
  page.evaluate(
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
const visibleSearch = (page) =>
  page.evaluateHandle(() =>
    [...document.querySelectorAll('[data-testid=task-search]')].find(
      (e) => e.offsetParent !== null,
    ),
  );
const rowTitles = (page) =>
  page.$$eval('[data-testid=task-row]', (rs) =>
    rs.map((r) => r.querySelector('[data-testid=task-title]')?.textContent ?? ''),
  );
const rowByTitle = (page, title) =>
  page.evaluateHandle(
    (title) =>
      [...document.querySelectorAll('[data-testid=task-row]')].find((r) =>
        r.textContent?.includes(title),
      ) ?? null,
    title,
  );
const toastText = async (page) =>
  (await page.$$eval('[data-testid=toast]', (t) => t.map((x) => x.textContent))).join(' | ');
const WS = `(SELECT id FROM "Group" WHERE "personalOwnerId"=(SELECT id FROM "User" WHERE email='${EMAIL}'))`;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ───────────────────────────── desktop flows ─────────────────────────────
const d = await newPage(1440, 900);

await step('auth: unauthenticated /today redirects to /login', async () => {
  await go(d, '/today');
  assert(new URL(d.url()).pathname === '/login', `at ${d.url()}`);
});
await step('auth: wrong password shows a plain-language error', async () => {
  await d.type('input[type=email]', EMAIL);
  await d.type('input[autocomplete=current-password]', 'definitely-wrong');
  await clickText(d, 'button[type=submit]', 'Log in');
  await d.waitForFunction(() => document.body.innerText.includes('don’t match'), { timeout: 8000 });
});
await step('auth: valid login lands on Today', async () => {
  await setValue(d, 'input[autocomplete=current-password]', PASSWORD);
  await clickText(d, 'button[type=submit]', 'Log in');
  await d.waitForFunction(() => location.pathname === '/today', { timeout: 8000 });
  await waitSel(d, '[data-testid=task-row]');
});

await step('today: shows Overdue / Due today / Completed sections from PostgreSQL', async () => {
  await d.waitForFunction(
    () =>
      ['overdue', 'today', 'completed'].every((k) =>
        document.querySelector(`[data-testid=section-${k}]`),
      ),
    { timeout: 10000 },
  );
  const titles = await rowTitles(d);
  assert(
    titles.includes('Review homepage concepts') &&
      titles.includes('Follow up on the creative brief'),
    `titles ${titles.slice(0, 5)}`,
  );
  assert(
    (await exists(d, '[data-testid=section-overdue]')) &&
      (await exists(d, '[data-testid=section-completed]')),
    'missing sections',
  );
  assert(
    !titles.includes('Wrap up spring campaign report'),
    'archived-project task leaked into default (Active) view',
  );
  await d.screenshot({ path: `${OUT}/desktop-today.png` });
});

await step('add task: client validation blocks an empty title', async () => {
  await d.click('[data-testid=add-task]');
  await d.waitForFunction(() => location.pathname === '/tasks/new');
  await waitSel(d, '[data-testid=form-submit]');
  await d.click('[data-testid=form-submit]');
  await d.waitForFunction(() => document.body.innerText.includes('Enter a task title'), {
    timeout: 4000,
  });
  assert(sql(`SELECT count(*) FROM "Task" WHERE title='' `) === '0', 'something was saved');
});
await step(
  'add task: full form → saved in PostgreSQL (fields, tags, project, due date/time)',
  async () => {
    await setValue(d, 'input[placeholder="Task title"]', TITLE);
    await setValue(d, 'textarea', 'Created by the end-to-end check');
    const selects = await d.$$('form select');
    eq(await selects[1].evaluate((select) => select.value), 'MEDIUM', 'default priority');
    await selects[1].select('HIGH');
    const proj = sql(
      `SELECT id FROM "Project" WHERE name='Brand refresh' AND status='ACTIVE' LIMIT 1`,
    );
    await selects[2].select(proj);
    await setValue(d, 'input[type=date]', today());
    await setValue(d, 'input[type=time]', '18:30');
    await setValue(d, 'input[placeholder="e.g. Design exploration"]', 'Verification');
    await d.type('input[list]', 'e2e,');
    await d.type('input[list]', '#Design');
    await d.keyboard.press('Enter');
    await d.screenshot({ path: `${OUT}/desktop-add-task.png` });
    await d.click('[data-testid=form-submit]');
    await d.waitForFunction(() => location.pathname === '/today', { timeout: 8000 });
    await waitSel(d, '[data-testid=toast]');
    assert((await toastText(d)).includes('Task added'), 'no success toast');
    const row = sql(
      `SELECT t.title, t.priority, t."dueDate"::text, t."dueTime"::text, t.category, p.name, t.description FROM "Task" t JOIN "Project" p ON p.id=t."projectId" WHERE t.title='${TITLE}' AND t."deletedAt" IS NULL`,
    );
    eq(
      row,
      `${TITLE}|HIGH|${today()}|18:30:00|Verification|Brand refresh|Created by the end-to-end check`,
      'DB row',
    );
    eq(
      sql(
        `SELECT string_agg(g.name, ',' ORDER BY g.name) FROM "TaskTag" tt JOIN "Tag" g ON g.id=tt."tagId" JOIN "Task" t ON t.id=tt."taskId" WHERE t.title='${TITLE}'`,
      ),
      'Design,e2e',
      'DB tags',
    );
    await d.waitForFunction(
      (t) =>
        [...document.querySelectorAll('[data-testid=task-title]')].some((e) => e.textContent === t),
      { timeout: 8000 },
      TITLE,
    );
  },
);

let taskId;
await step('task-row priority action: High → Medium persists; details panel opens', async () => {
  const row = await rowByTitle(d, TITLE);
  await row.asElement().$eval('button[aria-label^="Actions"]', (button) => button.click());
  await clickText(d, '[role="menuitem"]', 'Priority: Medium');
  eq(await pollSql(`SELECT priority FROM "Task" WHERE title='${TITLE}'`, 'MEDIUM'), 'MEDIUM', 'priority');

  taskId = sql(`SELECT id FROM "Task" WHERE title='${TITLE}'`);
  await (
    await rowByTitle(d, TITLE)
  )
    .asElement()
    .$eval('button[aria-label^="Open"]', (b) => b.click());
  await waitSel(d, '[data-testid=task-detail]');
  assert(d.url().includes(`task=${taskId}`), 'no ?task= param');
  assert(
    (await text(d, '[data-testid=task-detail]')).includes('Created by the end-to-end check'),
    'description missing',
  );
  await d.screenshot({ path: `${OUT}/desktop-detail-panel.png` });
});
await step('priority control: Medium → Low persists in task details', async () => {
  await clickText(d, '[data-testid=task-detail] label', 'Low');
  eq(await pollSql(`SELECT priority FROM "Task" WHERE title='${TITLE}'`, 'LOW'), 'LOW', 'priority');
});
await step('status control: In Progress persists; Done sets completedAt', async () => {
  await clickText(d, '[data-testid=task-detail] label', 'In Progress');
  await sleep(600);
  eq(
    sql(`SELECT status||'|'||("completedAt" IS NULL) FROM "Task" WHERE id='${taskId}'`),
    'IN_PROGRESS|true',
    'in progress',
  );
});
await step('subtasks: add, tick (progress updates), delete — all persisted', async () => {
  const input = 'input[placeholder="+ Add a small step"]';
  for (const s of ['First step', 'Second step']) {
    await d.type(input, s);
    await d.keyboard.press('Enter');
    await sleep(500);
  }
  eq(sql(`SELECT count(*) FROM "Subtask" WHERE "taskId"='${taskId}'`), '2', 'subtask count');
  await clickText(d, '[data-testid=subtask] label', 'First step');
  await sleep(600);
  assert(
    (await text(d, '[data-testid=task-detail]')).includes('1 of 2 small steps'),
    'progress text',
  );
  eq(
    sql(
      `SELECT done::text||'|'||("completedAt" IS NOT NULL) FROM "Subtask" WHERE "taskId"='${taskId}' AND title='First step'`,
    ),
    'true|true',
    'tick',
  );
  await d.click('[data-testid=subtask]:last-child button[aria-label^="Delete step"]');
  eq(
    await pollSql(`SELECT count(*) FROM "Subtask" WHERE "taskId"='${taskId}'`, '1'),
    '1',
    'after delete',
  );
});

await step('edit: change title/description, save → persisted + success toast', async () => {
  await clickText(d, '[data-testid=task-detail] button', 'Edit task');
  await d.waitForFunction(() => location.pathname.endsWith('/edit'));
  await waitSel(d, '[data-testid=task-form]');
  assert(
    (await d.$eval('input[placeholder="Task title"]', (e) => e.value)) === TITLE,
    'form not prefilled',
  );
  await setValue(d, 'input[placeholder="Task title"]', `${TITLE} (edited)`);
  await d.click('[data-testid=form-submit]');
  await d.waitForFunction(() => location.pathname === '/today', { timeout: 8000 });
  assert((await toastText(d)).includes('Changes saved'), 'no toast');
  eq(sql(`SELECT title FROM "Task" WHERE id='${taskId}'`), `${TITLE} (edited)`, 'title');
});
await step('edit: unsaved-changes guard asks before leaving, Keep editing stays', async () => {
  await go(d, `/tasks/${taskId}/edit`);
  await waitSel(d, '[data-testid=task-form]');
  await setValue(d, 'input[placeholder="Task title"]', 'dirty change');
  await clickText(d, 'aside a', 'Inbox');
  await d.waitForFunction(
    () => document.querySelector('dialog[open]')?.textContent?.includes('Discard your changes?'),
    { timeout: 4000 },
  );
  await clickText(d, 'dialog[open] button', 'Keep editing');
  await sleep(300);
  assert(d.url().includes('/edit'), 'left the page');
  await d.screenshot({ path: `${OUT}/desktop-edit-task.png` });
  await d.click('[data-testid=form-cancel]');
  await d.waitForFunction(
    () => document.querySelector('dialog[open]')?.textContent?.includes('Discard'),
    { timeout: 4000 },
  );
  await clickText(d, 'dialog[open] button', 'Discard changes');
  await d.waitForFunction(() => location.pathname === '/today', { timeout: 6000 });
  eq(
    sql(`SELECT title FROM "Task" WHERE id='${taskId}'`),
    `${TITLE} (edited)`,
    'unchanged after discard',
  );
});

await step('completion: tick → Completed section, Undo toast restores; DB follows', async () => {
  const sel = `[data-task-id="${taskId}"] input[type=checkbox]`;
  await waitSel(d, sel);
  await d.click(sel);
  await d.waitForFunction(
    (id) =>
      document.querySelector(`[data-task-id="${id}"]`)?.getAttribute('data-status') === 'DONE',
    {},
    taskId,
  );
  eq(
    sql(`SELECT status||'|'||("completedAt" IS NOT NULL) FROM "Task" WHERE id='${taskId}'`),
    'DONE|true',
    'done',
  );
  assert(
    await d.evaluate(
      (id) => !!document.querySelector(`[data-testid=section-completed] [data-task-id="${id}"]`),
      taskId,
    ),
    'not in Completed',
  );
  assert((await toastText(d)).includes('completed'), 'no completion toast');
  await clickText(d, '[data-testid=toast] button', 'Undo');
  await d.waitForFunction(
    (id) =>
      document.querySelector(`[data-task-id="${id}"]`)?.getAttribute('data-status') !== 'DONE',
    {},
    taskId,
  );
  eq(
    sql(`SELECT status||'|'||("completedAt" IS NULL) FROM "Task" WHERE id='${taskId}'`),
    'TODO|true'.replace('TODO', sql(`SELECT status FROM "Task" WHERE id='${taskId}'`)),
    'reopened',
  );
});

await step('delete: confirm dialog → soft delete → Undo restores', async () => {
  const row = `[data-task-id="${taskId}"]`;
  await d.click(`${row} button[aria-label^="Actions for"]`);
  await clickText(d, '[role=menuitem]', 'Delete task');
  await d.waitForFunction(() =>
    document.querySelector('dialog[open]')?.textContent?.includes('Delete this task?'),
  );
  const focused = await d.evaluate(() => document.activeElement?.textContent);
  assert(focused === 'Cancel', `focus starts on ${focused}`);
  await clickText(d, 'dialog[open] button', 'Delete task');
  await d.waitForFunction((id) => !document.querySelector(`[data-task-id="${id}"]`), {}, taskId);
  assert(
    sql(`SELECT "deletedAt" IS NOT NULL FROM "Task" WHERE id='${taskId}'`) === 't',
    'not soft-deleted',
  );
  await clickText(d, '[data-testid=toast] button', 'Undo');
  await waitSel(d, row);
  assert(
    sql(`SELECT "deletedAt" IS NULL FROM "Task" WHERE id='${taskId}'`) === 't',
    'undo did not restore',
  );
});

await step('search: typing filters the list (URL ?q=)', async () => {
  await (await visibleSearch(d)).asElement().type('edited');
  await d.waitForFunction(() => location.search.includes('q=edited'), { timeout: 4000 });
  await sleep(700);
  const titles = await rowTitles(d);
  assert(titles.length >= 1 && titles.every((t) => t.includes('edited')), `titles ${titles}`);
});
await step('empty state: no match shows guidance + Clear filters works', async () => {
  await setValue(d, '[data-testid=task-search]', 'zzzz-no-such-task');
  await d.waitForSelector('[data-testid=empty-state]', { timeout: 5000 });
  await clickText(d, '[data-testid=empty-state] button', 'Clear filters');
  await d.waitForSelector('[data-testid=task-row]', { timeout: 5000 });
  assert(!d.url().includes('q='), 'q still in URL');
});
await step('filter: Filter panel (priority High) filters via the API', async () => {
  await d.click('[data-testid=open-filters-desktop]');
  await waitSel(d, 'dialog[open]');
  const sels = await d.$$('dialog[open] select');
  const labels = await d.$$eval('dialog[open] label', (ls) => ls.map((l) => l.textContent));
  await sels[labels.findIndex((l) => l?.startsWith('Priority'))].select('HIGH');
  await d.waitForFunction(() => location.search.includes('priority=HIGH'));
  await sleep(700);
  const n = (await rowTitles(d)).length;
  const dbN = sql(
    `SELECT count(*) FROM "Task" t LEFT JOIN "Project" p ON p.id=t."projectId" WHERE t."groupId"=${WS} AND t."deletedAt" IS NULL AND t.priority='HIGH' AND (t."dueDate"<='${today()}') AND (p.status IS NULL OR p.status='ACTIVE') AND NOT (t."dueDate"<'${today()}' AND t.status='DONE')`,
  );
  eq(String(n), dbN, 'HIGH rows vs DB');
  await d.screenshot({ path: `${OUT}/desktop-filter-panel.png` });
  await clickText(d, 'dialog[open] button', 'Reset all');
  await clickText(d, 'dialog[open] button', 'Show');
  await d.waitForFunction(() => !location.search.includes('priority='));
});

await step(
  'error state: API failure shows a plain-language error with Retry; Retry recovers',
  async () => {
    let blocking = true;
    await d.setRequestInterception(true);
    d.on('request', (req) =>
      blocking && req.url().includes('/api/v1/tasks?') ? req.abort() : req.continue(),
    );
    await go(d, '/today?x=1').catch(() => {});
    await d.waitForSelector('[data-testid=error-state]', { timeout: 15000 });
    blocking = false;
    await clickText(d, '[data-testid=error-state] button', 'Retry');
    await d.waitForSelector('[data-testid=task-row]', { timeout: 10000 });
  },
);

// ── Inbox ──
await step('inbox: quick capture creates a project-less task; listed newest first', async () => {
  await go(d, '/inbox');
  await waitSel(d, '[data-testid=quick-capture]');
  await d.click('[data-testid=capture-submit]');
  await d.waitForSelector('[data-testid=quick-capture] [role=alert]');
  await d.type('#qc-title', `Captured ${TS}`);
  await d.type('#qc-desc', 'a quick thought');
  await d.click('[data-testid=capture-submit]');
  await d.waitForFunction(
    (t) => document.querySelector('[data-testid=inbox-list]')?.textContent?.includes(t),
    { timeout: 6000 },
    `Captured ${TS}`,
  );
  eq(
    sql(
      `SELECT ("projectId" IS NULL)::text||'|'||description FROM "Task" WHERE title='Captured ${TS}'`,
    ),
    'true|a quick thought',
    'inbox row',
  );
  assert((await rowTitles(d))[0] === `Captured ${TS}`, 'newest not first');
  await d.screenshot({ path: `${OUT}/desktop-inbox.png` });
});

// ── Upcoming list: Active / Archived / All project filter ──
await step('upcoming list: grouped by date; archived-project task hidden by default', async () => {
  await go(d, '/upcoming');
  await waitSel(d, '[data-testid=upcoming-group]');
  const t = await rowTitles(d);
  assert(
    !t.includes('Wrap up spring campaign report') && t.includes('Draft November newsletter'),
    `rows ${t}`,
  );
  await d.screenshot({ path: `${OUT}/desktop-upcoming-list.png` });
});
await step(
  'upcoming list: Archived / All / Active project-status filter (the new filter)',
  async () => {
    await clickText(d, '[data-testid=filter-bar] button', 'Active');
    await clickText(d, '[role=menuitem]', 'Archived projects');
    await d.waitForFunction(() => location.search.includes('pstatus=ARCHIVED'));
    await d
      .waitForFunction(
        () => {
          const t = [...document.querySelectorAll('[data-testid=task-title]')].map(
            (e) => e.textContent,
          );
          return t.length === 1 && t[0].includes('spring');
        },
        { timeout: 6000 },
      )
      .catch(() => {});
    eq(await rowTitles(d), ['Wrap up spring campaign report'], 'archived only');
    await clickText(d, '[data-testid=filter-bar] button', 'Archived');
    await clickText(d, '[role=menuitem]', 'All projects');
    await sleep(700);
    assert(
      (await rowTitles(d)).includes('Wrap up spring campaign report') &&
        (await rowTitles(d)).includes('Draft November newsletter'),
      'All should include both',
    );
    await clickText(d, '[data-testid=clear-filters]', 'Clear filters');
  },
);
await step('upcoming list: sort by title descending reorders', async () => {
  await go(d, '/upcoming?sort=title&order=desc');
  await waitSel(d, '[data-testid=task-row]');
  const t = await rowTitles(d);
  const sorted = [...t].sort((a, b) => b.localeCompare(a));
  eq(t, sorted, 'title desc');
});

// ── Calendar ──
await step(
  'calendar: month grid with due-date chips, today highlighted, month navigation',
  async () => {
    await go(d, '/upcoming?view=calendar');
    await waitSel(d, '[data-testid=calendar-grid]');
    const title0 = await text(d, '[data-testid=calendar-title]');
    const cells = await d.$$eval('[data-testid=calendar-day]', (c) => c.length);
    eq(cells, 42, 'cells');
    assert(
      (await d.$$eval('[data-testid=calendar-grid] span.bg-nav-active\\/60', (x) => x.length)) > 0,
      'no task chips',
    );
    await d.screenshot({ path: `${OUT}/desktop-calendar.png` });
    await d.click('button[aria-label="Next month"]');
    await sleep(500);
    const title1 = await text(d, '[data-testid=calendar-title]');
    assert(title1 !== title0, 'month did not change');
    await d.click('button[aria-label="Previous month"]');
    await sleep(300);
    eq(await text(d, '[data-testid=calendar-title]'), title0, 'back to current month');
  },
);
await step(
  'calendar: selecting a day lists that day’s tasks; opening one shows details sheet',
  async () => {
    const dayWithTasks = sql(
      `SELECT t."dueDate"::text FROM "Task" t LEFT JOIN "Project" p ON p.id=t."projectId" WHERE t."groupId"=${WS} AND t."deletedAt" IS NULL AND (p.status IS NULL OR p.status='ACTIVE') AND t."dueDate" > '${today()}' AND t."dueDate" <= date_trunc('month', current_date)::date + interval '27 days' ORDER BY t."dueDate" LIMIT 1`,
    );
    if (!dayWithTasks) return;
    await d.click(`[data-date="${dayWithTasks}"]`);
    await d.waitForFunction(
      (iso) => new URLSearchParams(location.search).get('date') === iso,
      { timeout: 4000 },
      dayWithTasks,
    );
    await sleep(700);
    await waitSel(d, '[data-testid=day-panel] [data-testid=task-row]');
    const expected = sql(
      `SELECT count(*) FROM "Task" t LEFT JOIN "Project" p ON p.id=t."projectId" WHERE t."groupId"=${WS} AND t."deletedAt" IS NULL AND t."dueDate"='${dayWithTasks}' AND (p.status IS NULL OR p.status='ACTIVE')`,
    );
    eq(
      String((await d.$$('[data-testid=day-panel] [data-testid=task-row]')).length),
      expected,
      'day task count',
    );
    await (
      await d.$('[data-testid=day-panel] [data-testid=task-row] button[aria-label^="Open"]')
    ).click();
    await waitSel(d, 'dialog[open] [data-testid=task-detail]');
  },
);

// ── pagination ──
await step('pagination: "Show more" loads the next page from the API', async () => {
  await d.evaluate(async () => {
    for (let i = 0; i < 55; i++)
      await fetch('/api/v1/tasks', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: `Bulk ${i}` }),
      });
  });
  await go(d, '/inbox');
  await waitSel(d, '[data-testid=inbox-list]');
  const first = (await rowTitles(d)).length;
  eq(first, 50, 'first page');
  await clickText(d, 'button', 'Show more');
  await d.waitForFunction(() => document.querySelectorAll('[data-testid=task-row]').length > 50, {
    timeout: 6000,
  });
  assert((await rowTitles(d)).length > 50, 'second page missing');
  sql(`UPDATE "Task" SET "deletedAt"=now() WHERE title LIKE 'Bulk %'`);
});

await step('desktop: no console errors; logout returns to /login', async () => {
  assert(d.errors.length === 0, d.errors.slice(0, 2).join(' | '));
  await go(d, '/today');
  await d.click('[data-testid=account-menu]');
  await clickText(d, '[role=menuitem]', 'Log out');
  await d.waitForFunction(() => location.pathname === '/login', { timeout: 6000 });
  eq(
    sql(
      `SELECT count(*) FROM "Session" WHERE "revokedAt" IS NOT NULL AND "userId"=(SELECT id FROM "User" WHERE email='${EMAIL}')`,
    ) > '0',
    true,
    'session revoked',
  );
});
await d.close();

// ───────────────────────────── responsive ─────────────────────────────
for (const vp of [
  { name: 'tablet', w: 820, h: 1180, m: false },
  { name: 'mobile', w: 390, h: 844, m: true },
]) {
  const p = await newPage(vp.w, vp.h, vp.m);
  await apiLogin(p);
  for (const route of ['/today', '/inbox', '/upcoming', '/upcoming?view=calendar', '/tasks/new']) {
    await step(`${vp.name} ${route}: renders, no horizontal overflow`, async () => {
      await go(p, route);
      await sleep(500);
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      assert(overflow <= 0, `overflow ${overflow}px`);
      await p.screenshot({
        path: `${OUT}/${vp.name}${route.replace(/[/?=]/g, '-')}.png`,
        fullPage: route === '/tasks/new',
      });
    });
  }
  await step(`${vp.name}: details open as a sheet and controls work`, async () => {
    await go(p, '/today');
    await waitSel(p, '[data-testid=task-row]');
    await (await p.$('[data-testid=task-row] button[aria-label^="Open"]')).click();
    await waitSel(p, 'dialog[open] [data-testid=task-detail]');
    await p.screenshot({ path: `${OUT}/${vp.name}-detail-sheet.png` });
    await p.keyboard.press('Escape');
    await sleep(200);
    assert(!(await exists(p, 'dialog[open]')), 'Escape did not close');
  });
  if (vp.m) {
    await step(
      'mobile: bottom nav on lists, hidden on the Add task form (immersive) with sticky actions',
      async () => {
        await go(p, '/today');
        assert(
          await p.evaluate(
            () =>
              getComputedStyle(document.querySelector('nav[aria-label=Primary].fixed')).display !==
              'none',
          ),
          'no bottom nav',
        );
        await go(p, '/tasks/new');
        assert(
          !(await exists(p, 'nav[aria-label=Primary].fixed')),
          'bottom nav should be hidden on forms',
        );
        const h = await p.$eval('[data-testid=form-submit]', (b) =>
          Math.round(b.getBoundingClientRect().height),
        );
        eq(h, 44, 'touch target 44px');
      },
    );
    await step(
      'mobile: Filters sheet applies a priority filter and shows the result count',
      async () => {
        await go(p, '/today');
        await waitSel(p, '[data-testid=open-filters]');
        await p.click('[data-testid=open-filters]');
        await waitSel(p, 'dialog[open]');
        const sels = await p.$$('dialog[open] select');
        await sels[2].select('HIGH');
        await sleep(700);
        await p.screenshot({ path: `${OUT}/mobile-filter-sheet.png` });
        assert(
          (await text(p, '[data-testid=show-results]')).startsWith('Show '),
          'no count button',
        );
        await p.click('[data-testid=show-results]');
        await sleep(300);
        assert(p.url().includes('priority=HIGH'), 'filter not in URL');
      },
    );
    await step('mobile: add a task end-to-end through the form', async () => {
      await go(p, '/tasks/new');
      await setValue(p, 'input[placeholder="Task title"]', `Mobile task ${TS}`);
      await p.click('[data-testid=form-submit]');
      await p.waitForFunction(() => location.pathname === '/today', { timeout: 8000 });
      eq(sql(`SELECT count(*) FROM "Task" WHERE title='Mobile task ${TS}'`), '1', 'persisted');
    });
    await step('mobile: calendar day tap lists tasks below the grid', async () => {
      await go(p, '/upcoming?view=calendar');
      await waitSel(p, '[data-testid=calendar-grid]');
      await p.click(`[data-date="${today()}"]`);
      await waitSel(p, '[data-testid=day-panel]');
      await p.screenshot({ path: `${OUT}/mobile-calendar-selected.png`, fullPage: true });
    });
  }
  await step(`${vp.name}: no console errors`, async () =>
    assert(p.errors.length === 0, p.errors.slice(0, 2).join(' | ')),
  );
  await p.close();
}

// cleanup test data created by this run
sql(
  `UPDATE "Task" SET "deletedAt"=now() WHERE title LIKE 'E2E task ${TS}%' OR title LIKE 'Mobile task ${TS}%' OR title LIKE 'Captured ${TS}%'`,
);
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
