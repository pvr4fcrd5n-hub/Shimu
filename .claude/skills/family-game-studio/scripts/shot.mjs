#!/usr/bin/env node
// Screenshot tool for visual verification (headless Chromium + SwiftShader WebGL).
//
//   node shot.mjs --url http://127.0.0.1:5173/ --out shots/home.png
//     [--w 390 --h 844]        viewport in CSS px (default 390x844, phone portrait)
//     [--preset phone|tablet|desktop|phone-land]
//     [--dpr 2]                device scale factor (default 2)
//     [--ready __ready]        global flag to wait for, or a path such as __game.ready (default "__ready"; "none" to skip)
//     [--wait 800]             extra ms to wait after ready (default 600)
//     [--eval "js"]            JS evaluated in page after ready (may return a promise)
//     [--eval-file path.js]    same, from a file
//     [--click "css"]          click selector(s) after eval, comma separated
//     [--seq n --every ms]     take n screenshots every ms (out gets -0,-1,... suffix)
//     [--timeout 60000]        ready timeout
//     [--touch]                emulate touch device
//     [--log]                  print page console output
//
// Exit code 1 on page errors (uncaught exceptions) unless --allow-errors.
import { createRequire } from 'node:module';
// Playwright resolved the CommonJS way, so a global install (NODE_PATH) works as well as a local one.
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const PRESETS = {
  phone: [390, 844], 'phone-land': [844, 390], tablet: [1180, 820], 'tablet-port': [820, 1180], desktop: [1440, 900],
};
const preset = opt('preset');
let w = +opt('w', 390), h = +opt('h', 844);
if (preset && PRESETS[preset]) [w, h] = PRESETS[preset];
const url = opt('url');
const out = opt('out', 'shots/shot.png');
if (!url) { console.error('usage: shot.mjs --url <url> --out <png> (see header for options)'); process.exit(2); }
const dpr = +opt('dpr', 2);
const ready = opt('ready', '__ready');
const wait = +opt('wait', 600);
const timeout = +opt('timeout', 60000);
const seq = +opt('seq', 1), every = +opt('every', 250);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: !!opt('touch'), isMobile: !!opt('touch'), locale: 'es-MX' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => { errors.push(String(e)); console.error('[pageerror]', String(e)); });
page.on('console', m => { if (opt('log') || m.type() === 'error') console.log(`[console.${m.type()}]`, m.text()); });
await page.goto(url, { waitUntil: 'load', timeout });
if (ready !== 'none') await page.waitForFunction(f => f.split('.').reduce((o, k) => o?.[k], window) === true, ready, { timeout });
const evalFile = opt('eval-file');
const js = evalFile ? readFileSync(evalFile, 'utf8') : opt('eval');
if (js && js !== true) { const r = await page.evaluate(`(async()=>{${js}})()`); if (r !== undefined) console.log('[eval]', JSON.stringify(r)); }
const click = opt('click');
if (click && click !== true) for (const sel of click.split(',')) { await page.click(sel.trim()); await page.waitForTimeout(250); }
await page.waitForTimeout(wait);
mkdirSync(dirname(out), { recursive: true });
for (let i = 0; i < seq; i++) {
  const p = seq > 1 ? out.replace(/(\.\w+)$/, `-${i}$1`) : out;
  await page.screenshot({ path: p });
  console.log('saved', p);
  if (i < seq - 1) await page.waitForTimeout(every);
}
await browser.close();
if (errors.length && !opt('allow-errors')) process.exit(1);
