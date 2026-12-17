#!/usr/bin/env node
/**
 * Checks the built site (dist/) as an installed app: first visit, play with no connection, and the
 * hand-over to a new build.   npm run build && node tools/check-offline.mjs
 * It serves two copies of dist/ (the second one stamped as a newer build) on a local port.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = Number(process.env.PORT || 5290);
const root = new URL('../dist/', import.meta.url).pathname;
if (!existsSync(join(root, 'asset-list.json'))) { console.error('run `npm run build` first'); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let served = root;
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let file = join(served, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(served) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

// a second copy of the site that looks like a newer build
const next = mkdtempSync(join(tmpdir(), 'shimu-next-')) + '/';
cpSync(root, next, { recursive: true });
const list = JSON.parse(readFileSync(join(root, 'asset-list.json'), 'utf8'));
const NEW = 'feedfacecafe';
for (const f of ['sw.js', 'index.html', 'asset-list.json']) writeFileSync(join(next, f), readFileSync(join(next, f), 'utf8').replaceAll(list.build, NEW));

const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? '  ' + extra : ''}`); };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
const URL_ = `http://127.0.0.1:${PORT}/`;
const ready = () => page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const build = () => page.evaluate(() => document.querySelector('meta[name="shimu-build"]').content);
const controlled = () => page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

try {
  // 1. first visit
  await page.goto(URL_);
  await ready();
  await controlled();
  const cached = await page.evaluate(async () => (await (await caches.open('shimu-v1')).keys()).map(r => new URL(r.url).pathname.slice(1)));
  const missing = list.files.filter(f => !cached.includes(f));
  check('first visit: every built file is stored', missing.length === 0, missing.slice(0, 5).join(', '));
  check('first visit: the page itself is stored', cached.includes(''));
  check('first visit: splash is gone', (await page.locator('#boot').count()) === 0 || await page.evaluate(() => document.getElementById('boot')?.classList.contains('is-gone') ?? true));

  // 2. no connection: the game still opens (the local server answers nothing)
  served = join(tmpdir(), 'shimu-nothing-here') + '/';
  await context.setOffline(true);
  await page.reload();
  await ready();
  check('offline: the game opens', (await page.locator('canvas#world').count()) === 1 && (await build()) === list.build);
  check('offline: screens load', await page.evaluate(() => document.querySelector('#app')?.children.length > 0));
  await context.setOffline(false);

  // 3. a new build is published while the old page is open
  served = next;
  await page.clock.install();
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then(r => !!r.waiting), null, { timeout: 30000 });
  check('update: the new build waits while the old page is in use', (await build()) === list.build);
  await page.waitForTimeout(500);
  check('update: no restart in the middle of play', (await build()) === list.build);

  // ...the tablet is put away and comes back 25 minutes later
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis || 'visible' });
    window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(25 * 60 * 1000);
  const nav = page.waitForEvent('framenavigated', { timeout: 30000 });
  await page.evaluate(() => { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  await nav;
  await page.waitForFunction(v => document.querySelector('meta[name="shimu-build"]')?.content === v, NEW, { timeout: 30000 });
  check('update: back after a break, the page restarts on the new build', (await build()) === NEW);
  await page.clock.resume?.();
  await ready();
  await page.waitForTimeout(1500);
  check('update: no second restart', (await build()) === NEW);

  // 4. and it still works with no connection on the new build
  served = join(tmpdir(), 'shimu-nothing-here') + '/';
  await context.setOffline(true);
  await page.reload();
  await ready();
  check('offline after the update: the game opens', (await build()) === NEW);
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  check('run finished', false, String(err).split('\n')[0]);
  if (errors.length) console.log(errors.slice(0, 5).join('\n'));
} finally {
  await browser.close();
  server.close();
}
process.exit(results.every(r => r.ok) ? 0 : 1);
