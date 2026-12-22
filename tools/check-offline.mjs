#!/usr/bin/env node
/**
 * Checks the built site (dist/) as an installed app: first visit, play with no connection, and the
 * hand-over to a new build.   npm run build && node tools/check-offline.mjs
 * When public/voces has recordings (docs/VOICES.md; with the story `farolito` among them) it also checks that
 * they play with no connection and that an update does not download them again.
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

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
let served = root;
const asked = [];
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  asked.push(path);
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

const recordings = existsSync(join(root, 'voces/index.json')) ? Object.keys(JSON.parse(readFileSync(join(root, 'voces/index.json'), 'utf8')).clips).length : 0;
/** Says a line that has a recording: who said it, and did it get to its end? */
const hear = async () => {
  await page.waitForFunction(() => window.__shimu.app.audio.clips.count > 0, null, { timeout: 15000 });
  // The first seconds draw a picture of every animal, and with software rendering a frame then lasts long enough
  // for the device to take the line over (START_MS): wait until frames come quickly again.
  await page.evaluate(() => new Promise(done => { let last = performance.now(), calm = 0; const t0 = last; const f = t => { calm = t - last < 120 ? calm + 1 : 0; last = t; if (calm > 12 || t - t0 > 30000) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await page.mouse.click(5, 5);
  return page.evaluate(() => new Promise(done => {
    const play = HTMLMediaElement.prototype.play, by = { recording: 0, device: 0 }, speak = speechSynthesis.speak;
    HTMLMediaElement.prototype.play = function () { return play.call(this).then(() => { if (this.src.startsWith('blob:')) by.recording++; }); };
    speechSynthesis.speak = u => { if (u.text.trim()) by.device++; speak.call(speechSynthesis, u); };
    const t = performance.now();
    window.__shimu.app.audio.say('El farolito que tenía sueño', 'es', { onEnd: () => { HTMLMediaElement.prototype.play = play; delete speechSynthesis.speak; done(by.recording === 1 && !by.device && performance.now() - t > 1200); } });
  }));
};
const mp3s = () => asked.filter(p => p.endsWith('.mp3')).length;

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

  if (recordings) {
    check('voices: not in the list of files of the build', !list.files.some(f => f.startsWith('voces/')));
    check('voices: a recording is heard', await hear());
    const where = await page.evaluate(async () => { const n = async c => (await (await caches.open(c)).keys()).filter(r => r.url.endsWith('.mp3')).length; return [await n('shimu-voces-v1'), await n('shimu-v1')]; });
    check('voices: kept once heard, in their own cache', where[0] === 1 && where[1] === 0, where.join(' / '));
    const end = await page.evaluate(() => window.__shimu.app.audio.clips.saveAll());
    const kept = await page.evaluate(() => window.__shimu.app.audio.clips.saved());
    check('voices: all of them kept on the device', end === 'ok' && kept.clips === recordings, `${kept.clips} of ${recordings}, ${mp3s()} downloads`);
  }

  // 2. no connection: the game still opens (the local server answers nothing)
  served = join(tmpdir(), 'shimu-nothing-here') + '/';
  await context.setOffline(true);
  await page.reload();
  await ready();
  check('offline: the game opens', (await page.locator('canvas#world').count()) === 1 && (await build()) === list.build);
  check('offline: screens load', await page.evaluate(() => document.querySelector('#app')?.children.length > 0));
  if (recordings) check('voices: heard with no connection', await hear());
  const before = mp3s();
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
  if (recordings) {
    check('voices: heard with no connection after the update', await hear());
    check('voices: the update downloaded none again', mp3s() === before, `${mp3s() - before}`);
  }
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  check('run finished', false, String(err).split('\n')[0]);
  if (errors.length) console.log(errors.slice(0, 5).join('\n'));
} finally {
  await browser.close();
  server.close();
}
process.exit(results.every(r => r.ok) ? 0 : 1);
