import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const base = 'http://localhost:5173';
const db = process.env.VERIFY_DB;
assert.match(db, /^wysp_cr1_\d+$/);
const run = process.argv[3];
assert.ok(run);
assert.ok(['baseline', 'candidate'].includes(process.argv[2]));
assert.match(run, /^\d+$/);
const legacy = 'Legacy ' + run;
const title = 'Priority ' + run;
function read(name) {
  const result = execFileSync(
    'docker',
    ['exec', '-i', 'wysp-postgres', 'psql', '-U', 'wysp', '-d', db, '-At', '-v', 'ON_ERROR_STOP=1'],
    {
      input: `SELECT row_to_json(t) FROM "Task" t WHERE title='${name}';`,
      encoding: 'utf8',
    },
  );
  return JSON.parse(result);
}
const profile = join(tmpdir(), 'wysp-priority-' + run);
const snapshot = profile + '.json';
let cookie = '';
async function api(path, body, method = 'POST') {
  const response = await fetch('http://localhost:3000/api/v1/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.ok(response.ok, JSON.stringify(result));
  if (path === 'auth/login')
    cookie = response.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
  return result;
}
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  userDataDir: profile,
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const field = 'input[placeholder="Enter a task title"]';
async function guest(name) {
  return page.evaluate(
    (name) => JSON.parse(localStorage.wysp_guest_tasks).find((t) => t.title === name),
    name,
  );
}
async function submit() {
  await page.click('[data-testid=form-submit]');
  await page.waitForFunction(() => location.pathname === '/tasks', { timeout: 10000 });
}
async function create(name) {
  await page.goto(base + '/tasks/new?from=/tasks');
  await page.waitForSelector(field);
  await page.type(field, name);
  await submit();
  const task = await guest(name);
  assert.equal(task.priority, 'MEDIUM');
  return task;
}
async function checkList(name, label) {
  await page.goto(base + '/tasks');
  await page.waitForFunction(
    (name, label) =>
      [...document.querySelectorAll('[data-testid=task-row]')].some(
        (row) =>
          row.querySelector('[data-testid=task-title]')?.textContent === name &&
          [...row.querySelectorAll('p, [aria-label]')].some(
            (el) =>
              el.getClientRects().length &&
              (el.textContent === label || el.getAttribute('aria-label') === label + ' Priority'),
          ),
      ),
    { timeout: 10000 },
    name,
    label,
  );
}
try {
  await api('auth/login', { email: 'jamie.lee@seed.wysp.test', password: 'wysp-dev-password' });
  if (process.argv[2] === 'baseline') {
    const old = await create(legacy);
    await api('tasks', { title: legacy });
    writeFileSync(snapshot, JSON.stringify([old, read(legacy)]));
    console.log('PASS baseline creation');
  } else {
    await page.goto(base + '/tasks');
    await page.waitForSelector('[data-testid=task-row]');
    assert.deepEqual(
      [await guest(legacy), read(legacy)],
      JSON.parse(readFileSync(snapshot, 'utf8')),
    );
    const before = read(legacy);
    assert.equal(before.priority, 'MEDIUM');
    const task = await create(title);
    await api('tasks', { title });
    const persisted = read(title);
    assert.equal(persisted.priority, 'MEDIUM');
    console.log('PASS default Medium in PostgreSQL');
    await page.goto(base + '/tasks/' + task.id + '/edit?from=/tasks');
    await page.waitForSelector(field);
    const select = await page.$('select:has(option[value="HIGH"])');
    assert.equal(await select.evaluate((el) => el.value), 'MEDIUM');
    await select.select('HIGH');
    await submit();
    assert.equal((await guest(title)).priority, 'HIGH');
    await api('tasks/' + persisted.id, { priority: 'HIGH' }, 'PATCH');
    assert.equal(read(title).priority, 'HIGH');
    const list = await api('tasks?q=' + encodeURIComponent(title), undefined, 'GET');
    assert.equal(list.items.find((item) => item.id === persisted.id)?.priority, 'HIGH');
    await checkList(title, 'High');
    console.log('PASS edit High in PostgreSQL and reloaded list');
    assert.deepEqual(read(legacy), before);
    console.log('PASS legacy row unchanged');
  }
} catch (error) {
  console.error(page.url(), await page.evaluate(() => document.body.innerText.slice(-450)));
  throw error;
} finally {
  await browser.close();
}
