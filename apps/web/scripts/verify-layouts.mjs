/**
 * Layout verification: loads the running dev server in headless Chromium at desktop / tablet / mobile
 * widths, asserts the shell contract and takes screenshots.
 *   pnpm dev:web   (terminal 1)      pnpm --filter @wysp/web verify:layouts   (terminal 2)
 */
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = process.env.OUT_DIR ?? 'verification';
mkdirSync(OUT, { recursive: true });

const viewports = [
  { name: 'desktop', width: 1440, height: 900, mobile: false },
  { name: 'tablet', width: 820, height: 1180, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
];
const routes = ['/inbox', '/today', '/welcome', '/_design'];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: 'shell',
});

for (const vp of viewports) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewport({
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: 1,
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
  });

  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'networkidle0' });
    const tag = `${vp.name} ${route}`;
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    check(`${tag}: no horizontal overflow`, overflow <= 0, `delta ${overflow}`);

    if (route === '/inbox' || route === '/today') {
      const m = await page.evaluate(() => {
        const vis = (el) =>
          !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
        const side = document.querySelector('aside[aria-label=Primary]');
        const bottom = document.querySelector('nav[aria-label=Primary].fixed');
        return {
          sideVisible: vis(side),
          sideW: side ? Math.round(side.getBoundingClientRect().width) : 0,
          bottomVisible: vis(bottom),
          topbar: vis(
            document.querySelector('header.sticky.hidden, header.sticky:not(.md\\:hidden)'),
          ),
          h1: document.querySelector('h1')?.textContent,
        };
      });
      if (vp.name === 'desktop')
        check(`${tag}: 240px sidebar`, m.sideVisible && m.sideW === 240, `w=${m.sideW}`);
      if (vp.name === 'tablet')
        check(`${tag}: 76px icon rail`, m.sideVisible && m.sideW === 76, `w=${m.sideW}`);
      if (vp.mobile) check(`${tag}: bottom nav, no sidebar`, m.bottomVisible && !m.sideVisible);
      else check(`${tag}: no bottom nav`, !m.bottomVisible);
      check(`${tag}: page title rendered`, !!m.h1);
    }

    if (route === '/_design') {
      const h = await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) =>
          x.textContent?.includes('Cancel'),
        );
        return Math.round(b?.getBoundingClientRect().height ?? 0);
      });
      const want = vp.mobile ? 44 : 42;
      check(`${tag}: control height ${want}px`, h === want, `h=${h}`);
    }
    await page.screenshot({
      path: `${OUT}/${vp.name}${route.replace(/\//g, '-')}.png`,
      fullPage: route === '/_design',
    });
  }

  // Light theme shell
  await page.goto(BASE + '/inbox', { waitUntil: 'networkidle0' });
  await page.evaluate(() => (document.documentElement.dataset.theme = 'light'));
  await new Promise((r) => setTimeout(r, 500)); // let colour transitions settle
  await page.screenshot({ path: `${OUT}/${vp.name}-inbox-light.png` });

  // Functional: dialog focus + Escape, dropdown keyboard
  await page.goto(BASE + '/_design', { waitUntil: 'networkidle0' });
  await page.evaluate(() =>
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Delete dialog').click(),
  );
  await new Promise((r) => setTimeout(r, 150));
  const dlg = await page.evaluate(() => ({
    open: !!document.querySelector('dialog[open]'),
    focus: document.activeElement?.textContent,
  }));
  check(
    `${vp.name} dialog: opens with focus on Cancel`,
    dlg.open && dlg.focus === 'Cancel',
    JSON.stringify(dlg),
  );
  if (vp.name === 'mobile') await page.screenshot({ path: `${OUT}/mobile-dialog.png` });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 150));
  check(
    `${vp.name} dialog: Escape closes`,
    !(await page.evaluate(() => !!document.querySelector('dialog[open]'))),
  );

  await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Priority: All'))
      .focus(),
  );
  await page.keyboard.press('ArrowDown');
  await new Promise((r) => setTimeout(r, 100));
  const first = await page.evaluate(() => document.activeElement?.getAttribute('role'));
  check(
    `${vp.name} dropdown: ArrowDown opens and focuses first item`,
    first === 'menuitem',
    String(first),
  );
  await page.keyboard.press('Escape');
  const back = await page.evaluate(() => document.activeElement?.textContent);
  check(
    `${vp.name} dropdown: Escape restores trigger focus`,
    !!back?.includes('Priority: All'),
    String(back),
  );

  check(`${vp.name}: no console/page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
