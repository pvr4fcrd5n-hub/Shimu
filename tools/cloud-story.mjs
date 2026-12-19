#!/usr/bin/env node
/**
 * The whole family story of the family cloud, played through the real screens with real taps, as
 * the family will play it: a parent's phone (390×844) and two children's tablets (1180×820), three
 * browser contexts (each its own storage, clock and network switch) on ONE site with the family
 * cloud on. That site is `npm run site:dev` or a copy of it, never the live one (docs/FAMILY_CLOUD.md §9):
 *
 *   node tools/cloud-story.mjs [--base http://127.0.0.1:8791] [--out <dir>] [--copy <dir>]
 *                              [--until <chapter>] [--real-address]
 *
 *   --copy <dir>  the throwaway copy the server runs from. Needed for chapter 5's "the server stops
 *                 while a child plays": the script stops the server by the process group written in
 *                 <dir>/wrangler.pgid and starts it again there (`SHIMU_LOCAL=1 npx wrangler dev
 *                 --local`, a new group, written to the same file; its output goes to
 *                 <dir>/wrangler.log). Without it that step is skipped. If nothing answers at
 *                 --base and --copy is given, the server is started first.
 *   --until <n>   stop after chapter n (1–6).
 *   STORY_DIAG=1  print which of Sol's fields on tablet 2 changed after its last round (chapter 6).
 *   --real-address  do not send a made-up 10.x address in `cf-connecting-ip` (wrangler dev takes it,
 *                 the platform never does; it keeps reruns clear of the 10-families-a-day limit).
 *
 * Chapters:
 *   1  Tablet 1 has three players (Luna, Sol: peques; Mar: grande) and a PIN. The parent opens
 *      Zona de papás → Familia → "Crear código de familia" (tapped twice quickly: one family).
 *   2  Tablet 2 is new: "Ya tenemos familia" → the code typed by hand with a typo first → "¿Quién
 *      juega aquí?" → "Traer aquí" Sol (PIN) → Sol plays there.
 *   3  The phone is new: joins as a parents' device; adds a task for each child, a letter for
 *      everybody, and changes Luna's study plan.
 *   4  Each child sees the new task in "Mi día" and does it; the parent approves on the phone; the
 *      children see the reward. Sol visits Luna's casita (a copy) and sends a Cariñito from the
 *      Buzón; Luna finds both in her Buzón on tablet 1.
 *   5  Tablet 2 offline for a day, playing on, while the parent approves; back online everything
 *      arrives once. A wrong code five times on a new phone. The server stops while Luna plays
 *      (she notices nothing), then starts again.
 *   6  Sol goes back to tablet 1; the phone is disconnected; the family is deleted from tablet 1.
 *      Every device still plays with what it had.
 *
 * The debug API (?debug=1) is used only to set up chapter 1, to fast-forward play (finds, a lesson,
 * the daily gift), to move the clock, to ask for a sync round at once instead of waiting for the
 * client's own timer, and to READ the save for the checks. Every step a person does is a real tap
 * (the middle of the button must be what is on top there, or the tap fails).
 *
 * The family code is a secret: it is read from tablet 1's save into a variable, typed on the other
 * devices, and never printed (every printed line is redacted) nor put in a file name. The script
 * checks that it appears in no console message, no request body and no request address except the
 * family path, and that no request leaves the site.
 *
 * Pictures: <out>/ch<N>/<NN>-<device>-<step>.png and <out>/ch<N>/shots.json (captions for a contact
 * sheet). Exit code 1 when a check fails, a page throws or a console error appears.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync, openSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const BASE = String(opt('base', 'http://127.0.0.1:8791')).replace(/\/$/, '');
const OUT = String(opt('out', 'shots/cloud-story'));
const COPY = typeof opt('copy') === 'string' ? opt('copy') : null;
const UNTIL = +opt('until', 6);
const SPOOF = !opt('real-address', false);
const PIN = '2580';
const PHONE = [390, 844], TABLET = [1180, 820];
const FLAGS = '/?debug=1&nosound=1&stub=1&time=17';
const ORIGIN = new URL(BASE).origin;
const ADDRESS = `10.${1 + Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 256)}.${1 + Math.floor(Math.random() * 250)}`;

// ───────────── output: every line is redacted ─────────────
let secret = '';
/** The code in any spelling: any case, and any spaces, dashes or dots between its characters. */
const codePattern = () => new RegExp(secret.split('').join('[\\s\\-\u2010-\u2015.·]*'), 'gi');
const redact = (text) => (secret ? String(text).replace(codePattern(), '<code>') : String(text));
const say = (...a) => console.log(redact(a.join(' ')));
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  say(`${ok ? '  ok  ' : '  FAIL'}  ${name}${detail === '' ? '' : '  → ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))}`);
  return !!ok;
};
const note = (...a) => say('   ·', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ───────────── the server ─────────────
async function ping() {
  try { const r = await fetch(BASE + '/api/v1/ping', { signal: AbortSignal.timeout(3000) }); return r.ok ? await r.json() : null; } catch { return null; }
}
async function listing() {
  const headers = { accept: 'application/json', 'x-shimu': '1' };
  if (SPOOF) headers['cf-connecting-ip'] = ADDRESS;
  try { const r = await fetch(`${BASE}/api/v1/f/${secret}`, { headers }); return { status: r.status, json: await r.json().catch(() => null) }; } catch { return { status: 0, json: null }; }
}
function stopServer() {
  const pgid = +readFileSync(join(COPY, 'wrangler.pgid'), 'utf8').trim();
  try { process.kill(-pgid, 'SIGTERM'); } catch { /* already gone */ }
  return pgid;
}
async function startServer() {
  const port = new URL(BASE).port || '80';
  const log = openSync(join(COPY, 'wrangler.log'), 'a');
  const child = spawn('npx', ['wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', port], {
    cwd: COPY, detached: true, stdio: ['ignore', log, log], env: { ...process.env, SHIMU_LOCAL: '1' },
  });
  child.unref();
  writeFileSync(join(COPY, 'wrangler.pgid'), String(child.pid));
  for (let i = 0; i < 120; i++) { const p = await ping(); if (p?.sync) return child.pid; await sleep(500); }
  throw new Error('the server did not start');
}

// ───────────── pictures ─────────────
let chapter = 0;
let shotN = 0;
let shots = [];
const chapterDir = () => join(OUT, `ch${chapter}`);
function startChapter(n, title) {
  if (shots.length) writeFileSync(join(chapterDir(), 'shots.json'), JSON.stringify(shots, null, 1));
  chapter = n; shotN = 0; shots = [];
  mkdirSync(chapterDir(), { recursive: true });
  say(`\n━━━━ ${n}. ${title} ━━━━`);
}

// ───────────── devices ─────────────
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const devices = [];

async function device(label, [w, h]) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, hasTouch: true, locale: 'es-MX',
    extraHTTPHeaders: SPOOF ? { 'cf-connecting-ip': ADDRESS } : {},
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN }).catch(() => {});
  const page = await ctx.newPage();
  const d = {
    label, ctx, page,
    /** every /api request: { m, path (code masked), raw, status } */
    api: [], foreign: [], bodies: [], consoleAll: [], consoleErrors: [], pageErrors: [], http404: 0, netDown: 0,
  };
  page.on('pageerror', e => d.pageErrors.push(String(e).split('\n')[0]));
  page.on('console', m => {
    d.consoleAll.push(m.text());
    if (m.type() !== 'error') return;
    // Chromium's own line for an HTTP error answer (a wrong code is a 404 on purpose): counted apart
    if (/^Failed to load resource: the server responded with a status of 404/.test(m.text())) d.http404++;
    // the same line when there is no network or the server is stopped (chapter 5, on purpose)
    else if (/^Failed to load resource: net::ERR_(INTERNET_DISCONNECTED|CONNECTION_REFUSED|CONNECTION_RESET|EMPTY_RESPONSE)/.test(m.text())) d.netDown++;
    else d.consoleErrors.push(m.text().split('\n')[0]);
  });
  page.on('request', r => {
    const u = new URL(r.url());
    if (u.origin !== ORIGIN && !/^(data|blob|about):/.test(r.url())) d.foreign.push(u.origin);
    if (u.pathname.includes('/api/')) {
      const e = { m: r.method(), path: u.pathname.replace(/\/f\/[^/]+/, '/f/<code>'), raw: u.pathname + u.search, status: null };
      d.api.push(e);
      const body = r.postData(); if (body) d.bodies.push(body);
      r.response().then(res => { e.status = res ? res.status() : 0; }).catch(() => { e.status = 0; });
    }
  });
  page.on('requestfailed', r => { const e = [...d.api].reverse().find(x => x.raw === new URL(r.url()).pathname + new URL(r.url()).search && x.status === null); if (e) e.status = 0; });

  Object.assign(d, {
    wait: ms => page.waitForTimeout(ms),
    /** Run `fn(window.__shimu, arg)` in the page; the argument travels apart from the source. */
    async s(fn, arg = null) {
      try {
        await page.evaluate(a => { window.__storyArg = a; }, arg);
        return await page.evaluate(`(${fn.toString()})(window.__shimu, window.__storyArg)`);
      } catch (err) { throw new Error(redact(`[${label}] ${String(err?.message ?? err).split('\n').slice(0, 3).join(' ')}`)); }
    },
    async shot(step, sees = '') {
      await page.waitForTimeout(250);
      const file = `${String(shotN++).padStart(2, '0')}-${label}-${step}.png`;
      await page.screenshot({ path: join(chapterDir(), file) });
      shots.push({ file, device: label, step, sees });
    },
    async open() {
      await page.goto(BASE + FLAGS, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__ready === true && !!window.__shimu, null, { timeout: 90000 });
      await page.evaluate(() => {
        window.__story = { events: [] };
        window.__shimu.app.game.bus.on(e => window.__story.events.push({ type: e.type, profile: e.profile ?? null, quest: e.quest?.id ?? null, name: e.name ?? null }));
      });
      await page.waitForTimeout(1200);
    },
    /** A finger tap: the middle of the element must be the thing on top there. */
    async tap(target, o = {}) {
      const loc = typeof target === 'string' ? page.getByRole('button', { name: target, exact: o.exact ?? false }).first() : target;
      const what = typeof target === 'string' ? target : (o.name ?? 'locator');
      await loc.waitFor({ state: 'visible', timeout: o.timeout ?? 10000 });
      await loc.evaluate(el => { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) el.scrollIntoView({ block: 'center', inline: 'center' }); });
      await page.waitForTimeout(300);
      for (let i = 0; ; i++) {
        const hit = await loc.evaluate(el => {
          const r = el.getBoundingClientRect();
          const x = r.x + r.width / 2, y = r.y + r.height / 2;
          const top = document.elementFromPoint(x, y);
          return { x, y, w: r.width, h: r.height, ok: !!top && (el === top || el.contains(top)), top: top ? `${top.tagName}.${String(top.className).slice(0, 40)}` : 'nothing' };
        });
        if (hit.ok) {
          if (Math.min(hit.w, hit.h) < 52 && !o.small) note(`small target ${Math.round(hit.w)}×${Math.round(hit.h)} on ${label}: ${what}`);
          await page.touchscreen.tap(hit.x, hit.y);
          if (o.twice) { await page.waitForTimeout(60); await page.touchscreen.tap(hit.x, hit.y); }
          break;
        }
        if (i >= 5) throw new Error(`${label}: tap blocked (${what}) by ${hit.top}`);
        await page.waitForTimeout(1200); // a toast passing over it: a person waits
      }
      await page.waitForTimeout(o.after ?? 500);
    },
    async pin() {
      for (const k of PIN) await d.tap(page.locator('.k-pin__key:visible').filter({ hasText: new RegExp(`^${k}$`) }).first(), { after: 160, name: 'PIN key' });
      await page.waitForTimeout(900);
    },
    async until(fn, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(300); } return false; },
    stack: () => d.s(x => x.ui.state().stack.map(e => e.id)),
    active: () => d.s(x => { const st = x.store.get(); return st.activeProfile ? st.profiles[st.activeProfile]?.name ?? null : null; }),
    local: () => d.s(x => { const st = x.store.get(); return st.cloud ? st.cloud.local.map(id => st.profiles[id]?.name) : null; }),
    names: () => d.s(x => { const st = x.store.get(); return st.order.map(id => st.profiles[id]?.name); }),
    idOf: name => d.s((x, nm) => { const st = x.store.get(); return st.order.find(id => st.profiles[id]?.name === nm) ?? null; }, name),
    /** A round at once (instead of waiting for the client's timer), then wait until it is idle. */
    sync: () => d.s(async x => { const r = await x.cloud.syncNow(); await x.cloud.client?.idle?.(); return r.ok ? 'ok' : r.error; }),
    state: () => d.s(x => { const c = x.cloud.status(); return c ? `${c.state}${c.problem ? '/' + c.problem : ''}` : null; }),
    toasts: () => page.locator('.k-toast').allInnerTexts().catch(() => []),
    text: (sel = 'body') => page.locator(sel).first().innerText().catch(() => ''),
    events: type => d.s((x, t) => window.__story.events.filter(e => e.type === t), type),
    player: name => d.s((x, nm) => {
      const st = x.store.get();
      const id = st.order.find(i => st.profiles[i]?.name === nm);
      const p = id ? st.profiles[id] : null;
      if (!p) return null;
      return { id, xp: p.xp, level: p.level, pearls: p.wallet.pearls, stars: p.wallet.stars, finds: p.stats.finds ?? 0, mail: p.mailbox.map(l => l.title), day: p.day.day,
        life: p.day.quests.filter(q => q.kind === 'life').map(q => `${q.title}:${q.status}`), lessons: p.learning.sessions.length, perDay: p.study?.sessionsPerDay ?? null };
    }, name),
    /** A moment card over the game (a new day, a reward…): a child reads it and taps its button. */
    async moments(caption = '') {
      for (let i = 0; i < 6; i++) {
        const ok = page.locator('.m-card__ok:visible').first();
        if (!(await ok.count())) return;
        if (caption && i === 0) await d.shot('moment', caption);
        await d.tap(ok, { name: 'moment OK' });
        await page.waitForTimeout(600);
      }
    },
    /** HUD dock → Mi día */
    async openDay() {
      await d.s(x => x.ui.home()); await d.wait(400);
      await d.moments('Un momento sobre el juego (lo que el niño ve primero).');
      await d.tap(page.getByRole('button', { name: 'Mi día' }).first());
      await d.wait(700);
    },
    /** From the game (HUD → menu) or the title, the Zona de papás with the PIN. */
    async openParent(fromTitle = false) {
      if (!fromTitle) {
        await d.s(x => x.ui.home()); await d.wait(400);
        await d.moments();
        await d.tap(page.getByRole('button', { name: /Abrir menú/ }).first());
      }
      await d.tap(page.getByRole('button', { name: 'Zona de papás' }).last());
      await d.pin();
    },
    async parentNav(name) {
      await d.tap(page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: name }).first(), { name: `tab ${name}` });
      await d.wait(500);
    },
    async closeParent() {
      await d.tap(page.locator('.s-parent').getByRole('button', { name: 'Cerrar', exact: true }).first(), { name: 'Cerrar (Zona de papás)' });
      await d.wait(600);
    },
    /** Type into the focused code box like a person: key by key. */
    async typeInCode(text) {
      await d.tap(page.locator('.s-cloud-code__frame'), { name: 'code boxes', small: true });
      await page.keyboard.type(text, { delay: 60 });
      await page.waitForTimeout(300);
    },
    async clearCode() {
      await page.locator('.s-cloud-code__input').focus();
      for (let i = 0; i < 14; i++) await page.keyboard.press('Backspace');
    },
    /** Play a little without screens (fast-forward): finds and one lesson of the active player. */
    play: (tag) => d.s((x, t) => {
      const a = x.actions;
      const items = x.app.game.data.itemList.filter(i => i.kind === 'find' && i.find?.islands.includes('shimu')).map(i => i.id);
      let finds = 0;
      for (let k = 0; k < 2; k++) if (a.collectFind({ id: `story_${t}_${k}_${x.app.game.clock.now()}`, items, chance: 1 }).ok) finds++;
      const card = x.dev.study.plan().find(c => c.status === 'open');
      let lesson = false;
      if (card) {
        const now = x.app.game.clock.now();
        lesson = a.finishStudy(card.id, { id: `story_${card.id}_${now}`, packId: card.packId, skills: card.skills, mode: card.mode, startedAt: now - 90_000, endedAt: now, total: card.questions, firstTry: card.questions, stars: 3, answers: [] }).ok;
      }
      return { finds, lesson };
    }, tag),
  });
  devices.push(d);
  await d.open();
  return d;
}

