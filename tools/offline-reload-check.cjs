#!/usr/bin/env node
// The game is reloaded with no network right after an update: does it open?
//
//   node tools/offline-reload-check.cjs <newTree> <oldTree> [--runs N]
//
// Both trees are built checkouts (their dist/ is served here by a plain static server, first the
// old one, then the new one on the same address). Two situations, each in a fresh browser profile:
//
//   natural   the game is opened after the update, the new service worker installs and the page lets
//             it take over as it does on a device; then the network goes and the page reloads.
//   waiting   the hard one: the new worker has been asked to take over but the old one is still
//             running (the browser started it again), so the new one still waits; then the network
//             goes and the page reloads. Whichever worker answers, the game has to open.
//
// The browser has no debugger on its service workers (tools/raw-browser.cjs says why that matters:
// with one, the "waiting" case hangs, and that is the tool, not the game). Run this when
// public/sw.js or src/app/offline.ts change, and before a release that changes them. Exit code 1
// when a reload did not open the game.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launchRaw, sleep } = require('./raw-browser.cjs');

const args = process.argv.slice(2);
const NEW = args[0] && path.resolve(args[0], 'dist');
const OLD = args[1] && path.resolve(args[1], 'dist');
const RUNS = Number(args.includes('--runs') ? args[args.indexOf('--runs') + 1] : 1);
if (!NEW || !OLD || !fs.existsSync(NEW + '/sw.js') || !fs.existsSync(OLD + '/sw.js')) {
  console.error('usage: node tools/offline-reload-check.cjs <newTree> <oldTree> [--runs N]   (both built: dist/sw.js must exist)');
  process.exit(2);
}
const PORT = 8793, BASE = `http://127.0.0.1:${PORT}/`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

// ── a static server that changes what it serves, can hold one answer back, and can go away ──
let root = OLD, server = null, holdList = false;
const sockets = new Set(), seen = [];
function answer(req, res) {
  let p = decodeURIComponent(new URL(req.url, BASE).pathname);
  seen.push(`${root === NEW ? 'new' : 'old'} ${p}${req.headers['service-worker'] ? ' [worker file]' : ''}`);
  if (p.startsWith('/api/')) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"ok":false}'); }
  // a light page of the same site: it does the asking in the "waiting" case
  if (p === '/__helper.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end('<!doctype html><title>helper</title>'); }
  if (p.endsWith('/')) p += 'index.html';
  // the new worker's install is held back once, so the page's own "let it take over" moment passes
  if (holdList && root === NEW && p === '/asset-list.json') { holdList = false; return setTimeout(() => answer(req, res), 10000); }
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' });
  res.end(fs.readFileSync(file));
}
const up = () => new Promise(r => { server = http.createServer(answer); server.on('connection', s => { sockets.add(s); s.on('close', () => sockets.delete(s)); }); server.listen(PORT, '127.0.0.1', r); });
const down = () => new Promise(r => { for (const s of sockets) s.destroy(); server.close(() => r()); });
const saw = async (re, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (seen.some(l => re.test(l))) return true; await sleep(100); } return false; };

const STATE = `(async () => { const reg = await navigator.serviceWorker.getRegistration(); return { build: document.querySelector('meta[name="shimu-build"]')?.content ?? '', ready: window.__ready === true, controlled: !!navigator.serviceWorker.controller, waiting: !!reg?.waiting, active: reg?.active?.state ?? null }; })()`;
// Asks the waiting worker to take over while a stream of messages keeps the old one in use: a
// message that arrives while the browser is stopping the old worker makes it start that worker
// again, and the new one goes on waiting.
const ASK = `(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  const old = navigator.serviceWorker.controller;
  if (!reg || !reg.waiting) return 'no waiting worker';
  if (!old) return 'helper page has no worker';
  let n = 0, run = true, last = 0;
  const tick = new MessageChannel();
  tick.port1.onmessage = () => { if (!run) return; const now = performance.now(); if (now - last >= 2) { last = now; n++; old.postMessage('busy'); } tick.port2.postMessage(0); };
  tick.port2.postMessage(0);
  await new Promise(r => setTimeout(r, 300));
  reg.waiting.postMessage('activate');
  await new Promise(r => setTimeout(r, 2500));
  run = false;
  await new Promise(r => setTimeout(r, 300));
  return { messages: n, stillWaiting: !!(await navigator.serviceWorker.getRegistration()).waiting };
})()`;

