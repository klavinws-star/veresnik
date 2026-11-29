const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.TEST_PORT ?? 0);
let base;
let server, browser, output;
(async () => {
  output = process.argv.includes('--screenshots')
    ? path.join(root, 'docs', 'screenshots')
    : await fs.mkdtemp(path.join(os.tmpdir(), 'veresnik-qa-'));
  await fs.mkdir(output, { recursive: true });
  server = spawn(process.execPath, [path.join(root, 'scripts', 'preview.cjs')], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview startup timeout')), 12000);
    server.stdout.once('data', (data) => {
      clearTimeout(timer);
      const url = String(data).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (url) resolve(url[0] + '/');
      else reject(new Error('Unexpected preview address'));
    });
    server.once('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    server.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('Preview exited: ' + code));
    });
  });
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    headless: true,
    args: ['--disable-gpu'],
  });
  const results = { errors: [], failed: [], checks: {}, screens: [] };
  const setup = async (viewport, mobile = false) => {
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(base))
        results.failed.push({ url: r.url().slice(base.length), status: r.status() });
    });
    page.on('requestfailed', (r) => {
      if (r.url().startsWith(base) && r.failure()?.errorText !== 'net::ERR_ABORTED')
        results.failed.push({ url: r.url().slice(base.length), status: r.failure()?.errorText });
    });
    await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector('#productGrid')?.children.length > 0);
    return { ctx, page };
  };
  const settle = async (page) => {
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const imgs = [...document.images].filter((i) => {
        const r = i.getBoundingClientRect();
        return r.top < innerHeight && r.bottom > 0;
      });
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
    });
  };
  const capture = async (page, name) => {
    await settle(page);
    await page.screenshot({
      path: path.join(output, name + '.jpg'),
      type: 'jpeg',
      quality: 94,
      animations: 'disabled',
    });
    results.screens.push(name);
  };
  const section = async (page, sel, offset = 0) => {
    await page
      .locator(sel)
      .first()
      .evaluate(
        (el, n) =>
          window.scrollTo({
            top: window.scrollY + el.getBoundingClientRect().top + n,
            behavior: 'instant',
          }),
        offset,
      );
    await settle(page);
  };
  const desktop = await setup({ width: 1440, height: 960 });
  const p = desktop.page;
  results.checks.desktopWidth = await p.evaluate(() => [
    innerWidth,
    document.documentElement.scrollWidth,
  ]);
  assert.deepEqual(results.checks.desktopWidth, [1440, 1440]);
  await capture(p, 'desktop-home');
  await section(p, '#featured');
  await capture(p, 'desktop-story');
  await section(p, '#catalog');
  await capture(p, 'desktop-catalog');
  await p.locator('#search').fill('zzzzzz-no-results');
  await p.waitForTimeout(300);
  assert.ok(await p.locator('#noResults').isVisible(), 'empty search');
  await p.locator('#search').fill('');
  await p.waitForTimeout(300);
  await p.locator('[data-filter="bath"]').first().click();
  await p.waitForTimeout(300);
  assert.ok(await p.locator('#productGrid').evaluate((e) => e.children.length > 0), 'category');
  await p.locator('[data-filter="all"]').first().click();
  await p.locator('[data-product="rabbit"]').first().click();
  assert.ok(await p.locator('#productDialog').evaluate((e) => e.open), 'product dialog');
  await capture(p, 'desktop-product');
  await p.locator('#addProduct').click();
  await p.waitForTimeout(300);
  assert.equal((await p.locator('.bag-count').first().textContent()).trim(), '1', 'bag count');
  if (await p.locator('#productDialog').evaluate((e) => e.open)) await p.keyboard.press('Escape');
  if (!(await p.locator('#bagDialog').evaluate((e) => e.open)))
    await p.locator('[data-bag]').first().click();
  assert.ok(await p.locator('#bagDialog').evaluate((e) => e.open), 'bag dialog');
  await capture(p, 'desktop-selection');
  await p.keyboard.press('Escape');
  await section(p, '#before-after');
  await capture(p, 'desktop-comparison');
  const r = p.locator('#comparisonRange');
  await r.fill('72');
  assert.equal(await r.inputValue(), '72');
  await section(p, '#workshop');
  await capture(p, 'desktop-workshop');
  results.checks.desktopPassed = true;
  await desktop.ctx.close();
  const mobile = await setup({ width: 390, height: 844 }, true);
  const m = mobile.page;
  results.checks.mobileWidth = await m.evaluate(() => [
    innerWidth,
    document.documentElement.scrollWidth,
  ]);
  assert.deepEqual(results.checks.mobileWidth, [390, 390]);
  await capture(m, 'mobile-home');
  await m.locator('.menu-button').click();
  assert.equal(await m.locator('.menu-button').getAttribute('aria-expanded'), 'true');
  await capture(m, 'mobile-menu');
  await m.locator('.menu-button').click();
  await section(m, '#catalog');
  await capture(m, 'mobile-catalog');
  await m.locator('[data-product="rabbit"]').first().click();
  assert.ok(await m.locator('#productDialog').evaluate((e) => e.open));
  await capture(m, 'mobile-product');
  await m.locator('#addProduct').click();
  await m.waitForTimeout(350);
  assert.equal((await m.locator('.bag-count').first().textContent()).trim(), '1');
  if (await m.locator('#productDialog').evaluate((e) => e.open)) await m.keyboard.press('Escape');
  if (!(await m.locator('#bagDialog').evaluate((e) => e.open)))
    await m.locator('[data-bag]').first().click();
  await capture(m, 'mobile-selection');
  await m.keyboard.press('Escape');
  await section(m, '#before-after');
  await capture(m, 'mobile-comparison');
  results.checks.mobilePassed = true;
  await mobile.ctx.close();
  const tablet = await setup({ width: 768, height: 1024 }, true);
  results.checks.tabletWidth = await tablet.page.evaluate(() => [
    innerWidth,
    document.documentElement.scrollWidth,
  ]);
  assert.deepEqual(results.checks.tabletWidth, [768, 768]);
  await capture(tablet.page, 'tablet-home');
  await tablet.ctx.close();
  await browser.close();
  browser = null;
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  assert.deepEqual(results.errors, []);
  assert.deepEqual(results.failed, []);
  console.log(JSON.stringify(results));
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    if (server) server.kill();
  });