/** "¡Ya lo hice!" on the life quest with this title in Mi día (the card must be on screen). */
async function doQuest(d, title) {
  const card = d.page.locator('[data-qid]').filter({ hasText: title }).first();
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await d.tap(card.getByRole('button', { name: '¡Ya lo hice!' }), { name: `¡Ya lo hice! ${title}` });
  await d.wait(1200);
}

/** A new task in Tareas for one child, with "Necesita tu OK" on. */
async function addTask(P, title, who) {
  await P.tap('Nueva tarea');
  const sheet = P.page.locator('.k-sheet').last();
  await sheet.getByRole('textbox', { name: /Qué hay que hacer/ }).fill('');
  await P.tap(sheet.getByRole('textbox', { name: /Qué hay que hacer/ }), { name: 'title field' });
  await P.page.keyboard.type(title, { delay: 20 });
  await P.tap(sheet.getByRole('checkbox', { name: who, exact: true }), { name: `¿Quién? ${who}` });
  const sw = sheet.getByRole('switch', { name: /Necesita tu OK/ });
  if ((await sw.getAttribute('aria-checked')) !== 'true') await P.tap(sw, { name: 'Necesita tu OK' });
  return sheet;
}

/** Sol's profile on tablet 2, flattened (path → value), to see which fields changed. */
const solSnap = () => T2.s(x => {
  const st = x.store.get(); const id = st.order.find(i => st.profiles[i]?.name === 'Sol');
  const flat = {}; const walk = (v, path) => { if (v && typeof v === 'object') { for (const k of Object.keys(v)) walk(v[k], path ? `${path}.${k}` : k); } else flat[path] = JSON.stringify(v); };
  walk(st.profiles[id], ''); return flat;
});
let snapAfterSync = null;
let T1, T2, P, X;
let lunaPerDay0 = null;
try {
  if (!(await ping())?.sync) {
    if (!COPY) { console.log(`The family cloud is not on at ${BASE} (see the header).`); process.exit(2); }
    note('starting the server in the throwaway copy');
    await startServer();
  }
  mkdirSync(OUT, { recursive: true });

  // ═════════════ 1 ═════════════
  startChapter(1, 'Today: tablet 1 has three players; the parent creates the family code');
  T1 = await device('tablet1', TABLET);
  check('tablet1: one request at launch: the ping', T1.api.map(e => e.path).join() === '/api/v1/ping', T1.api.map(e => e.path).join(' '));
  await T1.s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  await T1.s((x, pin) => {
    for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat('intro'); x.actions.claimDailyGift(); }
    x.actions.setPin(pin); x.actions.completeSetup();
    x.actions.addTask({ title: 'Tender la cama', needsApproval: false });
    x.actions.selectProfile(x.store.get().order[0]);
    x.ui.home();
  }, PIN);
  await T1.wait(900);
  await T1.shot('luna-plays', 'Luna juega en la tableta de siempre; nada de la nube a la vista.');
  check('tablet1: nothing about the cloud on the HUD', !/nube|código|sincroniz/i.test(await T1.text()));
  await T1.openParent();
  await T1.shot('parent-home', 'Zona de papás: la pestaña «Familia» está junto a Opciones.');
  const tabs = await T1.page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').allInnerTexts();
  check('tablet1: the Familia tab is there (the site offers the cloud)', tabs.some(t => /Familia/.test(t)), tabs.join(' | ').replace(/\s+/g, ' '));
  await T1.parentNav('Familia');
  await T1.shot('family-intro', '«Nube de familia»: tres líneas, la privacidad, «Crear código de familia» y «Tengo un código».');
  await T1.tap('Crear código de familia');
  await T1.shot('create-confirm', 'Confirmación: «Este dispositivo será el primero de la familia…»');
  const posts0 = T1.api.filter(e => e.m === 'POST' && e.path === '/api/v1/families').length;
  await T1.tap(T1.page.locator('.k-confirm').getByRole('button', { name: 'Sí, crear' }), { twice: true, after: 150, name: 'Sí, crear (twice)' });
  await T1.shot('create-busy', 'Mientras crea: el botón muestra que trabaja.');
  check('tablet1: linked and in sync after "Sí, crear"', await T1.until(async () => (await T1.state()) === 'ok'), await T1.state());
  secret = await T1.s(x => x.store.get().cloud.code);
  check('tablet1: the code is 10 characters (not printed)', /^[A-Z0-9]{10}$/.test(secret));
  const posts = T1.api.filter(e => e.m === 'POST' && e.path === '/api/v1/families').length - posts0;
  check('tablet1: a quick double tap on "Sí, crear" makes ONE family', posts === 1, `${posts} POST /families`);
  await T1.wait(800);
  await T1.shot('family-linked', 'El código grande en dos grupos, «Copiar», «Al día», los tres «Juega aquí».');
  const fam1 = await T1.text('.s-parent__page');
  check('tablet1: the page shows the code grouped and "Al día"', fam1.includes(secret.slice(0, 5)) && fam1.includes(secret.slice(5)) && /Al día/.test(fam1), fam1.replace(/\s+/g, ' ').slice(0, 200));
  check('tablet1: the three players "Juega aquí"', (fam1.match(/Juega aquí/g) ?? []).length === 3);
  await T1.tap(T1.page.getByRole('button', { name: /^Copiar$/ }), { name: 'Copiar' });
  const clip = await T1.page.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
  check('tablet1: "Copiar" puts the code on the clipboard (grouped)', clip.replace(/[^A-Z0-9]/g, '') === secret);
  await T1.shot('copied', '«¡Copiado!»');
  const server1 = await listing();
  check('the server has the family with three players', server1.status === 200 && server1.json.profiles.length === 3, server1.status);
  await T1.closeParent();
  if (UNTIL < 2) throw 'until';

  // ═════════════ 2 ═════════════
  startChapter(2, 'Tablet 2 is new: "Ya tenemos familia", a typo, then Sol comes over');
  T2 = await device('tablet2', TABLET);
  check('tablet2: one request before anything is tapped: the ping', T2.api.map(e => e.path).join() === '/api/v1/ping', T2.api.map(e => e.path).join(' '));
  check('tablet2: the title offers "Ya tenemos familia"', (await T2.stack()).join() === 'title' && await T2.page.getByRole('button', { name: 'Ya tenemos familia' }).isVisible());
  await T2.shot('title-new', 'Tableta nueva: «Jugador nuevo» grande y «Ya tenemos familia» más discreto.');
  await T2.tap('Ya tenemos familia');
  await T2.shot('join-empty', '«Escribe el código de familia», diez casillas en dos grupos, «Unirme» apagado.');
  check('tablet2: "Unirme" is off while the code is incomplete', await T2.page.getByRole('button', { name: 'Unirme' }).isDisabled());
  // the parent reads the code off tablet 1 and mistypes: an O (never in a code) in place of a letter
  const typo = secret.slice(0, 3).toLowerCase() + 'o' + secret.slice(4, 5).toLowerCase();
  await T2.typeInCode(typo);
  await T2.shot('join-typo', 'Una letra que nunca va en un código: la casilla se marca y lo dice.');
  const typoText = await T2.text('.s-cloud-code__under');
  check('tablet2: a letter that is never in a code is marked at once', /no se ve bien/.test(typoText) && (await T2.page.locator('.s-cloud-code__box.is-bad').count()) === 1, typoText);
  await T2.page.keyboard.press('Backspace'); await T2.page.keyboard.press('Backspace');
  // the right code, lower case, with a space between the groups (forgiving)
  await T2.page.keyboard.type(`${secret.slice(3, 5).toLowerCase()} ${secret.slice(5).toLowerCase()}`, { delay: 60 });
  await T2.wait(300);
  check('tablet2: the boxes read the code', (await T2.page.locator('.s-cloud-code__box').allInnerTexts()).join('') === secret);
  // a wrong but well-formed code first: one letter swapped for another of the alphabet
  const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  const wrong = secret.slice(0, 9) + ALPHA[(ALPHA.indexOf(secret[9]) + 1) % ALPHA.length];
  await T2.clearCode();
  await T2.page.keyboard.type(wrong.toLowerCase(), { delay: 40 });
  await T2.wait(300);
  await T2.shot('join-wrong-typed', 'Ahora diez letras válidas, pero una está mal (como al copiar a mano).');
  await T2.tap('Unirme');
  await T2.until(async () => /No encontramos/.test(await T2.text('.s-cloud-code__under')), 8000);
  await T2.shot('join-wrong', 'Una letra cambiada: «No encontramos esa familia. Revisa el código, por favor.»');
  check('tablet2: a wrong code says so under the boxes', /No encontramos esa familia/.test(await T2.text('.s-cloud-code__under')), await T2.text('.s-cloud-code__under'));
  check('tablet2: still not linked after the wrong code', (await T2.state()) === null || !(await T2.s(x => !!x.store.get().cloud)));
  // the parent taps the boxes again and fixes the last letter
  await T2.tap(T2.page.locator('.s-cloud-code__frame'), { name: 'code boxes', small: true });
  await T2.page.keyboard.press('Backspace');
  await T2.page.keyboard.type(secret[9].toLowerCase());
  await T2.wait(300);
  check('tablet2: typing again clears the error', !/No encontramos/.test(await T2.text('.s-cloud-code__under')));
  await T2.shot('join-typed', 'El código correcto: «10 de 10», «Unirme» encendido.');
  await T2.tap('Unirme');
  check('tablet2: "¿Quién juega aquí?" lists the three', await T2.until(async () => (await T2.page.locator('.s-cloud-who__card').count()) === 3));
  await T2.wait(600);
  await T2.shot('who', '«¿Quién juega aquí?»: Luna, Sol y Mar «juegan en otro dispositivo», cada uno con «Traer aquí».');
  await T2.tap(T2.page.locator('.s-cloud-who__card').filter({ hasText: 'Sol' }).getByRole('button', { name: 'Traer aquí' }), { name: 'Traer aquí (Sol)' });
  await T2.shot('who-confirm', '«¿Traer a Sol aquí?» y lo que pasa.');
  await T2.tap(T2.page.locator('.k-confirm').getByRole('button', { name: 'Sí, traer' }), { name: 'Sí, traer' });
  check('tablet2: the family PIN is asked before the move', await T2.until(async () => (await T2.page.locator('.s-cloud-gate .k-pin__key').count()) > 0, 5000));
  await T2.shot('who-pin', 'El PIN de papás (el mismo de la tableta 1).');
  await T2.pin();
  check('tablet2: straight into the game as Sol', await T2.until(async () => (await T2.active()) === 'Sol' && (await T2.stack()).length === 0, 15000), `${await T2.active()} ${(await T2.stack()).join()}`);
  await T2.wait(800);
  await T2.shot('sol-plays', 'Sol ya juega aquí, con todo su avance.');
  const solT1 = await T1.player('Sol');
  const solT2 = await T2.player('Sol');
  check('tablet2: Sol arrived with the same progress', solT2 && solT1 && solT2.xp === solT1.xp && solT2.pearls === solT1.pearls, { t1: solT1?.xp, t2: solT2?.xp });
  // Sol plays a little (fast-forward) and opens Mi día
  const did = await T2.play('ch2');
  check('tablet2: Sol plays (finds, a lesson)', did.finds === 2, did);
  await T2.openDay();
  await T2.shot('sol-miday', 'Mi día de Sol en su tableta.');
  await T2.s(x => x.ui.home());
  await T2.sync();
  await T1.sync();
  check('tablet1: Sol is now a copy there ("juega en otro dispositivo")', JSON.stringify(await T1.local()) === '["Luna","Mar"]', JSON.stringify(await T1.local()));
  check('tablet1: Luna keeps playing (only Sol left)', (await T1.active()) === 'Luna');
  const solCopy = await T1.player('Sol');
  check('tablet1: the copy of Sol shows what Sol did on tablet 2', solCopy.finds === (await T2.player('Sol')).finds, { t1: solCopy.finds });
  await T1.openParent();
  await T1.parentNav('Familia');
  await T1.shot('family-after-move', 'Tableta 1: Sol «Juega en otro dispositivo · actualizado hace un momento» con «Traer aquí».');
  check('tablet1: the Familia page says where Sol plays', /Juega en otro dispositivo/.test(await T1.text('.s-parent__page')));
  await T1.closeParent();
  if (UNTIL < 3) throw 'until';

  // ═════════════ 3 ═════════════
  startChapter(3, 'The parent\'s phone joins as a parents\' device and sets the day');
  P = await device('phone', PHONE);
  await P.shot('title-new', 'Teléfono nuevo: «Jugador nuevo» y «Ya tenemos familia».');
  await P.tap('Ya tenemos familia');
  await P.typeInCode(`${secret.slice(0, 5)}-${secret.slice(5)}`);
  await P.shot('join-typed', 'El código con guion, como se ve en la tableta.');
  await P.tap('Unirme');
  check('phone: "¿Quién juega aquí?"', await P.until(async () => (await P.page.locator('.s-cloud-who__card').count()) === 3));
  await P.wait(500);
  await P.shot('who', '«¿Quién juega aquí?» en el teléfono.');
  await P.tap('Nadie: este es un dispositivo de papás');
  await P.wait(700);
  check('phone: the parents\' title', /Este es un dispositivo de papás/.test(await P.text('.t-screen')) && (await P.page.locator('.t-away__card').count()) === 3, (await P.text('.t-screen')).replace(/\s+/g, ' ').slice(0, 160));
  await P.shot('title-parents', '«Este es un dispositivo de papás.», los tres como tarjetas pequeñas y «Zona de papás».');
  await P.openParent(true);
  await P.shot('parent-home', 'Zona de papás en el teléfono.');
  await P.parentNav('Tareas');
  await P.shot('tasks', 'Tareas: «Tender la cama» de la familia ya está aquí.');
  for (const [title, who] of [['Guardar los juguetes', 'Luna'], ['Poner la mesa', 'Sol'], ['Sacar la basura', 'Mar']]) {
    await addTask(P, title, who);
    if (title === 'Guardar los juguetes') await P.shot('task-editor', `Nueva tarea «${title}» para ${who}, «Necesita tu OK».`);
    await P.tap(P.page.locator('.k-sheet').last().getByRole('button', { name: 'Guardar' }), { name: 'Guardar' });
    await P.wait(500);
  }
  await P.shot('tasks-added', 'Tres tareas nuevas, una por niño.');
  const tasksP = await P.s(x => Object.values(x.store.get().family.tasks).map(t => `${t.title}:${t.assignees === 'all' ? 'all' : t.assignees.map(id => x.store.get().profiles[id].name).join('+')}:${t.needsApproval}`));
  check('phone: three tasks, one per child, each needs the OK', ['Guardar los juguetes:Luna:true', 'Poner la mesa:Sol:true', 'Sacar la basura:Mar:true'].every(t => tasksP.includes(t)), tasksP.join(' | '));
  await P.parentNav('Cartas');
  await P.tap(P.page.locator('.s-parent__template').first(), { name: 'first letter idea' });
  await P.shot('letter', 'Una carta para todos, desde una idea; dice que a quien juega en otro dispositivo le llega cuando se conecte.');
  const away = await P.text('.s-parent__away');
  check('phone: the letter page says it reaches them when their device connects', /otro dispositivo/.test(away), away);
  await P.tap(P.page.getByRole('button', { name: /Enviar a todos/ }), { name: 'Enviar a todos' });
  await P.wait(500);
  const t3 = await P.toasts();
  check('phone: "¡Carta enviada a todos!" and when it arrives', t3.some(t => /Carta enviada/.test(t) && /se conecte/.test(t)), t3.join(' | '));
  await P.shot('letter-sent', 'Aviso: «¡Carta enviada a todos! … le llega cuando se conecte.»');
  await P.parentNav('Estudio');
  await P.tap(P.page.getByRole('radio', { name: 'Luna', exact: true }), { name: 'plan de Luna' });
  await P.shot('study-luna', 'Estudio de Luna: «Luna juega en otro dispositivo. Los cambios le llegan allá…»');
  check('phone: the study page says Luna plays on another device', /juega en otro dispositivo/.test(await P.text('.s-parent__page')));
  lunaPerDay0 = (await P.player('Luna')).perDay;
  await P.tap(P.page.getByRole('button', { name: /Más Lecciones por día/ }), { name: 'Más Lecciones por día' });
  await P.wait(400);
  await P.shot('study-changed', 'Una lección más por día para Luna.');
  const outbox3 = await P.s(x => x.store.get().cloud.outbox.map(c => `${c.body.t}:${x.store.get().profiles[c.to]?.name}`));
  check('phone: a letter for each child and Luna\'s plan wait as messages', ['letter:Luna', 'letter:Sol', 'letter:Mar', 'study:Luna'].every(c => outbox3.includes(c)), outbox3.join(' '));
  await P.parentNav('Familia');
  await P.wait(400);
  await P.shot('family-waiting', 'Familia en el teléfono: cada niño «Juega en otro dispositivo», mensajes por entregar.');
  check('phone: Familia counts the messages waiting', /por entregar/.test(await P.text('.s-parent__page')));
  await P.tap('Sincronizar ahora');
  await P.until(async () => /Listo:/.test(await P.text('.s-family__sync-note')), 10000);
  await P.shot('synced', '«Sincronizar ahora» → «Listo: …».');
  check('phone: "Sincronizar ahora" gives a short result', /Listo:/.test(await P.text('.s-family__sync-note')), await P.text('.s-family__sync-note'));
  await P.closeParent();
  if (UNTIL < 4) throw 'until';

  // ═════════════ 4 ═════════════
  startChapter(4, 'The children do their tasks, the parent approves, a Cariñito between tablets');
  await T1.sync(); await T2.sync();
  await T1.openDay();
  await T1.shot('luna-miday', 'Luna ve «Guardar los juguetes» en Mi día.');
  check('tablet1: Luna sees her new task', /Guardar los juguetes/.test(await T1.text('.s-quests')));
  check('tablet1: Luna does not see Sol\'s or Mar\'s', !/Poner la mesa|Sacar la basura/.test(await T1.text('.s-quests')));
  await doQuest(T1, 'Guardar los juguetes');
  await T1.shot('luna-waiting', '«Esperando a papás»: «Tu premio llega cuando digan que sí».');
  const perDayT1 = (await T1.player('Luna')).perDay, perDayP = (await P.player('Luna')).perDay;
  check('tablet1: Luna\'s study plan from the phone arrived (lessons a day)', perDayT1 !== null && perDayT1 === perDayP && perDayT1 === lunaPerDay0 + 1, { tablet1: perDayT1, phone: perDayP, before: lunaPerDay0 });
  await T1.tap(T1.page.locator('.s-quests [role=tab], .s-quests [role=radio]').filter({ hasText: 'Estudio' }).first(), { name: 'Estudio (Mi día)' }).catch(() => note('no Estudio tab in Mi día'));
  await T1.shot('luna-study', 'Estudio de Luna en Mi día después del cambio de plan.');
  // Mar on tablet 1 too: Cambiar de jugador → Mar
  await T1.s(x => x.ui.home()); await T1.wait(300);
  await T1.tap(T1.page.getByRole('button', { name: /Abrir menú/ }).first());
  await T1.tap('Cambiar de jugador');
  await T1.wait(600);
  await T1.shot('title-switch', 'Título en la tableta 1: Luna y Mar grandes, Sol pequeño «juega en otro dispositivo».');
  check('tablet1: Luna and Mar big, Sol small', (await T1.page.locator('.t-card').count()) === 2 && (await T1.page.locator('.t-away__card').count()) === 1);
  await T1.tap(T1.page.getByRole('button', { name: /Jugar como Mar/ }), { name: 'Jugar como Mar' });
  await T1.openDay();
  await doQuest(T1, 'Sacar la basura');
  await T1.shot('mar-waiting', 'Mar hizo «Sacar la basura».');
  await T2.openDay();
  await T2.shot('sol-miday', 'Sol ve «Poner la mesa» en su tableta.');
  check('tablet2: Sol sees his new task', /Poner la mesa/.test(await T2.text('.s-quests')));
  await doQuest(T2, 'Poner la mesa');
  await T2.shot('sol-waiting', 'Sol: «Esperando a papás».');
  const starsBefore = { Luna: (await T1.player('Luna')).stars, Mar: (await T1.player('Mar')).stars, Sol: (await T2.player('Sol')).stars };
  await T1.sync(); await T2.sync(); await P.sync();
  await P.openParent(true);
  await P.parentNav('Aprobar');
  await P.shot('approvals', 'Aprobar en el teléfono: las tres tareas, cada una con su niño.');
  const nAppr = await P.page.locator('.s-parent__approval').count();
  check('phone: three tasks wait for the OK', nAppr === 3, nAppr);
  for (let i = 0; i < 3; i++) {
    const row = P.page.locator('.s-parent__approval').first();
    if (!(await row.count())) break;
    await P.tap(row.getByRole('button', { name: 'Aprobar', exact: true }), { name: 'Aprobar' });
    if (i === 0) await P.shot('approved-one', 'Aprobó una: el aviso dice que le llega cuando su dispositivo se conecte.');
    await P.wait(700);
  }
  const t4 = await P.toasts();
  note('phone toasts', t4.join(' | '));
  await P.shot('approved-all', 'Aprobar vacío.');
  await P.sync(); await T1.sync(); await T2.sync();
  await T1.wait(600);
  await T1.shot('mar-approved', 'Tableta 1 (Mar): lo que ve cuando llega la aprobación.');
  const marDone = await T1.events('quest_done');
  await T2.wait(300);
  await T2.shot('sol-approved', 'Tableta 2 (Sol): lo que ve cuando llega la aprobación.');
  const after4 = { Luna: (await T1.player('Luna')).stars, Mar: (await T1.player('Mar')).stars, Sol: (await T2.player('Sol')).stars };
  check('every child got the stars of the approved task', after4.Luna > starsBefore.Luna && after4.Mar > starsBefore.Mar && after4.Sol > starsBefore.Sol, { before: starsBefore, after: after4 });
  note('quest_done events on tablet1', marDone.length);
  await T2.openDay();
  await T2.shot('sol-miday-done', 'Mi día de Sol: «Poner la mesa» hecha.');
  check('tablet2: "Poner la mesa" is done', (await T2.player('Sol')).life.includes('Poner la mesa:done'), (await T2.player('Sol')).life.join(' '));
  // Sol visits Luna's casita (a copy) — the door of the casita on the island opens this screen
  const lunaId = await T2.idOf('Luna');
  await T2.s((x, id) => x.ui.open('room', { owner: id }), lunaId);
  await T2.wait(1800);
  const panel = await T2.text('.s-room__visit');
  check('tablet2: "Su avance" of Luna says "Actualizado hace …"', /Actualizado hace/.test(panel), panel.replace(/\s+/g, ' ').slice(0, 100));
  await T2.shot('casita-luna', 'La casita de Luna, visitada desde la tableta de Sol: «Actualizado hace …».');
  await T2.s(x => x.ui.home()); await T2.wait(500);
  // the approved task's stars can level Sol up: the celebration comes first
  await T2.page.getByRole('button', { name: /Genial/ }).first().click({ timeout: 1500 }).catch(() => {});
  await T2.wait(400);
  // the Buzón: the parents' letter, and the Cariñito for Luna
  await T2.tap(T2.page.getByRole('button', { name: /Buzón/ }).first(), { name: 'Buzón' });
  await T2.wait(700);
  await T2.shot('sol-mailbox', 'Buzón de Sol: la carta de papás y «Cariñito para Luna».');
  check('tablet2: Sol has the parents\' letter', (await T2.player('Sol')).mail.length > 0, (await T2.player('Sol')).mail.join(' | '));
  await T2.tap(T2.page.locator('.s-mail__car').filter({ hasText: 'Cariñito para Luna' }).getByRole('button', { name: 'Mandar' }), { name: 'Mandar (Cariñito para Luna)' });
  await T2.wait(700);
  check('tablet2: Visita de Luna says "Actualizado hace …"', /Actualizado hace/.test(await T2.text('.s-vis__body')));
  await T2.shot('visit-luna', '«Visita de Luna»: elegir un Cariñito.');
  await T2.tap(T2.page.locator('.s-vis__card').nth(1), { name: 'second Cariñito' });
  await T2.tap(T2.page.getByRole('button', { name: 'Mandar Cariñito' }), { twice: true, after: 150, name: 'Mandar Cariñito (twice)' });
  await T2.shot('carinito-sent', 'Cariñito enviado (un toque doble: se manda uno).');
  const out4 = await T2.s(x => x.store.get().cloud.outbox.filter(c => c.body.t === 'letter').map(c => x.store.get().profiles[c.to]?.name));
  check('tablet2: one Cariñito and one visit note wait for Luna (a double tap sends one)', out4.length === 2 && out4.every(n => n === 'Luna'), out4.join(' '));
  // the second tap of the double tap lands on "¡Listo!" (same place) and closes the visit
  if (await T2.page.locator('.s-vis').count()) await T2.tap(T2.page.getByRole('button', { name: '¡Listo!' }).first(), { name: '¡Listo!' });
  else note('tablet2: the double tap\'s second touch pressed "¡Listo!" and closed the visit');
  await T2.s(x => x.ui.home());
  await T2.sync(); await T1.sync(); await T2.sync();
  // Luna on tablet 1 finds them
  await T1.s(x => x.ui.home()); await T1.wait(300);
  await T1.tap(T1.page.getByRole('button', { name: /Abrir menú/ }).first());
  await T1.tap('Cambiar de jugador');
  await T1.tap(T1.page.getByRole('button', { name: /Jugar como Luna/ }), { name: 'Jugar como Luna' });
  await T1.wait(800);
  await T1.shot('luna-hud-mail', 'Luna: el Buzón del HUD tiene cartas nuevas.');
  const lunaMail = (await T1.player('Luna')).mail;
  check('tablet1: Luna got the Cariñito and the visit note from Sol, once each', lunaMail.filter(t => t === '¡Tuviste visita!').length === 1 && lunaMail.length >= 3, lunaMail.join(' | '));
  await T1.tap(T1.page.getByRole('button', { name: /Buzón/ }).first(), { name: 'Buzón' });
  await T1.wait(700);
  await T1.shot('luna-mailbox', 'Buzón de Luna: la carta de papás, el Cariñito y la visita de Sol.');
  await T1.s(x => x.ui.home());
  const left4 = await T2.s(x => x.store.get().cloud.outbox.length);
  check('tablet2: nothing left waiting after tablet 1 confirmed', left4 === 0, left4);
  if (UNTIL < 5) throw 'until';

  // ═════════════ 5 ═════════════
  startChapter(5, 'Things go wrong: offline for a day, wrong codes, the server stops');
  // Sol does the daily "Tender la cama"? It needs no OK. Use "Poner la mesa" tomorrow; today: a new
  // pending task. The parent adds "Leer un cuento" for Sol (needs the OK) from the phone first.
  await P.parentNav('Tareas');
  await addTask(P, 'Leer un cuento', 'Sol');
  await P.tap(P.page.locator('.k-sheet').last().getByRole('button', { name: 'Guardar' }), { name: 'Guardar' });
  await P.sync(); await T2.sync();
  await T2.openDay();
  await doQuest(T2, 'Leer un cuento');
  await T2.sync(); await P.sync();
  // tablet 2 loses the network
  await T2.ctx.setOffline(true);
  await T2.shot('offline-pending', 'Tableta 2 sin red: Sol espera a papás; nada dice «sin conexión» al niño.');
  await P.parentNav('Aprobar');
  await P.shot('approve-while-off', 'El papá aprueba «Leer un cuento» mientras la tableta de Sol está sin red.');
  const leer = P.page.locator('.s-parent__approval').filter({ hasText: 'Leer un cuento' }).first();
  check('phone: "Leer un cuento" waits for the OK', await leer.count() === 1);
  if (await leer.count()) await P.tap(leer.getByRole('button', { name: 'Aprobar', exact: true }), { name: 'Aprobar (Leer un cuento)' });
  await P.sync();
  const solStars0 = (await T2.player('Sol')).stars;
  const leerId = await T2.s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; return p.day.quests.find(q => q.title === 'Leer un cuento')?.id; });
  // a day passes on every device; tablet 2 is still offline and Sol plays on
  for (const d of [T1, T2, P]) await d.s(x => x.dev.advanceDays(1));
  await T2.s(x => { x.actions.claimDailyGift(); x.ui.home(); });
  const offDid = await T2.play('ch5off');
  await T2.openDay();
  await doQuest(T2, 'Poner la mesa');
  await T2.shot('offline-next-day', 'Al día siguiente, aún sin red: Sol juega e hizo «Poner la mesa».');
  check('tablet2: Sol plays offline (finds, a lesson, a task)', offDid.finds === 2, offDid);
  const offSync = await T2.sync();
  check('tablet2: a round offline fails quietly (no message to the child)', offSync === 'offline', offSync);
  check('tablet2: no toast or text about the cloud for the child', !(await T2.toasts()).some(t => /nube|conexión|sincroniz/i.test(t)) && !/sin conexión|nube/i.test(await T2.text('.s-quests')));
  const solOff = await T2.player('Sol');
  await T2.openParent();
  await T2.parentNav('Familia');
  await T2.shot('family-offline', 'Zona de papás en la tableta 2 sin red: «Sin conexión. Se intenta solo.»');
  check('tablet2: the parents\' page says "Sin conexión. Se intenta solo."', /Sin conexión\. Se intenta solo\./.test(await T2.text('.s-parent__page')), (await T2.text('.s-family__status')));
  await T2.closeParent();
  // back online
  await T2.ctx.setOffline(false);
  await T2.s(x => window.dispatchEvent(new Event('online')));
  await T2.wait(1500);
  await T2.sync(); await P.sync(); await T2.sync(); await T1.sync();
  const solOn = await T2.player('Sol');
  const doneEv = (await T2.events('quest_done')).filter(e => e.quest === leerId);
  check('tablet2: back online, the approval arrives once', doneEv.length === 1, doneEv.length);
  check('tablet2: the offline day is all there and the approval\'s stars on top', solOn.finds === solOff.finds && solOn.lessons === solOff.lessons && solOn.stars > solStars0, { finds: solOn.finds, lessons: `${solOff.lessons}→${solOn.lessons}`, stars: `${solStars0}→${solOn.stars}` });
  await T2.sync(); await T2.sync();
  if (process.env.STORY_DIAG) snapAfterSync = await solSnap();
  check('tablet2: more rounds change nothing (nothing twice)', (await T2.events('quest_done')).filter(e => e.quest === leerId).length === 1 && (await T2.player('Sol')).stars === solOn.stars);
  const solOnP = await P.player('Sol');
  check('phone: sees Sol\'s offline day', solOnP.finds === solOn.finds && solOnP.xp === solOn.xp, { phone: solOnP.finds, tablet: solOn.finds });
  await P.parentNav('Aprobar');
  await P.shot('approvals-next-day', 'Teléfono: «Poner la mesa» del día sin red ya espera el OK.');
  check('phone: today\'s "Poner la mesa" of Sol waits for the OK', /Poner la mesa/.test(await P.text('.s-parent__page')));
  await T2.s(x => x.ui.home());
  await T2.shot('online-again', 'Tableta 2 otra vez con red: Sol sigue jugando; nada cambió para él.');

  // a wrong code five times on a new phone
  X = await device('newphone', PHONE);
  await X.tap('Ya tenemos familia');
  const tries = [];
  for (let i = 0; i < 5; i++) {
    const bad = Array.from({ length: 10 }, (_, k) => ALPHA[(ALPHA.indexOf(secret[k]) + 3 + i) % ALPHA.length]).join('');
    if (i) await X.clearCode();
    await X.typeInCode(bad.toLowerCase());
    await X.tap('Unirme');
    await X.until(async () => (await X.text('.s-cloud-code__under')).length > 0 && !(await X.page.getByRole('button', { name: 'Unirme' }).getAttribute('aria-busy')), 6000);
    await X.wait(500);
    tries.push(await X.text('.s-cloud-code__under'));
  }
  await X.shot('wrong-five', 'Cinco códigos equivocados: cada vez «No encontramos esa familia…»; se puede seguir intentando.');
  check('newphone: five wrong codes, five calm "No encontramos esa familia" lines', tries.every(t => /No encontramos esa familia/.test(t)), tries);
  check('newphone: not linked, nothing changed', !(await X.s(x => !!x.store.get().cloud)) && (await X.names()).length === 0);
  await X.ctx.close(); devices.splice(devices.indexOf(X), 1);

  // the server stops while Luna plays
  if (COPY) {
    const pgid = stopServer();
    for (let i = 0; i < 40 && (await ping()); i++) await sleep(250);
    check('the server is stopped', !(await ping()), `group ${pgid}`);
    await T1.openDay();
    await T1.shot('server-down-miday', 'El servidor se detuvo: Luna abre Mi día como siempre.');
    const lunaDid = await T1.play('ch5down');
    await doQuest(T1, 'Tender la cama');
    const r = await T1.sync();
    check('tablet1: a round with the server stopped fails quietly', r === 'offline' || r === 'unavailable' || r === 'server', r);
    await T1.s(x => x.ui.home());
    await T1.wait(800);
    await T1.shot('server-down-home', 'Luna sigue jugando; ningún aviso.');
    check('tablet1: Luna notices nothing (no toast about the cloud)', !(await T1.toasts()).some(t => /nube|conexión|servidor|sincroniz/i.test(t)), (await T1.toasts()).join(' | '));
    check('tablet1: Luna played on', lunaDid.finds === 2, lunaDid);
    const lunaDown = await T1.player('Luna');
    await T1.openParent();
    await T1.parentNav('Familia');
    await T1.shot('server-down-family', 'Solo en la Zona de papás: la línea de estado.');
    note('tablet1 status line with the server stopped:', await T1.text('.s-family__status'));
    await T1.closeParent();
    const pid = await startServer();
    check('the server is back', !!(await ping())?.sync, `group ${pid}`);
    await T1.sync(); await P.sync();
    const lunaP = await P.player('Luna');
    check('phone: Luna\'s play while the server was down arrived', lunaP.finds === lunaDown.finds && lunaP.xp === lunaDown.xp, { phone: lunaP.finds, tablet: lunaDown.finds });
    check('tablet1: back to "ok"', (await T1.state()) === 'ok', await T1.state());
  } else note('no --copy: the "server stops" step is skipped');
  await P.closeParent();
  if (UNTIL < 6) throw 'until';

  // ═════════════ 6 ═════════════
  startChapter(6, 'The parent changes their mind: Sol back to tablet 1, the phone out, the family deleted');
  // STORY_DIAG=1: which of Sol's fields on tablet 2 changed since its last round (they get parked as
  // "avance guardado" when Sol leaves; found: the play-time counters, which tick every 30 s)
  if (process.env.STORY_DIAG && snapAfterSync) {
    const snapA = await solSnap();
    const ch = Object.keys({ ...snapAfterSync, ...snapA }).filter(k => snapAfterSync[k] !== snapA[k]);
    note('DIAG tablet2: Sol fields changed since the last round of chapter 5:', ch.map(k => `${k}: ${snapAfterSync[k]} → ${snapA[k]}`).slice(0, 20).join(' ; ') || 'none');
  }
  // Sol keeps playing on tablet 2 while the parent moves Sol: the play-time counters tick and are not
  // uploaded yet (offline for that minute, so it happens every run, not only by timing)
  await T2.ctx.setOffline(true);
  const ticked = await T2.s(x => { for (let i = 0; i < 3; i++) x.actions.playTick(30); return x.store.get().profiles[x.store.get().activeProfile]?.stats.playSeconds ?? 0; });
  note('tablet2: Sol played 90 s more, not uploaded yet; play seconds', ticked);
  await T1.openParent();
  await T1.parentNav('Familia');
  await T1.tap(T1.page.locator('.s-family__player').filter({ hasText: 'Sol' }).getByRole('button', { name: 'Traer aquí' }), { name: 'Traer aquí (Sol)' });
  await T1.shot('bring-sol', '«¿Traer a Sol aquí?» en la tableta 1.');
  await T1.tap(T1.page.locator('.k-confirm').getByRole('button', { name: 'Sí, traer' }), { name: 'Sí, traer' });
  check('tablet1: Sol plays here again', await T1.until(async () => JSON.stringify(((await T1.local()) ?? []).sort()) === '["Luna","Mar","Sol"]', 15000), JSON.stringify(await T1.local()));
  await T1.wait(600);
  await T1.shot('sol-back', 'Sol vuelve a la tableta 1: tres «Juega aquí».');
  const solBack = await T1.player('Sol');
  const solLast = await T2.player('Sol');
  check('tablet1: Sol came back with everything from tablet 2', solBack.finds === solLast.finds && solBack.xp === solLast.xp, { t1: solBack.finds, t2: solLast.finds });
  await T2.ctx.setOffline(false);
  await T2.sync();
  // nothing real was waiting on tablet 2 (only the play-time counters tick): no "Avance guardado"
  const parkedAfterMove = await T2.s(x => Object.keys(x.store.get().cloud?.parked ?? {}).length);
  check('tablet2: no "avance guardado" after "Traer aquí" (only play time had changed)', parkedAfterMove === 0, parkedAfterMove);
  check('tablet2: Sol was playing → the title', await T2.until(async () => (await T2.stack()).join() === 'title' && (await T2.active()) === null, 8000), `${(await T2.stack()).join()} ${await T2.active()}`);
  const t2t = await T2.toasts();
  check('tablet2: says "Sol ahora juega en otro dispositivo."', t2t.some(t => /Sol ahora juega en otro dispositivo/.test(t)), t2t.join(' | '));
  await T2.shot('sol-left', 'Tableta 2: «Sol ahora juega en otro dispositivo.»; quedó como dispositivo de papás.');
  // the phone leaves the family
  await P.openParent(true);
  await P.parentNav('Familia');
  await P.tap('Más opciones');
  await P.shot('more', '«Más opciones»: desconectar este dispositivo y borrar la familia.');
  await P.tap(P.page.locator('.s-family__more').getByRole('button', { name: 'Desconectar', exact: true }), { name: 'Desconectar (Más opciones)' });
  await P.shot('unlink-confirm', '¿Desconectar este dispositivo? Lo que se queda y lo que se va.');
  await P.tap(P.page.locator('.k-confirm').getByRole('button', { name: 'Desconectar' }), { name: 'Desconectar' });
  check('phone: no longer linked', await P.until(async () => !(await P.s(x => !!x.store.get().cloud)), 8000));
  await P.wait(500);
  await P.shot('unlinked', 'Teléfono desconectado: vuelve la tarjeta «Nube de familia».');
  check('phone: no players left (copies removed)', (await P.names()).length === 0, (await P.names()).join());
  await P.closeParent();
  await P.wait(600);
  await P.shot('phone-title', 'Teléfono sin jugadores: el título de un dispositivo nuevo.');
  // tablet 1 deletes the family
  await T1.tap('Más opciones');
  await T1.tap(T1.page.locator('.s-family__more').getByRole('button', { name: 'Borrar familia' }), { name: 'Borrar familia' });
  await T1.shot('delete-1', 'Primera confirmación.');
  await T1.tap(T1.page.locator('.k-confirm').getByRole('button', { name: 'Sí, seguir' }), { name: 'Sí, seguir' });
  await T1.shot('delete-2', 'Segunda confirmación: «¿Seguro? No se puede deshacer» («Sí, borrar» despierta tras un momento).');
  await T1.wait(1300); // the last "Sí, borrar" ignores taps for a moment after it opens
  await T1.tap(T1.page.locator('.k-confirm').getByRole('button', { name: 'Sí, borrar' }), { name: 'Sí, borrar' });
  check('tablet1: no longer linked', await T1.until(async () => !(await T1.s(x => !!x.store.get().cloud)), 8000));
  await T1.wait(500);
  await T1.shot('deleted', 'Tableta 1: «Se borró la familia de la nube.»; sus tres jugadores siguen.');
  check('tablet1: keeps Luna, Sol and Mar', JSON.stringify(await T1.names()) === '["Luna","Sol","Mar"]', JSON.stringify(await T1.names()));
  const gone = await listing();
  check('the server no longer knows the family (404)', gone.status === 404, gone.status);
  await T1.closeParent();
  await T1.s(x => x.ui.home()); await T1.wait(400);
  await T1.openDay();
  await T1.shot('luna-plays-on', 'Luna sigue jugando en la tableta 1 sin nube.');
  const reqBefore = T1.api.length;
  await T1.play('ch6');
  await T1.wait(3500);
  check('tablet1: unlinked, playing makes no request', T1.api.length === reqBefore, T1.api.slice(reqBefore).map(e => e.path).join(' '));
  // tablet 2 hears it
  await T2.sync();
  check('tablet2: the family is gone ("gone")', (await T2.state()) === 'ok/gone' || /gone/.test(await T2.state()), await T2.state());
  await T2.tap(T2.page.getByRole('button', { name: 'Zona de papás' }).last());
  await T2.pin();
  await T2.parentNav('Familia');
  await T2.shot('gone', 'Tableta 2: «Esta familia ya no está en la nube.» con «Subir la familia otra vez» y «Desconectar».');
  check('tablet2: says the family is no longer in the cloud', /ya no está en la nube/.test(await T2.text('.s-parent__page')), (await T2.text('.s-family__status')));
  await T2.tap(T2.page.locator('.s-family__gone').getByRole('button', { name: 'Desconectar' }), { name: 'Desconectar (gone)' });
  const parkedT2 = await T2.s(x => Object.keys(x.store.get().cloud?.parked ?? {}).map(id => x.store.get().profiles[id]?.name));
  note('tablet2: saved progress ("avance guardado") at the end:', parkedT2.join(', ') || 'none');
  await T2.shot('gone-confirm', parkedT2.length ? '«Hay avance guardado»: desconectar lo descarta (lo dice).' : '¿Desconectar este dispositivo?');
  await T2.tap(T2.page.locator('.k-confirm').getByRole('button', { name: parkedT2.length ? 'Sí, descartar' : 'Desconectar' }), { name: 'confirm unlink' });
  check('tablet2: unlinked', await T2.until(async () => !(await T2.s(x => !!x.store.get().cloud)), 8000));
  await T2.closeParent();
  await T2.wait(600);
  await T2.shot('t2-title', 'Tableta 2 sin familia: un dispositivo nuevo («Jugador nuevo», «Ya tenemos familia»).');
} catch (err) {
  if (err !== 'until') {
    fails++;
    for (const d of devices) await d.shot('FAILED').catch(() => {});
    say('SCRIPT FAILED: ' + String(err?.stack ?? err).split('\n').slice(0, 4).join(' | '));
  }
}
if (shots.length) writeFileSync(join(chapterDir(), 'shots.json'), JSON.stringify(shots, null, 1));

