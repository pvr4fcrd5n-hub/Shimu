#!/usr/bin/env node
/**
 * Screen tour: one page load, one picture per screen — to look at the whole UI in one go.
 *
 *   node tools/tour.mjs --port 5173 --out shots/tour [--preset phone|tablet|both] [--screens quests,map]
 *                       [--setup file.js] [--time 11] [--dpr 1]
 *
 * It starts a fresh two-player game (memory only), gives it some life (pearls, stars, a few finds,
 * a parent task) and opens each screen in turn. `--setup` runs extra JS in the page first
 * (`s` is window.__shimu). Screens that are not built yet are reported, not fatal.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const port = opt('port', '5173');
const out = opt('out', 'shots/tour');
const preset = opt('preset', 'both');
const time = opt('time', '11');
const dpr = +opt('dpr', 1);
const setupFile = opt('setup');
const SIZES = { phone: [390, 844], tablet: [1180, 820] };
const presets = preset === 'both' ? ['phone', 'tablet'] : [preset];

/** Every screen and the props to open it with. `pre` runs first (prepares state so the screen has something to show). */
const SCREENS = [
  { id: 'title', props: { reason: 'switch' } },
  { id: 'creator', props: {} },
  { id: 'menu' },
  { id: 'quests', name: 'quests-life', props: { tab: 'life' } },
  { id: 'quests', name: 'quests-island', props: { tab: 'island' } },
  { id: 'quests', name: 'quests-study', props: { tab: 'study' } },
  { id: 'wardrobe' },
  { id: 'bag', name: 'bag-finds', props: { tab: 'finds' } },
  { id: 'bag', name: 'bag-boxes', props: { tab: 'boxes' } },
  { id: 'album', name: 'album-finds', props: { tab: 'finds' } },
  { id: 'album', name: 'album-collections', props: { tab: 'collections' } },
  { id: 'album', name: 'album-stickers', props: { tab: 'stickers' } },
  { id: 'box' },
  { id: 'map' },
  { id: 'shop', name: 'shop-buy', props: { tab: 'buy' } },
  { id: 'shop', name: 'shop-sell', props: { tab: 'sell' } },
  { id: 'boutique' },
  { id: 'premios' },
  { id: 'mail' },
  { id: 'lighthouse' },
  { id: 'friends' },
  { id: 'talk', props: { npc: 'mimi' } },
  { id: 'visitor', pre: 's => ({ profile: s.store.get().order[1] })' },
  { id: 'garden', props: { plot: 'plot_1' } },
  { id: 'home' },
  { id: 'pinata' },
  { id: 'rosca' },
  { id: 'settings' },
  { id: 'parent', name: 'parent-home', props: { page: 'home' } },
];
const only = opt('screens');
const wanted = only && only !== true ? SCREENS.filter(s => only.split(',').includes(s.id) || only.split(',').includes(s.name)) : SCREENS;

const SETUP = `
  const s = window.__shimu;
  s.dev.newGame({ profiles: 2 });
  s.dev.give({ pearls: 180, stars: 6, xp: 140 });
  try { s.dev.give({ items: [{ id: 'f_apple', n: 3 }] }); } catch (e) {}
`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
for (const p of presets) {
  const [w, h] = SIZES[p];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, locale: 'es-MX' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).split('\n')[0]));
  page.on('console', m => { if (m.type() === 'error') errors.push('[console] ' + m.text().split('\n')[0]); });
  await page.goto(`http://127.0.0.1:${port}/?debug=1&fresh=1&nosound=1&time=${time}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await page.evaluate(`(async()=>{${SETUP}\n${setupFile && setupFile !== true ? readFileSync(setupFile, 'utf8') : ''}})()`);
  await page.waitForTimeout(1200);
  const clean = () => page.evaluate(() => document.querySelectorAll('vite-error-overlay').forEach(e => e.remove()));
  await clean();
  // the setup usually triggers a celebration: keep one picture of it, then clear the queue
  if (await page.evaluate(() => window.__shimu.app.ui.get().moments.length > 0)) await page.screenshot({ path: `${out}/${p}-00-moment.png` });
  await page.evaluate(() => { const ui = window.__shimu.app.ui; for (let i = 0; i < 20 && ui.get().moments.length; i++) ui.nextMoment(); });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${p}-00-island.png` });
  let n = 1;
  for (const sc of wanted) {
    const name = sc.name || sc.id;
    const before = errors.length;
    const opened = await page.evaluate(async ({ id, props, pre }) => {
      const s = window.__shimu;
      s.ui.home();
      for (let i = 0; i < 20 && s.app.ui.get().moments.length; i++) s.app.ui.nextMoment();
      const p = pre ? (0, eval)(pre)(s) : props || {};
      s.ui.open(id, p);
      await new Promise(r => setTimeout(r, 900));
      const top = s.ui.state().stack.at(-1);
      const root = document.querySelector('#app');
      // a screen that is registered draws something over the HUD
      return { top: top ? top.id : null, drawn: !!root && !!root.querySelector('[data-screen], .screen, .sheet, .modal, [class*="Screen"], [class*="screen"]') };
    }, { id: sc.id, props: sc.props, pre: sc.pre });
    await clean();
    const file = `${out}/${p}-${String(n).padStart(2, '0')}-${name}.png`;
    await page.screenshot({ path: file });
    report.push({ preset: p, screen: name, opened: opened.top === sc.id, errors: errors.slice(before) });
    n++;
  }
  await page.evaluate(() => window.__shimu.ui.home());
  await ctx.close();
}
await browser.close();
for (const r of report) console.log(`${r.preset.padEnd(6)} ${r.screen.padEnd(18)} ${r.opened ? 'ok' : 'NOT OPEN'}${r.errors.length ? '  errors: ' + r.errors.slice(0, 2).join(' | ') : ''}`);
