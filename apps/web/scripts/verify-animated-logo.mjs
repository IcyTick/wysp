/**
 * Verification script for Animated Light Spirit Logo.
 * Tests that:
 * 1. The Logo directly references the SVG without reshaping:
 *    - Wings are the reference SVG ellipses (.wysp-wing-left, .wysp-wing-right).
 *    - Body is the flame path (.wysp-body).
 *    - Glow aura is present (.wysp-glow).
 *    - STRICTLY the two circular light particles from the reference SVG:
 *      gold (.wysp-spark-gold) and cyan (.wysp-spark-cyan).
 *    - NO extra light particles exist in the SVG or in the DOM.
 * 2. Glowing effect is applied to the two light particles.
 * 3. CSS animations are actively assigned and elements move over time:
 *    - Spirit moves around (up/down/left/right) and forward/backward (depth).
 *    - Body tilts to sides.
 *    - Wings flap / flutter.
 * 4. Animation continues while the workspace logo is hovered.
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

await new Promise((resolve) => server.listen(4176, resolve));
const BASE = 'http://localhost:4176';

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: 'shell',
});

const assert = (condition, msg) => {
  if (!condition) throw new Error(msg);
};

async function openWorkspaceLogo(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wysp_guest_mode', 'true');
    localStorage.setItem(
      'wysp-ui',
      JSON.stringify({
        state: {
          language: 'en',
          theme: 'dark',
          sidebarCollapsed: false,
        },
      }),
    );
  });
  await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('aside[aria-label=Primary] svg.wysp-logo-mark', { timeout: 10000 });
}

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
  // Test 1: Faithful SVG structure and strictly two circular particles (no extra particles)
  await test('Logo matches reference SVG structure with strictly two circular light particles', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await openWorkspaceLogo(page);

    const info = await page.evaluate(() => {
      const svg = document.querySelector('aside[aria-label=Primary] svg.wysp-logo-mark');
      if (!svg) return null;

      const ellipses = Array.from(svg.querySelectorAll('ellipse')).map((e) => ({
        className: e.className.baseVal || e.getAttribute('class') || '',
        rx: e.getAttribute('rx'),
        ry: e.getAttribute('ry'),
        fill: e.getAttribute('fill'),
      }));

      const circles = Array.from(svg.querySelectorAll('circle')).map((c) => {
        const rect = c.getBoundingClientRect();
        return {
          className: c.className.baseVal || c.getAttribute('class') || '',
          cx: c.getAttribute('cx'),
          cy: c.getAttribute('cy'),
          r: c.getAttribute('r'),
          fill: c.getAttribute('fill'),
          isRound: Math.abs(rect.width - rect.height) < 0.2,
        };
      });

      const bodyPath = svg.querySelector('path.wysp-body');
      const extraHtmlParticles = document.querySelectorAll('.wysp-light-particle');

      return {
        hasSpirit: !!svg.querySelector('.wysp-spirit'),
        hasGlow: !!svg.querySelector('.wysp-glow'),
        hasWingLeft: !!svg.querySelector('.wysp-wing-left'),
        hasWingRight: !!svg.querySelector('.wysp-wing-right'),
        hasBody: !!bodyPath,
        bodyPathD: bodyPath?.getAttribute('d') || '',
        ellipses,
        circles,
        extraHtmlParticlesCount: extraHtmlParticles.length,
      };
    });

    assert(info, 'Logo should be present');
    assert(info.hasSpirit, 'Spirit group .wysp-spirit should be present');
    assert(info.hasGlow, 'Glow aura .wysp-glow should be present');
    assert(info.hasWingLeft, 'Left wing .wysp-wing-left should be present');
    assert(info.hasWingRight, 'Right wing .wysp-wing-right should be present');
    assert(info.hasBody, 'Body flame path .wysp-body should be present');

    // Wings must be the two reference ellipses
    assert(
      info.ellipses.length === 2,
      `Expected exactly 2 wing ellipses, found ${info.ellipses.length}`,
    );
    const leftWing = info.ellipses.find((e) => e.className.includes('wysp-wing-left'));
    const rightWing = info.ellipses.find((e) => e.className.includes('wysp-wing-right'));
    assert(
      leftWing && leftWing.rx === '4.5' && leftWing.ry === '6.9',
      'Left wing ellipse geometry must match reference SVG',
    );
    assert(
      rightWing && rightWing.rx === '4.05' && rightWing.ry === '6.9',
      'Right wing ellipse geometry must match reference SVG',
    );

    // Body path must match reference SVG flame path
    assert(
      info.bodyPathD.startsWith('M15.1558 6.6001C21.2015'),
      'Flame body path must match reference SVG',
    );

    // Strictly the two light particles from SVG + 1 glow circle = 3 total circles
    assert(
      info.circles.length === 3,
      `Expected exactly 3 circles in SVG (1 glow + 2 particles), found ${info.circles.length}`,
    );

    const goldSpark = info.circles.find((c) => c.className.includes('wysp-spark-gold'));
    const cyanSpark = info.circles.find((c) => c.className.includes('wysp-spark-cyan'));
    assert(goldSpark, 'Gold light particle .wysp-spark-gold must be present');
    assert(cyanSpark, 'Cyan light particle .wysp-spark-cyan must be present');
    assert(goldSpark.fill === '#FFD98A', 'Gold spark must have fill #FFD98A');
    assert(cyanSpark.fill === '#8DEBFF', 'Cyan spark must have fill #8DEBFF');
    assert(goldSpark.r === '1.5', 'Gold spark radius must be 1.5 as in reference SVG');
    assert(cyanSpark.r === '1', 'Cyan spark radius must be 1 as in reference SVG');
    assert(goldSpark.isRound, 'Gold spark must be a true round circle');
    assert(cyanSpark.isRound, 'Cyan spark must be a true round circle');

    // Strictly NO extra HTML light particles
    assert(
      info.extraHtmlParticlesCount === 0,
      `Expected 0 extra HTML light particles, found ${info.extraHtmlParticlesCount}`,
    );

    await page.close();
  });

  // Test 2: Glowing effect on the two light particles
  await test('Glowing effect is applied to the two light particles', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await openWorkspaceLogo(page);

    const glowFilters = await page.evaluate(() => {
      const gold = document.querySelector('.wysp-spark-gold');
      const cyan = document.querySelector('.wysp-spark-cyan');
      return {
        goldFilter: gold ? window.getComputedStyle(gold).filter : '',
        cyanFilter: cyan ? window.getComputedStyle(cyan).filter : '',
      };
    });

    assert(
      glowFilters.goldFilter.includes('drop-shadow'),
      `Gold particle must have a drop-shadow glow effect, got: ${glowFilters.goldFilter}`,
    );
    assert(
      glowFilters.cyanFilter.includes('drop-shadow'),
      `Cyan particle must have a drop-shadow glow effect, got: ${glowFilters.cyanFilter}`,
    );

    await page.close();
  });

  // Test 3: Active animations and movement over time
  await test('Wings move, body tilts, spirit moves around and scales forward/backward over time', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await openWorkspaceLogo(page);

    const getTransforms = async () => {
      return page.evaluate(() => {
        const svg = document.querySelector('aside[aria-label=Primary] svg.wysp-logo-mark');
        const spirit = svg?.querySelector('.wysp-spirit');
        const wingLeft = svg?.querySelector('.wysp-wing-left');
        const wingRight = svg?.querySelector('.wysp-wing-right');
        const body = svg?.querySelector('.wysp-body');
        const sparkGold = svg?.querySelector('.wysp-spark-gold');
        const sparkCyan = svg?.querySelector('.wysp-spark-cyan');
        return {
          spirit: spirit ? window.getComputedStyle(spirit).transform : '',
          wingLeft: wingLeft ? window.getComputedStyle(wingLeft).transform : '',
          wingRight: wingRight ? window.getComputedStyle(wingRight).transform : '',
          body: body ? window.getComputedStyle(body).transform : '',
          sparkGold: sparkGold ? window.getComputedStyle(sparkGold).transform : '',
          sparkCyan: sparkCyan ? window.getComputedStyle(sparkCyan).transform : '',
        };
      });
    };

    const snap0 = await getTransforms();
    await new Promise((r) => setTimeout(r, 400));
    const snap1 = await getTransforms();
    await new Promise((r) => setTimeout(r, 500));
    const snap2 = await getTransforms();

    assert(
      snap0.spirit !== snap1.spirit || snap1.spirit !== snap2.spirit,
      'Spirit must move around over time',
    );
    assert(
      snap0.wingLeft !== snap1.wingLeft || snap1.wingLeft !== snap2.wingLeft,
      'Left wing must flap/move over time',
    );
    assert(
      snap0.wingRight !== snap1.wingRight || snap1.wingRight !== snap2.wingRight,
      'Right wing must flap/move over time',
    );
    assert(
      snap0.body !== snap1.body || snap1.body !== snap2.body,
      'Flame body must tilt/move over time',
    );

    await page.close();
  });

  // Test 4: Hover does NOT stop the animation ("just let it be") and circular particles are not reshaped
  await test('Animation continues on hover without stopping ("let it be") and circular particles are never reshaped', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await openWorkspaceLogo(page);
    await page.waitForSelector('aside[aria-label=Primary] .group\\/logo', { timeout: 10000 });

    // Hover over the logo
    await page.hover('aside[aria-label=Primary] .group\\/logo');
    await new Promise((r) => setTimeout(r, 100));

    // Check during hover: animation remains running, never paused or stopped
    const stateDuring = await page.evaluate(() => {
      const svg = document.querySelector('aside[aria-label=Primary] svg.wysp-logo-mark');
      const spirit = svg?.querySelector('.wysp-spirit');
      const wingLeft = svg?.querySelector('.wysp-wing-left');
      const wingRight = svg?.querySelector('.wysp-wing-right');
      const body = svg?.querySelector('.wysp-body');
      const sparkGold = svg?.querySelector('.wysp-spark-gold');
      const sparkCyan = svg?.querySelector('.wysp-spark-cyan');
      return {
        spirit: spirit ? window.getComputedStyle(spirit).animationPlayState : '',
        wingLeft: wingLeft ? window.getComputedStyle(wingLeft).animationPlayState : '',
        wingRight: wingRight ? window.getComputedStyle(wingRight).animationPlayState : '',
        body: body ? window.getComputedStyle(body).animationPlayState : '',
        sparkGold: sparkGold ? window.getComputedStyle(sparkGold).animationPlayState : '',
        sparkCyan: sparkCyan ? window.getComputedStyle(sparkCyan).animationPlayState : '',
      };
    });

    assert(
      stateDuring.spirit === 'running',
      `Spirit animation should keep running on hover ("let it be"), got: ${stateDuring.spirit}`,
    );
    assert(
      stateDuring.wingLeft === 'running',
      `Left wing animation should keep running on hover, got: ${stateDuring.wingLeft}`,
    );
    assert(
      stateDuring.wingRight === 'running',
      `Right wing animation should keep running on hover, got: ${stateDuring.wingRight}`,
    );
    assert(
      stateDuring.body === 'running',
      `Body animation should keep running on hover, got: ${stateDuring.body}`,
    );
    assert(
      stateDuring.sparkGold === 'running',
      `Gold spark animation should keep running on hover, got: ${stateDuring.sparkGold}`,
    );
    assert(
      stateDuring.sparkCyan === 'running',
      `Cyan spark animation should keep running on hover, got: ${stateDuring.sparkCyan}`,
    );

    // Verify it continues moving while hovered
    const t0 = await page.evaluate(() => {
      const spirit = document.querySelector('aside[aria-label=Primary] .wysp-spirit');
      return spirit ? window.getComputedStyle(spirit).transform : '';
    });
    await new Promise((r) => setTimeout(r, 400));
    const t1 = await page.evaluate(() => {
      const spirit = document.querySelector('aside[aria-label=Primary] .wysp-spirit');
      return spirit ? window.getComputedStyle(spirit).transform : '';
    });
    assert(
      t0 !== t1,
      `Spirit animation should continue moving over time while hovered. t0: ${t0}, t1: ${t1}`,
    );

    // Verify circular particles remain pure 1:1 circles and are never reshaped
    const particleGeometry = await page.evaluate(() => {
      const svg = document.querySelector('aside[aria-label=Primary] svg.wysp-logo-mark');
      const gold = svg?.querySelector('.wysp-spark-gold');
      const cyan = svg?.querySelector('.wysp-spark-cyan');
      const gRect = gold.getBoundingClientRect();
      const cRect = cyan.getBoundingClientRect();
      return {
        goldIsCircle: Math.abs(gRect.width - gRect.height) < 0.2,
        cyanIsCircle: Math.abs(cRect.width - cRect.height) < 0.2,
        goldTransform: window.getComputedStyle(gold).transform,
        cyanTransform: window.getComputedStyle(cyan).transform,
      };
    });

    assert(particleGeometry.goldIsCircle, 'Gold particle must remain circular (1:1 aspect ratio)');
    assert(particleGeometry.cyanIsCircle, 'Cyan particle must remain circular (1:1 aspect ratio)');

    await page.close();
  });

  // Test 5: Sidebar in Today view has the animated logo with the same fidelity
  await test('Sidebar in Today view has animated logo with reference SVG fidelity', async () => {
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
            theme: 'dark',
            sidebarCollapsed: false,
          },
        }),
      );
    });
    await page.goto(`${BASE}/today`, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('aside[aria-label=Primary] svg.wysp-logo-mark', { timeout: 10000 });
    const sidebarLogoInfo = await page.evaluate(() => {
      const svg = document.querySelector('aside[aria-label=Primary] svg.wysp-logo-mark');
      if (!svg) return null;
      return {
        hasSpirit: !!svg.querySelector('.wysp-spirit'),
        hasWingLeft: !!svg.querySelector('.wysp-wing-left'),
        hasWingRight: !!svg.querySelector('.wysp-wing-right'),
        hasBody: !!svg.querySelector('.wysp-body'),
        sparkGold: !!svg.querySelector('.wysp-spark-gold'),
        sparkCyan: !!svg.querySelector('.wysp-spark-cyan'),
        extraHtmlParticles: document.querySelectorAll('.wysp-light-particle').length,
      };
    });

    assert(sidebarLogoInfo, 'Sidebar logo should exist');
    assert(sidebarLogoInfo.hasSpirit, 'Sidebar logo has spirit');
    assert(sidebarLogoInfo.hasWingLeft, 'Sidebar logo has left wing');
    assert(sidebarLogoInfo.hasWingRight, 'Sidebar logo has right wing');
    assert(sidebarLogoInfo.hasBody, 'Sidebar logo has body');
    assert(sidebarLogoInfo.sparkGold, 'Sidebar logo has gold spark');
    assert(sidebarLogoInfo.sparkCyan, 'Sidebar logo has cyan spark');
    assert(sidebarLogoInfo.extraHtmlParticles === 0, 'No extra HTML particles');

    await page.close();
  });
} finally {
  await browser.close();
  server.close();
}

if (failures > 0) {
  process.exit(1);
} else {
  console.log('\nAll animated logo verification tests passed successfully!');
}