async function once(mode) {
  const rep = { mode };
  root = OLD; holdList = false; seen.length = 0;
  await up();
  const browser = await launchRaw();
  try {
    // the released version, first visit; then that tab is closed and the site gets the new version
    const first = await browser.open(BASE);
    if (!(await saw(/^old \/asset-list\.json/, 30000))) throw new Error('the old version never installed its worker');
    await sleep(9000);
    await browser.closeTab(first); await sleep(700);
    root = NEW; holdList = mode === 'waiting';
    const tab = await browser.open(BASE);
    rep.updateFound = await saw(/^new \/sw\.js \[worker file\]/, 20000);
    if (!rep.updateFound) throw new Error('the browser never looked for the new worker');
    await sleep(mode === 'waiting' ? 14000 : 5000);
    let page = await browser.attach(tab);
    rep.before = await page.evaluate(STATE);
    if (mode === 'waiting') {
      const helperTab = await browser.open(BASE + '__helper.html');
      const helper = await browser.attach(helperTab);
      await helper.until('!!navigator.serviceWorker.controller', 8000);
      rep.asked = await helper.evaluate(ASK, 15000);
      await helper.close(); await browser.closeTab(helperTab); await sleep(400);
      rep.before = await page.evaluate(STATE);
    }
    // the page reloads itself in 3 s; nothing is attached while it does, and the network is gone
    await page.evaluate('setTimeout(() => location.reload(), 3000); 1', 3000);
    await page.close();
    await sleep(1800);
    await down();
    await sleep(1200);
    const t = Date.now();
    await sleep(1500);
    page = await browser.attach(tab);
    rep.opened = await page.until('window.__ready === true', 20000);
    rep.ms = Date.now() - t;
    rep.after = rep.opened ? await page.evaluate(STATE) : await page.evaluate('location.href', 3000);
    await page.close();
  } catch (e) { rep.error = String(e.message ?? e).slice(0, 200); rep.opened = false; }
  await browser.close();
  try { await down(); } catch { /* already down */ }
  return rep;
}

(async () => {
  let bad = 0, unreached = 0;
  for (let i = 1; i <= RUNS; i++) {
    for (const mode of ['natural', 'waiting']) {
      const r = await once(mode);
      const reached = mode === 'natural' || (r.before && r.before.waiting === true);
      if (!r.opened) bad++;
      if (!reached) unreached++;
      console.log(`${mode.padEnd(8)} run ${i}: ${r.opened ? 'OPENED' : 'NOT OPENED'}${r.error ? ' (' + r.error + ')' : ''}`
        + ` | before the reload: page ${r.before?.build ?? '?'}, new worker ${r.before?.waiting ? 'still waiting' : 'in charge'}`
        + (mode === 'waiting' ? ` | asked: ${JSON.stringify(r.asked)}${reached ? '' : '  <- the hard state was not reached this time'}` : '')
        + ` | after: ${typeof r.after === 'object' ? `page ${r.after.build}, worker ${r.after.active}${r.after.waiting ? ' (another one waiting)' : ''}` : r.after}`);
    }
  }
  if (unreached) console.log(`note: ${unreached} "waiting" run(s) did not reach the hard state (the new worker took over at once); run again for more.`);
  console.log(bad ? `FAILED: ${bad} reload(s) without network did not open the game` : 'ok: every reload without network opened the game');
  process.exit(bad ? 1 : 0);
})();
