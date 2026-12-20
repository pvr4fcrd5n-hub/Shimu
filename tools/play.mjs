#!/usr/bin/env node
/**
 * Scripted play session with real taps, for playtests.
 *
 *   node tools/play.mjs --port 5173 --scenario tools/scenarios/first-day.mjs --out shots/play
 *                       [--preset phone|tablet|phone-land|tablet-small|tablet-port | --size 667x375] [--time 11] [--dpr 1] [--keep-save]
 *                       [--stub] [--quality low|medium|high]
 *
 *   --stub       no 3D world (URL flag stub=1): the screens work the same and the page starts in
 *                seconds; use it for scenarios that only test screens.
 *   --keep-save  do not start from an empty save (for scenarios that reload the page).
 *
 * The scenario module default-exports `async ({ page, shot, tap, s, wait, log }) => {}`:
 *   shot(name)        numbered screenshot
 *   tap(text|locator) tap a button by its visible text (or a Playwright locator)
 *   s(fn, arg)        run a function in the page with window.__shimu as first argument
 *   wait(ms)
 * Page errors and console errors are printed at the end (exit code 1 if any page error).
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const port = opt('port', '5173');
const out = opt('out', 'shots/play');
const preset = opt('preset', 'phone');
const time = opt('time', '11');
const dpr = +opt('dpr', 1);
const scenarioPath = opt('scenario');
if (!scenarioPath || scenarioPath === true) { console.error('usage: play.mjs --scenario <file.mjs> [--port --out --preset]'); process.exit(2); }
const SIZES = { phone: [390, 844], tablet: [1180, 820], 'phone-land': [844, 390], 'tablet-small': [1024, 690], 'tablet-port': [820, 1180] };
// --size 667x375 gives any other screen
const [w, h] = typeof opt('size') === 'string' ? opt('size').split('x').map(Number) : SIZES[preset] ?? SIZES.phone;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, locale: 'es-MX' });
const page = await ctx.newPage();
const errors = [], consoleErrors = [];
page.on('pageerror', e => errors.push(String(e).split('\n')[0]));
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().split('\n')[0]); });
const quality = opt('quality');
const flags = `debug=1&nosound=1${opt('keep-save') ? '' : '&fresh=1'}${time === 'real' ? '' : `&time=${time}`}${opt('stub') ? '&stub=1' : ''}${quality && quality !== true ? `&q=${quality}` : ''}`;
await page.goto(`http://127.0.0.1:${port}/?${flags}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });

let n = 0;
const api = {
  page,
  log: (...a) => console.log('·', ...a),
  wait: ms => page.waitForTimeout(ms),
  async shot(name) {
    await page.evaluate(() => document.querySelectorAll('vite-error-overlay').forEach(e => e.remove()));
    const file = `${out}/${String(n++).padStart(2, '0')}-${name}.png`;
    await page.screenshot({ path: file });
    return file;
  },
  /**
   * Tap like a finger: find the button, check that the middle of it is really the thing on top at
   * that point (so a layer covering it fails the tap, as it would for a child), then send a raw
   * touch. No waiting for animations to settle: a pulsing button is tappable.
   */
  async tap(target, o = {}) {
    const loc = typeof target === 'string' ? page.getByRole('button', { name: target, exact: o.exact ?? false }).first() : target;
    await loc.waitFor({ state: 'visible', timeout: o.timeout ?? 8000 });
    const hit = await loc.evaluate(el => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const top = document.elementFromPoint(x, y);
      const ok = !!top && (el === top || el.contains(top));
      return { x, y, ok, w: r.width, h: r.height, top: top ? top.tagName + '.' + String(top.className).slice(0, 50) : 'nothing' };
    });
    if (!hit.ok) throw new Error(`tap blocked: "${typeof target === 'string' ? target : 'locator'}" is covered by ${hit.top}`);
    if (Math.min(hit.w, hit.h) < 44 && !o.small) console.log(`  (small target: ${Math.round(hit.w)}x${Math.round(hit.h)} "${typeof target === 'string' ? target : 'locator'}")`);
    await page.touchscreen.tap(hit.x, hit.y);
    await page.waitForTimeout(o.after ?? 450);
  },
  s: (fn, arg) => page.evaluate(`(${fn.toString()})(window.__shimu, ${JSON.stringify(arg ?? null)})`),
};
let failed = null;
try {
  const mod = await import(pathToFileURL(resolve(scenarioPath)).href);
  await mod.default(api);
} catch (err) {
  failed = err;
  await api.shot('FAILED').catch(() => undefined);
}
await browser.close();
if (consoleErrors.length) console.log('console errors:\n  ' + [...new Set(consoleErrors)].slice(0, 12).join('\n  '));
if (errors.length) console.log('PAGE ERRORS:\n  ' + [...new Set(errors)].join('\n  '));
if (failed) { console.log('SCENARIO FAILED: ' + String(failed).split('\n').slice(0, 4).join('\n')); process.exit(1); }
process.exit(errors.length ? 1 : 0);
