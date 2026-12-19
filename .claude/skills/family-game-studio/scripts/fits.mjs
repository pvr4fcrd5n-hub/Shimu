#!/usr/bin/env node
// Can a child reach every button? Opens a page at several screen sizes and lists each visible
// button-like element that is cut off by the screen edge and has no scrollable parent to reach it.
//
//   node fits.mjs --url "http://127.0.0.1:5173/?debug=1"
//     [--eval "js"]            JS run in the page after it is ready (open the screen to check)
//     [--sizes 390x844,844x390,667x375,568x320,1180x820]
//     [--sel "button,[role=button],a[href],input,select"]
//     [--ready __ready]        global flag to wait for, or a path such as __game.ready; "none" to skip
//     [--wait 600]             ms to wait after --eval
//     [--shots dir]            also save one picture per size
//
// Prints one line per size; exit code 1 when something does not fit.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const url = opt('url');
if (!url || url === true) { console.error('usage: fits.mjs --url <url> [--eval js] [--sizes WxH,...] (see header)'); process.exit(2); }
const sizes = String(opt('sizes', '390x844,844x390,667x375,568x320,1180x820')).split(',').map(s => s.split('x').map(Number));
const sel = String(opt('sel', 'button,[role=button],a[href],input,select'));
const ready = String(opt('ready', '__ready'));
const wait = +opt('wait', 600);
const js = opt('eval');
const shots = opt('shots');
if (shots && shots !== true) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  if (ready !== 'none') await page.waitForFunction(f => f.split('.').reduce((o, k) => o?.[k], window) === true, ready, { timeout: 60000 });
  if (js && js !== true) await page.evaluate(`(async()=>{${js}})()`);
  await page.waitForTimeout(wait);
  const cut = await page.evaluate(selector => {
    const vw = innerWidth, vh = innerHeight, out = [];
    const reachable = el => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1) return true;
        if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
      }
      return document.scrollingElement.scrollHeight > vh + 1 || document.scrollingElement.scrollWidth > vw + 1;
    };
    for (const el of document.querySelectorAll(selector)) {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      if (!r.width || !r.height || s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) continue;
      if (el.closest('[inert],[aria-hidden="true"],[hidden]')) continue;
      const outside = r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1;
      if (!outside || reachable(el)) continue;
      const label = (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      out.push(`"${label}" at ${Math.round(r.left)},${Math.round(r.top)} size ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  }, sel);
  if (shots && shots !== true) await page.screenshot({ path: `${shots}/${w}x${h}.png` });
  console.log(`${w}x${h}: ${cut.length ? `${cut.length} cut off` : 'ok'}`);
  for (const c of cut) console.log('   ' + c);
  bad += cut.length;
  await ctx.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
