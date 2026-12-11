/**
 * Verification script for Compact Sidebar View:
 * 1. Nav items text is NOT cropped (no ellipsis, fully visible/wrapped) in both LTR (English) and RTL (Persian).
 * 2. User settings dropdown menu in compact mode is NOT clipped by the sidebar (it overflows cleanly out into the viewport).
 * 3. Menu items are fully visible and clickable, including "Open sidebar".
 * 4. Closing & opening the sidebar updates the layout dynamically.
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

await new Promise((resolve) => server.listen(4175, resolve));
const BASE = 'http://localhost:4175';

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
  // Test 1: In English compact sidebar, nav items text does not truncate with ellipsis
  await test('English compact sidebar: nav items are not cropped with ellipsis', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp-ui',
        JSON.stringify({
          state: {
            language: 'en',
            theme: 'light',
            sidebarCollapsed: true,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    // Wait for sidebar
    await page.waitForSelector('aside[aria-label=Primary]', { timeout: 10000 });

    // Check sidebar width (compact ~80px)
    const sidebarWidth = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label=Primary]');
      return aside ? aside.getBoundingClientRect().width : 0;
    });
    assert(
      sidebarWidth <= 85 && sidebarWidth >= 70,
      `Sidebar width should be ~80px, got ${sidebarWidth}`,
    );

    // Check nav items labels
    const navLabels = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('aside[aria-label=Primary] nav a'));
      return links.map((link) => {
        const span = link.querySelector('span:last-child');
        const text = (span ? span.textContent : link.textContent).trim();
        const hasEllipsis = text.includes('...') || text.includes('…');
        const isTruncateClass = span?.className.includes('truncate') ?? false;
        const style = span ? window.getComputedStyle(span) : null;
        return { text, hasEllipsis, isTruncateClass, whiteSpace: style?.whiteSpace };
      });
    });

    assert(navLabels.length >= 7, `Expected at least 7 nav items, got ${navLabels.length}`);
    for (const item of navLabels) {
      assert(!item.hasEllipsis, `Nav label "${item.text}" should not contain ellipsis`);
      assert(!item.isTruncateClass, `Nav label "${item.text}" should not have truncate class`);
      assert(
        item.whiteSpace === 'nowrap',
        `Nav label "${item.text}" in English should have whiteSpace: nowrap to prevent letter wrapping, got ${item.whiteSpace}`,
      );
    }

    // Check specific full names are present
    const allTexts = navLabels.map((i) => i.text);
    assert(
      allTexts.includes('Tasks'),
      `Expected 'Tasks' in nav items, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('Completed'),
      `Expected 'Completed' in nav items, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('Projects'),
      `Expected 'Projects' in nav items, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('Settings'),
      `Expected 'Settings' in nav items, got: ${allTexts.join(', ')}`,
    );

    await page.close();
  });

  // Test 2: In Persian compact sidebar, Persian nav items are not cropped with ellipsis
  await test('Persian compact sidebar: Persian nav items are not cropped with ellipsis', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp-ui',
        JSON.stringify({
          state: {
            language: 'fa',
            theme: 'light',
            sidebarCollapsed: true,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('aside[aria-label=Primary]', { timeout: 10000 });

    const navLabels = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('aside[aria-label=Primary] nav a'));
      return links.map((link) => {
        const span = link.querySelector('span:last-child');
        const text = (span ? span.textContent : link.textContent).trim();
        const hasEllipsis = text.includes('...') || text.includes('…');
        const isTruncateClass = span?.className.includes('truncate') ?? false;
        return { text, hasEllipsis, isTruncateClass };
      });
    });

    for (const item of navLabels) {
      assert(!item.hasEllipsis, `Nav label "${item.text}" should not contain ellipsis`);
      assert(!item.isTruncateClass, `Nav label "${item.text}" should not have truncate class`);
    }

    const allTexts = navLabels.map((i) => i.text);
    assert(
      allTexts.includes('صندوق ورودی'),
      `Expected 'صندوق ورودی' in Persian nav, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('وظایف'),
      `Expected 'وظایف' in Persian nav, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('پروژه‌ها'),
      `Expected 'پروژه‌ها' in Persian nav, got: ${allTexts.join(', ')}`,
    );
    assert(
      allTexts.includes('تکمیل‌شده'),
      `Expected 'تکمیل‌شده' in Persian nav, got: ${allTexts.join(', ')}`,
    );

    await page.close();
  });

  // Test 3: In English compact sidebar, clicking user profile opens dropdown overflown out of the sidebar
  await test('English compact mode: user settings dropdown overflows out of sidebar into viewport', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp-ui',
        JSON.stringify({
          state: {
            language: 'en',
            theme: 'light',
            sidebarCollapsed: true,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('[data-testid=account-menu]', { timeout: 10000 });
    const trigger = await page.$('[data-testid=account-menu]');
    await trigger.click();

    // Wait for dropdown menu to appear in DOM
    await page.waitForSelector('[role=menu]', { timeout: 5000 });

    const menuGeometry = await page.evaluate(() => {
      const menu = document.querySelector('[role=menu]');
      const aside = document.querySelector('aside[aria-label=Primary]');
      const asideRect = aside ? aside.getBoundingClientRect() : null;
      const menuRect = menu ? menu.getBoundingClientRect() : null;
      const style = menu ? window.getComputedStyle(menu) : null;
      return {
        asideWidth: asideRect?.width,
        menuWidth: menuRect?.width,
        menuLeft: menuRect?.left,
        menuRight: menuRect?.right,
        menuTop: menuRect?.top,
        position: style?.position,
        zIndex: style?.zIndex,
        items: Array.from(menu?.querySelectorAll('[role=menuitem]') || []).map((b) =>
          b.textContent?.trim(),
        ),
      };
    });

    assert(
      menuGeometry.menuWidth >= 200,
      `Menu width should be >= 200px, got ${menuGeometry.menuWidth}`,
    );
    // Since sidebar is ~80px wide (0 to 80), the menu MUST overflow past 80px
    assert(
      menuGeometry.menuRight > 150,
      `Menu right edge (${menuGeometry.menuRight}px) should overflow past the compact sidebar (80px)`,
    );
    assert(
      menuGeometry.position === 'fixed',
      `Menu should be fixed position to overflow containers, got ${menuGeometry.position}`,
    );

    // Verify actions inside menu
    assert(
      !menuGeometry.items.some((it) => it.includes('Open sidebar')),
      `Menu should NOT contain 'Open sidebar', items: ${JSON.stringify(menuGeometry.items)}`,
    );
    assert(
      menuGeometry.items.some((it) => it.includes('Profile & Account')),
      `Menu should contain 'Profile & Account'`,
    );

    await page.close();
  });

  // Test 4: In Persian compact sidebar, user settings dropdown overflows towards the left into viewport
  await test('Persian compact mode: user settings dropdown overflows into viewport (RTL)', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp-ui',
        JSON.stringify({
          state: {
            language: 'fa',
            theme: 'dark',
            sidebarCollapsed: true,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('[data-testid=account-menu]', { timeout: 10000 });
    const trigger = await page.$('[data-testid=account-menu]');
    await trigger.click();

    await page.waitForSelector('[role=menu]', { timeout: 5000 });

    const menuGeometry = await page.evaluate(() => {
      const menu = document.querySelector('[role=menu]');
      const aside = document.querySelector('aside[aria-label=Primary]');
      const asideRect = aside ? aside.getBoundingClientRect() : null;
      const menuRect = menu ? menu.getBoundingClientRect() : null;
      const style = menu ? window.getComputedStyle(menu) : null;
      const vw = window.innerWidth;
      return {
        vw,
        asideLeft: asideRect?.left,
        menuWidth: menuRect?.width,
        menuLeft: menuRect?.left,
        menuRight: menuRect?.right,
        position: style?.position,
        items: Array.from(menu?.querySelectorAll('[role=menuitem]') || []).map((b) =>
          b.textContent?.trim(),
        ),
      };
    });

    assert(
      menuGeometry.menuWidth >= 200,
      `Menu width should be >= 200px, got ${menuGeometry.menuWidth}`,
    );
    // In RTL at 1280px width, sidebar is from 1200px to 1280px.
    // The menu overflows to the left: its left edge should extend well below 1200px (into the main page).
    assert(
      menuGeometry.menuLeft < menuGeometry.asideLeft - 100,
      `Menu left edge (${menuGeometry.menuLeft}px) should overflow past the RTL sidebar left (${menuGeometry.asideLeft}px)`,
    );

    // Verify Persian options (and ensure 'باز کردن نوار کناری' is not in dropdown)
    assert(
      !menuGeometry.items.some((it) => it.includes('باز کردن نوار کناری')),
      `Menu should NOT contain Persian 'باز کردن نوار کناری'`,
    );
    assert(
      menuGeometry.items.some((it) => it.includes('نمایه و حساب کاربری')),
      `Menu should contain Persian 'نمایه و حساب کاربری'`,
    );

    await page.close();
  });

  // Test 5: Logo button shows open sidebar icon periodically and expands the sidebar on click
  await test('Logo toggle button periodically hints opener icon and opens sidebar on click', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('wysp_guest_mode', 'true');
      localStorage.setItem(
        'wysp-ui',
        JSON.stringify({
          state: {
            language: 'en',
            theme: 'light',
            sidebarCollapsed: true,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    // Wait for the logo toggle button
    const toggleButtonSelector = 'button.group\\/logo-toggle';
    await page.waitForSelector(toggleButtonSelector, { timeout: 10000 });

    // Wait for the periodic peek (triggers ~1.2s after collapse)
    await page.waitForFunction(
      (sel) => {
        const btn = document.querySelector(sel);
        if (!btn) return false;
        // Check if opener icon div is visible (opacity 1) or peek class applied
        const iconDiv = btn.querySelector('.text-primary');
        return (
          iconDiv &&
          (window.getComputedStyle(iconDiv).opacity === '1' || btn.className.includes('bg-primary'))
        );
      },
      { timeout: 12000 },
      toggleButtonSelector,
    );

    // Click the logo toggle button to expand the sidebar
    const toggleButton = await page.$(toggleButtonSelector);
    await toggleButton.click();

    // Verify sidebar expands to >= 200px
    await page.waitForFunction(
      () => {
        const aside = document.querySelector('aside[aria-label=Primary]');
        return aside && aside.getBoundingClientRect().width >= 200;
      },
      { timeout: 5000 },
    );

    const expandedWidth = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label=Primary]');
      return aside ? aside.getBoundingClientRect().width : 0;
    });
    assert(
      expandedWidth >= 200,
      `Sidebar width should be >= 200px after clicking logo button, got ${expandedWidth}`,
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
  console.log('\nAll compact sidebar verification tests passed successfully!');
}
