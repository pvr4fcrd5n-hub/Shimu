#!/usr/bin/env node
// Update rehearsal: a device that has the released version (with a real saved game) receives the
// new version on the same address, same browser profile, service worker and all. Nothing the
// children earned may change; the game must still open with no network afterwards.
//
//   node tools/update-rehearsal.cjs <outdir> <newTree> <oldTree>
//
// <oldTree> is a built checkout of the version that is online now (`git worktree add <dir> <its
// commit>`, `npm ci`, `npm run build`), <newTree> the candidate (built). Each is served in turn by
// `wrangler dev` on port 8787, so stop `npm run site:dev` first. Prints a report; look at `diff`
// (what changed in the save: only what the new version means to add) and at the offline fields.
//
// "No network" is tested by stopping the server.
//
// Open question (December 2026): when the new service worker is still waiting, the reload without
// network sometimes never finishes in this rehearsal (seen with the browser tool's offline switch
// and with the server stopped; other runs open in a fraction of a second). The save is intact every
// time. The cause is not found yet: a hang here is a finding to look into, not noise.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const out = process.argv[2];
const NEW = process.argv[3];
const OLD = process.argv[4];
if (!out || !NEW || !OLD) { console.error('usage: node tools/update-rehearsal.cjs <outdir> <newTree> <oldTree>'); process.exit(2); }
const FIXTURE = require('path').join(__dirname, '..', 'tests', 'fixtures', 'save-release-1.json');
let server = null;
const PORT = 8787, BASE = `http://127.0.0.1:${PORT}/`;
const NOW = new Date('2026-12-22T10:00:00');
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const serve = (cwd, log) => spawn('npx', ['wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', String(PORT)], {
  cwd, env: { ...process.env, SHIMU_LOCAL: '1' }, detached: true, stdio: ['ignore', fs.openSync(log, 'w'), fs.openSync(log, 'a')],
});
async function up() {
  for (let i = 0; i < 480; i++) { try { const r = await fetch(BASE); if (r.ok) return; } catch {} await sleep(500); }
  throw new Error('server did not start');
}
async function down(p) {
  try { process.kill(-p.pid, 'SIGTERM'); } catch {}
  for (let i = 0; i < 80; i++) { try { await fetch(BASE); } catch { return; } await sleep(250); }
  try { process.kill(-p.pid, 'SIGKILL'); } catch {}
  await sleep(1500);
}
const PROG = `(() => {
  const s = window.__shimu.store.get();
  const prof = p => ({
    id: p.id, stage: p.stage, avatar: p.avatar, wallet: p.wallet, xp: p.xp, level: p.level, inventory: p.inventory, outfit: p.outfit,
    savedOutfits: p.savedOutfits, boxes: p.boxes, islands: p.islands, streak: p.streak,
    friends: Object.fromEntries(Object.entries(p.friends).map(([k, f]) => [k, { points: f.points, level: f.level, met: f.met, lastTalkDay: f.lastTalkDay, lastGiftDay: f.lastGiftDay }])),
    items: p.learning.items, sessions: p.learning.sessions.map(x => x.id + '|' + x.stars + '|' + x.total), taught: p.learning.taught, bestGrade: p.learning.bestGrade,
    album: p.album, collectionsClaimed: p.collectionsClaimed, room: p.world.room, collected: p.world.collected, plants: p.world.plants,
    study: p.study, history: p.history, mailbox: p.mailbox, coupons: p.coupons, story: p.story,
    day: { day: p.day.day, quests: p.day.quests.map(q => [q.id, q.kind, q.status, q.title]), passesUsed: p.day.passesUsed, completeClaimed: p.day.completeClaimed, dailyGiftClaimed: p.day.dailyGiftClaimed, extraSessions: p.day.extraSessions },
  });
  return {
    v: s.v, order: s.order, activeProfile: s.activeProfile, deviceId: s.deviceId,
    family: { pin: s.family.pin, setupDone: s.family.setupDone, tasks: s.family.tasks, team: s.family.team, options: s.family.options },
    profiles: Object.fromEntries(Object.values(s.profiles).map(p => [p.name, prof(p)])),
  };
})()`;
function diff(a, b, path = '', acc = []) {
  if (acc.length > 60) return acc;
  if (JSON.stringify(a) === JSON.stringify(b)) return acc;
  const obj = v => v && typeof v === 'object';
  if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b)) { acc.push(`${path}: ${JSON.stringify(a)?.slice(0, 90)} -> ${JSON.stringify(b)?.slice(0, 90)}`); return acc; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], path ? `${path}.${k}` : k, acc);
  return acc;
}
(async () => {
  const report = { errors: [] };
  server = serve(OLD, out + '/old-server.log');
  await up();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.clock.setFixedTime(NOW);
  const page = await ctx.newPage();
  let loads = 0;
  page.on('load', () => { loads++; });
  page.on('pageerror', e => report.errors.push('pageerror: ' + String(e).slice(0, 240)));
  page.on('console', m => { if (m.type() === 'error') report.errors.push('console: ' + m.text().slice(0, 240)); });
  const ready = async () => { await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 }); await page.waitForTimeout(1500); };
  const build = () => page.evaluate(() => document.querySelector('meta[name="shimu-build"]')?.content ?? '');

  // ── the released version, first visit; then the family's save is on the device ──
  await page.goto(BASE, { waitUntil: 'load' });
  await ready();
  report.oldBuild = await build();
  await page.evaluate(raw => { localStorage.clear(); localStorage.setItem('shimu.save.v1', raw); }, fs.readFileSync(FIXTURE, 'utf8'));
  await page.reload({ waitUntil: 'load' });
  await ready();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(6000);
  report.oldCaches = await page.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length; return o; });
  await page.screenshot({ path: out + '/1-old-title.png' });
  // play a little in the released version, so the save on disk is its own writing
  report.oldPlay = await page.evaluate(() => {
    const x = window.__shimu, s = x.store.get();
    const id = s.order[0];
    const r1 = x.actions.selectProfile ? x.actions.selectProfile(id) : null;
    const r2 = x.actions.claimDailyGift ? x.actions.claimDailyGift() : null;
    return { select: r1 && r1.ok, gift: r2 && r2.ok, v: x.store.get().v };
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: out + '/2-old-playing.png' });
  const before = await page.evaluate(PROG);
  // leave the page the way a child does (the save is flushed), then the site gets the new version
  await page.goto('about:blank');
  await down(server);

  server = serve(NEW, out + '/new-server.log');
  await up();
  loads = 0;
  await page.goto(BASE, { waitUntil: 'load' });
  await ready();
  report.firstBuild = await build();
  // the new build may restart the page once while it is young: give it time, then count
  await page.waitForTimeout(12000);
  await ready();
  report.newBuild = await build();
  report.loadsAfterUpdate = loads;
  const after = await page.evaluate(PROG);
  report.vBefore = before.v; report.vAfter = after.v;
  report.diff = diff(before, after);
  await page.screenshot({ path: out + '/3-new-first.png' });
  report.raw = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('shimu.save.v1')); return { v: s.v, keys: Object.keys(localStorage) }; });

  // into the game with the first player: the world, Mi día, Tito's shop
  report.enter = await page.evaluate(() => { const x = window.__shimu; x.ui.home && x.ui.home(); return { screen: x.ui.get ? x.ui.get().screen : null, active: x.store.get().activeProfile }; });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: out + '/4-new-world.png' });
  await page.evaluate(() => window.__shimu.ui.open('quests'));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/5-new-midia.png' });
  await page.evaluate(() => { window.__shimu.ui.home(); window.__shimu.ui.open('shop', { tab: 'sell' }); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/6-new-shop.png' });
  await page.evaluate(() => window.__shimu.ui.home());

  // the new worker has everything: the game opens with no network
  await page.waitForTimeout(8000);
  report.newCaches = await page.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length; return o; });
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise(r => setTimeout(() => r('TIMEOUT ' + what), ms))]);
  report.swBeforeOffline = await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); return { controller: !!navigator.serviceWorker.controller, installing: !!reg?.installing, waiting: !!reg?.waiting, active: reg?.active?.state }; });
  // no network for real: the server is gone (the browser itself is not told anything)
  await down(server);
  const t0 = Date.now();
  report.offlineReload = await withTimeout(page.reload({ waitUntil: 'load', timeout: 30000 }).then(() => 'load ok', e => 'error: ' + String(e).split('\n')[0]), 32000, 'reload') + ' after ' + (Date.now() - t0) + ' ms';
  report.offlineReady = await withTimeout(page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).then(() => 'ready', e => 'not ready: ' + String(e).split('\n')[0]), 62000, 'ready');
  await page.waitForTimeout(1500);
  report.offlineBuild = await withTimeout(build(), 5000, 'build');
  const offline = await withTimeout(page.evaluate(PROG), 8000, 'prog');
  report.offlineDiff = typeof offline === 'string' ? offline : diff(after, offline);
  report.swAfterOffline = await withTimeout(page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); return { controller: !!navigator.serviceWorker.controller, installing: !!reg?.installing, waiting: !!reg?.waiting, active: reg?.active?.state }; }), 5000, 'sw');
  await withTimeout(page.screenshot({ path: out + '/7-new-offline.png' }), 8000, 'shot');
  // into the game without a server
  report.offlineEnter = await withTimeout(page.evaluate(() => { const x = window.__shimu; const s = x.store.get(); const r = x.actions.selectProfile(s.order[0]); x.ui.home && x.ui.home(); return { ok: r && r.ok, active: x.store.get().activeProfile }; }), 8000, 'enter');
  await page.waitForTimeout(6000);
  await withTimeout(page.screenshot({ path: out + '/8-new-offline-world.png' }), 8000, 'shot');
  fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
  await withTimeout(browser.close(), 5000, 'close');
  process.exit(0);
})().catch(async e => {
  console.error('FAILED', e);
  if (server) { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ } }
  process.exit(1);
});