// ───────────── the same checks for every device ─────────────
say('\n━━━━ every device ━━━━');
for (const d of devices) {
  check(`${d.label}: no page error`, d.pageErrors.length === 0, [...new Set(d.pageErrors)].join(' | '));
  check(`${d.label}: no console error`, d.consoleErrors.length === 0, [...new Set(d.consoleErrors)].slice(0, 6).join(' | '));
  check(`${d.label}: no request to another site`, d.foreign.length === 0, [...new Set(d.foreign)].join(' '));
  if (secret) {
    check(`${d.label}: the code in no console message`, !d.consoleAll.some(t => redact(t) !== t));
    check(`${d.label}: the code in no request body`, !d.bodies.some(b => redact(b) !== b));
    check(`${d.label}: the code only in the family path`, d.api.every(e => !e.raw.includes(secret) || e.raw.startsWith(`/api/v1/f/${secret}`)));
  }
  const by = {};
  for (const e of d.api) by[`${e.m} ${e.path.replace(/\/p\/[^/?]+/, '/p/<id>')}`] = (by[`${e.m} ${e.path.replace(/\/p\/[^/?]+/, '/p/<id>')}`] ?? 0) + 1;
  if (d.netDown) note(`${d.label}: ${d.netDown} browser line(s) "Failed to load resource: net::ERR_…" (offline / server stopped: expected)`);
  if (d.http404) note(`${d.label}: ${d.http404} browser line(s) "Failed to load resource: … 404" (wrong codes / a deleted family: expected)`);
  note(`${d.label} requests:`, Object.entries(by).map(([k, v]) => `${k}×${v}`).join(', '));
}
await browser.close();
say(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
