/**
 * Verification script for Guest Mode and Guest Login end-to-end.
 * Runs in headless Chromium using built preview server.
 */
import { createServer } from 'node:http';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const DIST = existsSync(join(__dirname, '../dist'))
  ? join(__dirname, '../dist')
  : join(process.cwd(), 'apps/web/dist');

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const cleanUrl = req.url.split('?')[0];
  let filePath = join(DIST, cleanUrl);

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(DIST, 'index.html');
  }

  const ext = extname(filePath);
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  try {
    const data = readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  } catch {
    res.writeHead(500);
    res.end('Error loading file');
  }
});

await new Promise((resolve) => server.listen(4174, resolve));
const BASE = 'http://localhost:4174';

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: 'shell',
});

const assert = (condition, msg) => {
  if (!condition) throw new Error(msg);
};

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failures++;
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
  }
}

try {
  // Test 1: Continue as guest from /welcome
  await test('Welcome page -> Continue as guest enters Today workspace', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });

    const card = await page.waitForSelector('[data-testid=welcome-guest-card]', { timeout: 15000 });
    await card.click();
    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });
    await page.waitForFunction(
      () => document.body.textContent.includes('Today') || document.body.textContent.includes('امروز'),
      { timeout: 15000 },
    );
    await page.waitForFunction(
      () => document.body.textContent.includes('Guest mode') || document.body.textContent.includes('حالت مهمان'),
      { timeout: 15000 },
    );

    await page.close();
  });

  // Test 2: Fast capture composer on /welcome creates task in guest mode
  await test('Welcome page -> Fast capture composer creates task and enters workspace', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });

    const input = await page.waitForSelector('form input', { timeout: 15000 });
    await input.click({ clickCount: 3 });
    await input.type('My First Captured Thought');
    await page.keyboard.press('Enter');

    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });
    await page.waitForFunction(
      () => document.body.textContent.includes('My First Captured Thought'),
      { timeout: 15000 },
    );

    await page.close();
  });

  // Test 3: Guest login from /login
  await test('Login page -> Continue as guest button', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });

    const btn = await page.waitForSelector('[data-testid=login-guest-btn]', { timeout: 15000 });
    await btn.click();
    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });
    await page.waitForFunction(
      () => document.body.textContent.includes('Today') || document.body.textContent.includes('امروز'),
      { timeout: 15000 },
    );

    await page.close();
  });

  // Test 4: Guest login from /signup
  await test('Sign up page -> Continue as guest button', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/signup`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/signup`, { waitUntil: 'domcontentloaded' });

    const btn = await page.waitForSelector('[data-testid=signup-guest-btn]', { timeout: 15000 });
    await btn.click();
    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });
    await page.waitForFunction(
      () => document.body.textContent.includes('Today') || document.body.textContent.includes('امروز'),
      { timeout: 15000 },
    );

    await page.close();
  });

  // Test 5: Settings page guest mode banner and exit guest mode
  await test('Settings page shows guest mode status and exit guest mode works', async () => {
    const page = await browser.newPage();
    page.on('pageerror', (err) => console.error('BROWSER ERROR Test 5:', err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('BROWSER LOG ERROR Test 5:', msg.text());
    });
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    const loginBtn = await page.waitForSelector('[data-testid=login-guest-btn]', { timeout: 15000 });
    await loginBtn.click();
    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });

    // Go to settings
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    const logoutBtn = await page.waitForSelector('[data-testid=settings-logout]', { timeout: 15000 });

    const bodyText = await page.evaluate(() => document.body.textContent);
    assert(
      bodyText.includes('Guest mode') || bodyText.includes('حالت مهمان'),
      'Settings shows Guest mode indicator',
    );
    assert(
      bodyText.includes('Exit guest mode') || bodyText.includes('خروج از حالت مهمان'),
      'Settings shows Exit guest mode button',
    );

    // Click exit guest mode
    await logoutBtn.click();
    await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 15000 });

    await page.close();
  });

  // Test 6: Persian RTL layout and guest mode indicators
  await test('Persian RTL layout and guest mode indicators', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'fa', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });

    const btn = await page.waitForSelector('[data-testid=login-guest-btn]', { timeout: 15000 });
    const btnText = await page.evaluate((el) => el.textContent, btn);
    assert(btnText.includes('مهمان'), `Expected Persian guest text, got ${btnText}`);

    await btn.click();
    await page.waitForFunction(() => window.location.pathname === '/today', { timeout: 15000 });
    await page.waitForFunction(
      () => document.body.textContent.includes('امروز'),
      { timeout: 15000 },
    );
    await page.waitForFunction(
      () => document.body.textContent.includes('حالت مهمان'),
      { timeout: 15000 },
    );

    await page.close();
  });

  // Test 7: English guest name is Guest, email is hidden
  await test('English guest mode shows name "Guest" and hides email field', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp_guest_user',
        JSON.stringify({
          id: 'guest_local_user',
          email: '',
          name: 'Guest',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      );
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'en', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });

    // Verify profile name input value is 'Guest'
    const nameInput = await page.waitForSelector('[data-testid=settings-profile-name]', { timeout: 15000 });
    const nameValue = await page.evaluate((el) => el.value, nameInput);
    assert(nameValue === 'Guest', `Expected name value "Guest", got "${nameValue}"`);

    // Verify email input is NOT rendered
    const emailInput = await page.$('[data-testid=settings-profile-email]');
    assert(emailInput === null, 'Email input should NOT be rendered in guest mode');

    // Verify page does not contain any guest@ email text
    const content = await page.evaluate(() => document.body.textContent);
    assert(!content.includes('@wysp.local') && !content.includes('@guest.wysp.local'), 'No guest email address should be visible');

    await page.close();
  });

  // Test 8: Persian guest name is مهمان, email is hidden
  await test('Persian guest mode shows name "مهمان" and hides email field', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp_guest_user',
        JSON.stringify({
          id: 'guest_local_user',
          email: '',
          name: 'مهمان',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      );
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'fa', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });

    // Verify profile name input value is 'مهمان'
    const nameInput = await page.waitForSelector('[data-testid=settings-profile-name]', { timeout: 15000 });
    const nameValue = await page.evaluate((el) => el.value, nameInput);
    assert(nameValue === 'مهمان', `Expected Persian name value "مهمان", got "${nameValue}"`);

    // Verify email input is NOT rendered
    const emailInput = await page.$('[data-testid=settings-profile-email]');
    assert(emailInput === null, 'Email input should NOT be rendered in guest mode');

    // Verify page does not contain any email text
    const content = await page.evaluate(() => document.body.textContent);
    assert(!content.includes('@wysp.local') && !content.includes('@guest.wysp.local'), 'No guest email address should be visible');

    await page.close();
  });

  // Test 9: Groups page in guest mode shows limited group access gate (English)
  await test('Groups page in guest mode shows limited group access gate', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'en', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/groups`, { waitUntil: 'domcontentloaded' });

    // Verify limited group access container is present
    await page.waitForSelector('[data-testid=guest-groups-limited]', { timeout: 15000 });
    const content = await page.evaluate(() => document.body.textContent);
    assert(
      content.includes('Group collaboration requires an account'),
      'Should show limitation title',
    );
    assert(
      content.includes('Create free account') || content.includes('Create account'),
      'Should offer create account CTA',
    );
    assert(content.includes('Log in'), 'Should offer log in CTA');

    await page.close();
  });

  // Test 10: Create group page in guest mode blocks group creation
  await test('Create group page in guest mode blocks group creation', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'en', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/groups/new`, { waitUntil: 'domcontentloaded' });

    // Verify blocked gate is present
    await page.waitForSelector('[data-testid=guest-create-group-blocked]', { timeout: 15000 });
    const content = await page.evaluate(() => document.body.textContent);
    assert(
      content.includes('Account required to create groups') || content.includes('Limited access'),
      'Should block group creation in guest mode',
    );

    await page.close();
  });

  // Test 11: Persian Groups page in guest mode shows limited group access gate
  await test('Persian Groups page in guest mode shows limited group access gate in Persian', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem('wysp-ui', JSON.stringify({ state: { language: 'fa', theme: 'dark' } }));
    });
    await page.goto(`${BASE}/groups`, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('[data-testid=guest-groups-limited]', { timeout: 15000 });
    const content = await page.evaluate(() => document.body.textContent);
    assert(
      content.includes('همکاری در گروه‌ها نیازمند حساب کاربری است'),
      'Should show Persian limitation title',
    );

    await page.close();
  });
} finally {
  await browser.close();
  server.close();
}

if (failures > 0) {
  process.exit(1);
} else {
  console.log('\nAll guest mode verification tests passed successfully!');
}
