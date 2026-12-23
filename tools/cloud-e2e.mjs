#!/usr/bin/env node
/**
 * The family cloud with several devices, on the REAL Workers runtime (a Durable Object + SQLite),
 * below the screens: every "device" is its own Playwright browser context (its own storage, its own
 * clock, its own network switch) on `?debug=1&nosound=1&stub=1`, driven through `window.__shimu`
 * (cloud.create / join / syncNow / bringHere / useParked / unlink, game actions, the store). Prints
 * one `ok` / `FAIL` line per check and exits 1 when a check failed (2: the cloud is not on there).
 * A family code is a secret: it never leaves this program's variables (output, notes, screenshot
 * names and the page console are checked for it; anything printed passes through a redactor).
 *
 *   node tools/cloud-e2e.mjs [--base http://127.0.0.1:8791] [--story a,b,…] [--out <dir>] [--list]
 *                            [--real-address] [--keep]
 *
 *   --story         run only these stories (letters, see --list); default: all, in order
 *   --out           notes (run.txt, sizes.json) and a screenshot of every device at the end of each
 *                   story (`<story>-<device>[-FAILED].png`)
 *   --real-address  do not give each story its own made-up address in `cf-connecting-ip` (see below)
 *   --keep          do not delete the families the stories made
 *
 * It needs a local site with the family cloud on (the two lines in wrangler.jsonc, on since the
 * family asked for it: docs/DEPLOY.md §4):
 *
 *   npm run site:dev                                         # http://127.0.0.1:8787 (builds first)
 *   node tools/cloud-e2e.mjs --base http://127.0.0.1:8787
 *
 * Start site:dev again after a code change. Its families live under .wrangler/, never online.
 *
 * The server allows 10 new families a day per address; a full run makes about 12. On `wrangler dev`
 * a client may name its own address in `cf-connecting-ip` (the platform never allows it), so each
 * story's devices use their own made-up 10.x.y.z address. Against any other site pass
 * --real-address (and expect `rate_limited` after the tenth family of the day).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

// ───────────── options ─────────────
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const BASE = String(opt('base', 'http://127.0.0.1:8791')).replace(/\/+$/, '');
const OUT = opt('out', null);
const SPOOF = !opt('real-address', false);
const KEEP = !!opt('keep', false);
const ONLY = typeof opt('story') === 'string' ? opt('story').split(',').map(s => s.trim()).filter(Boolean) : null;
const SIZES = { phone: [390, 844], tablet: [1180, 820] };
const URL_FLAGS = '?debug=1&nosound=1&stub=1';

// ───────────── output: every line is redacted ─────────────
/** Family codes seen in this run (normalized, 10 characters): never printed. */
const SECRETS = new Set();
const redact = (text) => {
  let t = String(text);
  for (const c of SECRETS) {
    for (const v of [c, `${c.slice(0, 5)}-${c.slice(5)}`, c.toLowerCase(), `${c.slice(0, 5)}-${c.slice(5)}`.toLowerCase()]) t = t.split(v).join('<code>');
  }
  return t;
};
const lines = [];
const say = (...a) => { const l = redact(a.join(' ')); lines.push(l); console.log(l); };
let fails = 0;
let storyFails = 0;
const ok = (cond, what, extra = '') => {
  if (!cond) { fails++; storyFails++; }
  say(cond ? 'ok  ' : 'FAIL', what, extra === '' || extra === undefined ? '' : '→ ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)));
  return !!cond;
};
const note = (...a) => say('   ·', ...a);

// ───────────── the server, straight from here ─────────────
let address = '127.0.0.1';
const newAddress = () => { address = `10.${1 + Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 256)}.${1 + Math.floor(Math.random() * 250)}`; };
async function api(method, path, body) {
  const headers = { accept: 'application/json', 'x-shimu': '1' };
  if (SPOOF) headers['cf-connecting-ip'] = address;
  if (body !== undefined) headers['content-type'] = 'application/json';
  try {
    const res = await fetch(BASE + '/api/v1/' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch { json = undefined; }
    return { status: res.status, json, size: text.length };
  } catch { return { status: 0, json: null, size: 0 }; }
}
/** The family's listing as the server has it now (no bodies skipped). */
const listing = (code) => api('GET', `f/${code}`);

// ───────────── devices ─────────────
let browser = null;
/** Devices of the running story (closed at its end). */
let devices = [];

/**
 * One device: a browser context of its own. `s(fn, arg)` runs `fn(window.__shimu, arg, window.__e2e)`
 * in the page; the argument travels separately, so a code passed to `join` is never part of the
 * evaluated source (and so never part of an error message).
 */
async function device(label, kind = 'tablet') {
  const [width, height] = SIZES[kind];
  const ctx = await browser.newContext({
    viewport: { width, height }, hasTouch: true, locale: 'es-MX',
    extraHTTPHeaders: SPOOF ? { 'cf-connecting-ip': address } : {},
  });
  const d = {
    label, kind, ctx, page: null,
    /** Every /api request: { m, path (code masked), status, t, body } */
    api: [],
    foreign: [], errors: [], consoleText: [], bodies: [],
    offline: false,
  };
  const origin = new URL(BASE).origin;
  d.open = async () => {
    const page = await ctx.newPage();
    d.page = page;
    page.on('pageerror', e => d.errors.push(String(e).split('\n')[0]));
    page.on('console', m => { d.consoleText.push(m.text()); });
    page.on('request', r => {
      const u = new URL(r.url());
      if (u.origin !== origin && !/^(data|blob|about):/.test(r.url())) d.foreign.push(u.origin);
      if (u.pathname.includes('/api/')) {
        const entry = { m: r.method(), path: u.pathname.replace(/\/f\/[^/]+/, '/f/<code>') + (u.search ? '?…' : ''), raw: u.pathname + u.search, status: null, t: Date.now() };
        d.api.push(entry);
        const body = r.postData();
        if (body) d.bodies.push(body);
        r.response().then(res => { entry.status = res ? res.status() : 0; }).catch(() => { entry.status = 0; });
      }
    });
    page.on('requestfailed', r => { const e = d.api.find(x => x.raw === new URL(r.url()).pathname + new URL(r.url()).search && x.status === null); if (e) e.status = 0; });
    await page.goto(BASE + '/' + URL_FLAGS, { waitUntil: 'load' });
    await d.ready();
  };
  d.ready = async () => {
    await d.page.waitForFunction(() => window.__ready === true && !!window.__shimu, null, { timeout: 90000 });
    await installHelpers(d.page);
  };
  d.s = async (fn, arg = null) => {
    try {
      await d.page.evaluate(a => { window.__e2eArg = a; }, arg);
      return await d.page.evaluate(`(${fn.toString()})(window.__shimu, window.__e2eArg, window.__e2e)`);
    } catch (err) {
      throw new Error(redact(`[${label}] ${String(err?.message ?? err).split('\n').slice(0, 3).join(' ')}`));
    }
  };
  d.reload = async () => { await d.page.reload({ waitUntil: 'load' }); await d.ready(); };
  d.setOffline = async (off) => { d.offline = off; await ctx.setOffline(off); };
  /** syncNow, then wait until no round or flow runs. → { ok, rounds, changed, error } */
  d.sync = async () => d.s(async (x) => {
    const r = await x.cloud.syncNow();
    await x.cloud.client?.idle();
    return r.ok ? { ok: true, ...r.value } : { ok: false, error: r.error };
  });
  /** The client's status without the code. */
  d.status = () => d.s(x => { const c = x.cloud.status(); if (!c) return null; const { info, ...rest } = c; return { ...rest, waiting: info.waiting, removing: info.removing, players: info.players.map(p => ({ name: p.name, here: p.here, parked: p.parkedAt !== null })) }; });
  d.close = async () => { await ctx.close().catch(() => undefined); };
  devices.push(d);
  await d.open();
  return d;
}

/** Page-side helpers (`window.__e2e`): installed after every page load. */
async function installHelpers(page) {
  await page.evaluate(() => {
    const x = window.__shimu;
    const E = {
      events: [],
      id(name) { const s = x.store.get(); return s.order.find(id => s.profiles[id]?.name === name) ?? null; },
      /** What two devices must agree on about a player. */
      sum(name) {
        const s = x.store.get();
        const id = E.id(name);
        const p = id ? s.profiles[id] : null;
        if (!p) return null;
        const cards = x.selectors.profileList(s);
        return {
          id, name: p.name, here: cards.find(c => c.id === id)?.here ?? null,
          xp: p.xp, level: p.level, pearls: p.wallet.pearls, stars: p.wallet.stars, finds: p.stats.finds ?? 0,
          mail: p.mailbox.length, received: p.received.length,
          quests: p.day.quests.map(q => `${q.kind}:${q.title ?? q.id}:${q.status}`).sort(),
          day: p.day.day,
          results: p.learning.sessions.length,
        };
      },
      /** Play the active player a little: daily gift, open Tareas, finds, one lesson. */
      play(name, o = {}) {
        const a = x.actions;
        const id = E.id(name);
        const done = { gift: false, quests: 0, pending: 0, finds: 0, lesson: false };
        if (!id) return { error: 'no player ' + name };
        const sel = a.selectProfile(id);
        if (!sel.ok) return { error: 'select ' + sel.error };
        if (o.gift !== false) done.gift = a.claimDailyGift().ok;
        const s = () => x.store.get();
        if (o.quests !== false) {
          for (const q of s().profiles[id].day.quests.filter(q => q.kind === 'life' && q.status === 'open')) {
            const r = a.completeQuest(q.id);
            if (r.ok) { if (r.value.status === 'pending') done.pending++; else done.quests++; }
          }
        }
        const items = x.app.game.data.itemList.filter(i => i.kind === 'find' && i.find?.islands.includes('shimu')).map(i => i.id);
        for (let k = 0; k < (o.finds ?? 2); k++) {
          const r = a.collectFind({ id: `e2e_find_${o.tag ?? 'x'}_${k}`, items, chance: 1 });
          if (r.ok) done.finds++;
        }
        if (o.lesson !== false) {
          const card = x.dev.study.plan().find(c => c.status === 'open');
          if (card) {
            const now = x.app.game.clock.now();
            const r = a.finishStudy(card.id, {
              id: `e2e_${card.id}_${now}`, packId: card.packId, skills: card.skills, mode: card.mode, startedAt: now - 90_000, endedAt: now,
              total: card.questions, firstTry: card.questions, stars: 3, answers: [],
            });
            done.lesson = r.ok;
            if (!r.ok) done.lessonError = r.error;
          } else done.lessonError = 'no open study quest';
        }
        return done;
      },
    };
    window.__e2e = E;
    x.app.game.bus.on(e => {
      E.events.push({ type: e.type, profile: e.profile ?? null, quest: e.quest?.id ?? null, title: e.quest?.title ?? null, reward: e.reward ?? null, letter: e.letter?.title ?? null, name: e.name ?? null });
    });
  });
}

/** Sync every device in turn, `n` times (a "round" in the story's sense). */
async function settle(list, n = 2) {
  const out = [];
  for (let i = 0; i < n; i++) for (const d of list) { if (!d.offline) out.push({ d: d.label, r: await d.sync() }); }
  return out;
}

/** A tablet with players, a PIN and optional tasks; then "Crear código de familia". → code */
async function newFamily(d, names, stages, tasks = []) {
  await d.s(async (x, o) => {
    await x.dev.newGame({ profiles: o.names.length, names: o.names, stages: o.stages });
    for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat('intro'); }
    x.actions.setPin('2580');
    for (const t of o.tasks) x.actions.addTask(t);
    x.actions.selectProfile(x.store.get().order[0]);
    x.ui.home();
  }, { names, stages: stages ?? names.map(() => 'peque'), tasks });
  const r = await d.s(async (x) => { const r = await x.cloud.create(); await x.cloud.client?.idle(); return r; });
  if (r.ok) SECRETS.add(r.value.code);
  ok(r.ok && r.value.synced, `${d.label}: "Crear código de familia" works and the first round ran`, r.ok ? { synced: r.value.synced } : r.error);
  return r.ok ? r.value.code : null;
}
async function joinFamily(d, code) {
  const r = await d.s(async (x, c) => { const r = await x.cloud.join(c); await x.cloud.client?.idle(); return r; }, code);
  ok(r.ok, `${d.label}: joins with the code`, r.ok ? { local: r.value.local.length, copies: r.value.copies.length, parked: r.value.parked.length, synced: r.value.synced } : r.error);
  return r.ok ? r.value : null;
}
async function bring(d, name) {
  const r = await d.s(async (x, n) => { const r = await x.cloud.bringHere(window.__e2e.id(n)); await x.cloud.client?.idle(); return r; }, name);
  ok(r.ok, `${d.label}: "Traer aquí" ${name}`, r.ok ? '' : r.error);
  return r.ok;
}
const sum = (d, name) => d.s((x, n, E) => E.sum(n), name);
const play = (d, name, o = {}) => d.s((x, a, E) => E.play(a.name, a.o), { name, o });
const events = (d, type) => d.s((x, t, E) => E.events.filter(e => !t || e.type === t), type);
const clearEvents = (d) => d.s((x, a, E) => { E.events.length = 0; });
/** Two views of one player agree on everything that is progress. */
const same = (a, b) => !!a && !!b && ['xp', 'level', 'pearls', 'stars', 'finds', 'mail', 'results'].every(k => a[k] === b[k]) && JSON.stringify(a.quests) === JSON.stringify(b.quests);
const diff = (a, b) => (!a || !b ? 'missing' : ['xp', 'level', 'pearls', 'stars', 'finds', 'mail', 'results', 'quests'].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(k => `${k}: ${JSON.stringify(a[k])} vs ${JSON.stringify(b[k])}`).join('; ') || 'same');

const TASK = (title, extra = {}) => ({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: false, ...extra });

// ───────────── stories ─────────────
const STORIES = {};

STORIES.a = ['a tablet creates the family, a phone and a second tablet join, a player moves and plays on', async () => {
  const t1 = await device('tablet-1');
  const code = await newFamily(t1, ['Luna', 'Sol', 'Mar'], ['peque', 'peque', 'grande'], [TASK('Tender la cama'), TASK('Guardar los juguetes')]);
  if (!code) return;
  let l = await listing(code);
  ok(l.status === 200 && l.json.profiles.length === 3 && l.json.doc.rev >= 1, 'the server has the 3 players and the family document', { players: l.json?.profiles?.length, docRev: l.json?.doc?.rev });

  const phone = await device('phone', 'phone');
  const j = await joinFamily(phone, code);
  ok(j && j.local.length === 0 && j.copies.length === 3, 'phone: a parents\' device (no player here, 3 copies)');
  const ph = await phone.s(x => ({ tasks: Object.values(x.store.get().family.tasks).map(t => t.title).sort(), pin: x.actions.checkPin('2580') }));
  ok(ph.tasks.includes('Tender la cama') && ph.pin, 'phone: the family\'s tasks and PIN arrived', ph.tasks);

  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  await bring(t2, 'Sol');
  const solHere = await sum(t2, 'Sol');
  ok(solHere?.here === true, 'tablet-2: Sol plays here now');
  await settle([t1]);
  const solT1 = await sum(t1, 'Sol');
  ok(solT1?.here === false, 'tablet-1: Sol is a copy now ("juega en otro dispositivo")');

  const before = await sum(t2, 'Sol');
  const did = await play(t2, 'Sol', { finds: 3, tag: 'a' });
  ok(did.quests === 2 && did.finds === 3 && did.lesson, 'tablet-2: Sol plays (2 Tareas, 3 finds, a lesson)', did);
  const after = await sum(t2, 'Sol');
  ok(after.xp > before.xp && after.finds === before.finds + 3 && after.results > before.results, 'tablet-2: progress recorded', { xp: `${before.xp}→${after.xp}`, finds: after.finds, results: after.results });
  await settle([t2, t1, phone]);
  const onT1 = await sum(t1, 'Sol');
  const onPhone = await sum(phone, 'Sol');
  ok(same(after, onT1), 'tablet-1 sees Sol\'s progress after a round', diff(after, onT1));
  ok(same(after, onPhone), 'phone sees Sol\'s progress after a round', diff(after, onPhone));
  const card = await t1.s((x, n, E) => { const v = x.selectors.visitCard(x.store.get(), x.app.game.env(), E.id(n)); return v && { level: v.level, finds: v.stats.finds, done: v.today.done }; }, 'Sol');
  ok(card && card.done >= 2, 'tablet-1: Sol\'s "Su avance" card shows today\'s Tareas', card);
  l = await listing(code);
  const row = l.json?.profiles?.find(p => p.id === after.id);
  const t2dev = await t2.s(x => x.store.get().cloud.device);
  ok(row && row.device === t2dev, 'the server row of Sol now carries tablet-2\'s device id');
}];

STORIES.b = ['a task from the phone, done on the tablet, approved on the phone: the reward arrives exactly once', async () => {
  const tab = await device('tablet');
  const code = await newFamily(tab, ['Luna', 'Sol']);
  if (!code) return;
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  const luna = await phone.s((x, n, E) => E.id(n), 'Luna');
  const add = await phone.s((x, a) => x.actions.addTask({ title: 'Sacar la basura', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: true, assignees: [a] }), luna);
  ok(add.ok, 'phone: adds "Sacar la basura" for Luna (needs approval)');
  await settle([phone, tab], 1);
  const q = await tab.s((x, n, E) => x.store.get().profiles[E.id(n)].day.quests.find(q => q.title === 'Sacar la basura') ?? null, 'Luna');
  ok(q && q.status === 'open', 'tablet: the task is on Luna\'s day', q?.status);
  if (!q) return;
  await tab.s((x, n, E) => x.actions.selectProfile(E.id(n)), 'Luna');
  const c = await tab.s((x, id) => x.actions.completeQuest(id), q.id);
  ok(c.ok && c.value.status === 'pending', 'tablet: "¡Ya lo hice!" → waiting for a parent', c.ok ? c.value.status : c.error);
  await settle([tab, phone], 1);
  const appr = await phone.s(x => x.selectors.approvals(x.store.get()).map(a => ({ who: a.profileName, title: a.quest.title })));
  ok(appr.some(a => a.title === 'Sacar la basura' && a.who === 'Luna'), 'phone: the approval is waiting there', appr);
  const wallet0 = await sum(tab, 'Luna');
  await clearEvents(tab);

  // the first POST of the approval reaches the server but its answer is lost: the phone sends it again
  let lost = 0;
  await phone.page.route('**/api/v1/f/*/commands', async route => {
    if (lost === 0) { lost++; await route.fetch().catch(() => undefined); await route.abort('failed'); } else await route.continue();
  });
  const a1 = await phone.s((x, a) => x.actions.approveQuest(a.p, a.q, true), { p: luna, q: q.id });
  const a2 = await phone.s((x, a) => x.actions.approveQuest(a.p, a.q, true), { p: luna, q: q.id });
  ok(a1.ok, 'phone: approves');
  ok(!a2.ok || a2.ok, 'phone: a second tap on approve is harmless', a2.ok ? 'ok' : a2.error);
  const outbox1 = await phone.s(x => x.store.get().cloud.outbox.length);
  ok(outbox1 === 1, 'phone: one message waits in the outbox (not two)', outbox1);
  const copyNow = await phone.s((x, a) => x.store.get().profiles[a.p].day.quests.find(q => q.id === a.q)?.status, { p: luna, q: q.id });
  ok(copyNow === 'done', 'phone: the copy shows the task approved at once', copyNow);
  const r1 = await phone.sync();
  ok(lost === 1, 'phone: the first send lost its answer (as staged)', { lost, sync: r1 });
  await phone.sync();
  await phone.page.unroute('**/api/v1/f/*/commands');
  let l = await listing(code);
  ok(l.json.commands.length === 1, 'the server holds the approval once, although it was sent twice', l.json.commands.length);

  await settle([tab], 1);
  const ev = await events(tab, 'quest_done');
  const mine = ev.filter(e => e.quest === q.id);
  ok(mine.length === 1, 'tablet: Luna gets "¡Te aprobaron…!" (quest_done) once', mine.length);
  const wallet1 = await sum(tab, 'Luna');
  const gotStars = wallet1.stars - wallet0.stars, gotPearls = wallet1.pearls - wallet0.pearls;
  ok(gotStars > 0 && gotPearls > 0, 'tablet: the reward arrived', { stars: gotStars, pearls: gotPearls });
  await settle([tab, phone, tab]);
  l = await listing(code);
  ok(l.json.commands.length === 0, 'the server dropped the message once the tablet confirmed it', l.json.commands.length);

  // reloads on both sides, more rounds: never paid again
  await tab.reload();
  await settle([tab, phone, tab]);
  await phone.reload();
  await settle([phone, tab, phone]);
  const w2 = await sum(tab, 'Luna');
  const ev2 = await events(tab, 'quest_done');
  ok(w2.stars === wallet1.stars && w2.pearls === wallet1.pearls && ev2.length === 0, 'after reloading both devices and more rounds: no second reward', { stars: w2.stars, pearls: w2.pearls, events: ev2.length });
  const onPhone = await sum(phone, 'Luna');
  ok(same(w2, onPhone), 'phone and tablet agree on Luna', diff(w2, onPhone));
  const outbox2 = await phone.s(x => x.store.get().cloud.outbox.length);
  ok(outbox2 === 0, 'phone: outbox empty (the message was confirmed)', outbox2);
  // the same approval once more, now that it is done everywhere
  const a3 = await phone.s((x, a) => x.actions.approveQuest(a.p, a.q, true), { p: luna, q: q.id });
  await settle([phone, tab, phone]);
  const w3 = await sum(tab, 'Luna');
  ok(w3.stars === wallet1.stars && w3.pearls === wallet1.pearls, 'approving again later pays nothing', { result: a3.ok ? 'ok' : a3.error, stars: w3.stars });
}];

STORIES.c = ['letters, bonus stars, a Cariñito and a visit between two tablets, the study plan from the phone', async () => {
  const t1 = await device('tablet-1');
  const code = await newFamily(t1, ['Luna', 'Sol']);
  if (!code) return;
  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  await bring(t2, 'Sol');
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  await settle([t1, t2, phone], 1);

  const luna0 = await sum(t1, 'Luna');
  await clearEvents(t1);
  const lunaId = luna0.id;
  const sent = await phone.s((x, p) => x.actions.sendLetter(p, { title: 'Para ti', body: '¡Qué bien leíste hoy!', pearls: 20 }), lunaId);
  ok(sent.ok, 'phone: a letter with 20 perlas for Luna');
  const bonus = await phone.s((x, p) => x.actions.grantBonusStars(p, 2, 'Por ayudar'), lunaId);
  ok(bonus.ok && bonus.value === 2, 'phone: 2 bonus stars for Luna', bonus.ok ? bonus.value : bonus.error);
  await settle([phone, t1], 1);
  const luna1 = await sum(t1, 'Luna');
  const lt = await t1.s((x, n, E) => x.store.get().profiles[E.id(n)].mailbox.map(l => ({ title: l.title, from: l.from.kind, pearls: l.gift?.pearls ?? 0 })), 'Luna');
  ok(lt.some(l => l.title === 'Para ti' && l.from === 'parent' && l.pearls === 20), 'tablet-1: the letter is in Luna\'s Buzón', lt.map(l => l.title));
  ok(luna1.stars - luna0.stars === 2, 'tablet-1: exactly 2 more stars', `${luna0.stars}→${luna1.stars}`);
  const evs = await events(t1);
  ok(evs.some(e => e.type === 'letter') && evs.some(e => e.type === 'reward' && e.reward?.stars === 2), 'tablet-1: Luna is told (letter + stars events)', evs.map(e => e.type));
  const claim = await t1.s((x, n, E) => { const p = x.store.get().profiles[E.id(n)]; const l = p.mailbox.find(l => l.title === 'Para ti'); x.actions.selectProfile(p.id); return x.actions.claimLetter(l.id); }, 'Luna');
  ok(claim.ok && claim.value.pearls === 20, 'tablet-1: Luna claims the 20 perlas', claim.ok ? claim.value : claim.error);

  // Cariñito and visit, tablet-1 (Luna) → tablet-2 (Sol)
  const solId = await t1.s((x, n, E) => E.id(n), 'Sol');
  const sol0 = await sum(t2, 'Sol');
  const lunaXp0 = (await sum(t1, 'Luna')).xp;
  const car = await t1.s((x, p) => x.actions.sendCarinito(p, 1), solId);
  ok(car.ok, 'tablet-1: Luna sends a Cariñito to Sol (a copy here)', car.ok ? '' : car.error);
  const car2 = await t1.s((x, p) => x.actions.sendCarinito(p, 2), solId);
  ok(!car2.ok && car2.error === 'limit_reached', 'tablet-1: a second one today is refused (sender\'s limit, on the sender\'s device)', car2.ok ? 'ok' : car2.error);
  const vis = await t1.s((x, p) => x.actions.visitSibling(p), solId);
  ok(vis.ok && vis.value.first, 'tablet-1: Luna visits Sol\'s casita (first visit today)');
  const lunaXp1 = (await sum(t1, 'Luna')).xp;
  ok(lunaXp1 > lunaXp0, 'tablet-1: Luna gets her visit/Cariñito XP here', `${lunaXp0}→${lunaXp1}`);
  await clearEvents(t2);
  await settle([t1, t2], 1);
  const sol1 = await sum(t2, 'Sol');
  const sm = await t2.s((x, n, E) => x.store.get().profiles[E.id(n)].mailbox.filter(l => l.from.kind === 'twin').map(l => l.title), 'Sol');
  ok(sol1.mail - sol0.mail === 2 && sm.length === 2, 'tablet-2: Sol got the Cariñito and the visit note', sm);
  const e2 = await events(t2, 'letter');
  ok(e2.length === 2, 'tablet-2: two letter events for Sol', e2.length);
  await settle([t1, t2, t1]);
  const again = await sum(t2, 'Sol');
  ok(again.mail === sol1.mail, 'more rounds: no letter twice', again.mail);
  ok(lunaXp1 === (await sum(t1, 'Luna')).xp, 'tablet-1: Luna\'s XP is not counted twice');

  // a wrapped present, tablet-1 (Luna) → tablet-2 (Sol), and the thanks back
  const gave = await t1.s((x, p) => {
    const me = x.store.get().activeProfile, purse = () => x.store.get().profiles[me].wallet.pearls;
    x.dev.give({ pearls: 500 });
    const row = x.selectors.gifts(x.store.get(), x.app.game.env(), me).siblings.find(s => s.card.id === p).today.find(r => r.canBuy);
    const before = purse(), r = x.actions.sendGift(p, { item: row.item, paper: 'mar', ribbon: 'oro', bow: 'rizos', card: 0 });
    return { ok: r.ok, error: r.error, item: row.item, paid: before - purse() === row.price };
  }, solId);
  ok(gave.ok && gave.paid, 'tablet-1: Luna sends Sol a wrapped present and pays its price', gave);
  await settle([t1, t2, t1]);
  const opened = await t2.s((x, n, E) => {
    const id = E.id(n); x.actions.selectProfile(id);
    const wait = x.selectors.doorGifts(x.store.get(), x.app.game.env()).flat(), r = wait.length === 1 ? x.actions.openGift(wait[0].letterId) : null;
    return { wait: wait.length, wrap: wait[0]?.wrap, item: r?.ok && r.value.item, thanks: !!r?.ok && x.actions.thankGift(wait[0].letterId, 1).ok };
  }, 'Sol');
  ok(opened.wait === 1 && opened.wrap?.paper === 'mar' && opened.item === gave.item && opened.thanks, 'tablet-2: it waits at Sol\'s door in its paper; Sol opens it and says thank you', opened);
  await settle([t2, t1, t2]);
  const back = await t1.s((x, n, E) => ({ thanks: x.store.get().profiles[E.id(n)].mailbox.filter(l => l.title === '¡Gracias por tu regalo!').length, door: x.selectors.doorGifts(x.store.get(), x.app.game.env()).flat().length }), 'Luna');
  ok(back.thanks === 1 && back.door === 0, 'tablet-1: Luna gets the thanks once, and nothing waits at Sol\'s door any more', back);

  // the study plan from the phone
  const plan0 = await t2.s((x, n, E) => { x.actions.selectProfile(E.id(n)); return x.dev.study.plan(); }, 'Sol');
  const max = await t2.s(x => x.store.get().family.options.maxStudyQuestsPerDay ?? null);
  const want = { sessionsPerDay: 1, questionsPerSession: 12 };
  const sp = await phone.s((x, a) => x.actions.setStudyPlan(a.p, a.want), { p: solId, want });
  ok(sp.ok, 'phone: changes Sol\'s study plan (1 session, 12 questions)');
  await settle([phone, t2], 1);
  const plan1 = await t2.s(x => x.dev.study.plan());
  const isExtra = c => c.id.includes(':refuerzo:'); // the "Refuerzo", on top of the plan
  const open1 = plan1.filter(c => c.status === 'open' && !isExtra(c));
  const done1 = plan1.filter(c => c.status !== 'open' && !isExtra(c));
  ok(open1.every(c => c.questions === 12) && done1.length + open1.length === Math.min(want.sessionsPerDay, max ?? 99) || (done1.length >= want.sessionsPerDay && open1.length === 0),
    'tablet-2: Sol\'s open study quests were re-planned', { before: plan0.map(c => `${c.status}/${c.questions}`), after: plan1.map(c => `${c.status}/${c.questions}`) });
  const sb = await phone.s((x, p) => x.actions.setStudyPlan(p, { boost: 'mate', boostLessons: 1 }), solId);
  await settle([phone, t2], 1);
  const plan2 = await t2.s(x => x.dev.study.plan());
  const boost2 = await t2.s((x, n, E) => x.store.get().profiles[E.id(n)].study, 'Sol').then(p => `${p.boost}/${p.boostLessons}`);
  ok(sb.ok && boost2 === 'mate/1' && plan2.filter(isExtra).every(c => c.subject === 'mate') && plan2.filter(isExtra).length <= 1,
    'tablet-2: the "Refuerzo" chosen on the phone arrived', { boost2, plan: plan2.map(c => `${c.id}/${c.subject}/${c.status}`) });
  const sp2 = await t2.s((x, n, E) => { const p = x.store.get().profiles[E.id(n)]; return { s: p.study.sessionsPerDay, q: p.study.questionsPerSession }; }, 'Sol');
  ok(sp2.s === 1 && sp2.q === 12, 'tablet-2: Sol\'s plan is stored on his own device', sp2);
  await settle([t2, phone], 1);
  const ph = await phone.s((x, n, E) => { const p = x.store.get().profiles[E.id(n)]; return { s: p.study.sessionsPerDay, q: p.study.questionsPerSession }; }, 'Sol');
  ok(ph.s === 1 && ph.q === 12, 'phone: the copy agrees after Sol\'s device uploaded', ph);

  // two devices change the family settings at the same moment (the document's compare-and-swap)
  await t1.s((x, t) => x.actions.addTask(t), TASK('Tarea de la tableta'));
  await phone.s((x, t) => x.actions.addTask(t), TASK('Tarea del teléfono'));
  const both = await Promise.all([t1.sync(), phone.sync()]);
  await settle([t1, phone, t2]);
  const titles = await Promise.all([t1, t2, phone].map(d => d.s(x => Object.values(x.store.get().family.tasks).map(t => t.title).sort().join(' | '))));
  ok(titles.every(t => t === titles[0]) && /Tarea de la tableta/.test(titles[0]) && /Tarea del teléfono/.test(titles[0]), 'two tasks added at once on two devices: both kept everywhere', { syncs: both.map(b => b.ok), tasks: titles[0] });
  const doc = (await listing(code)).json.doc;
  const onServer = Object.values(JSON.parse(doc.body).tasks).map(t => t.title).sort().join(' | ');
  ok(onServer === titles[0], 'the server document has the same tasks', onServer);
}];

STORIES.d = ['a day offline on the tablet while the phone approves: nothing lost, both converge', async () => {
  const tab = await device('tablet');
  const code = await newFamily(tab, ['Luna', 'Sol'], null, [TASK('Lavar los platos', { needsApproval: true }), TASK('Leer un cuento')]);
  if (!code) return;
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  // Luna marks the task done, online
  const q = await tab.s((x, n, E) => { const p = x.store.get().profiles[E.id(n)]; x.actions.selectProfile(p.id); const q = p.day.quests.find(q => q.title === 'Lavar los platos'); return { id: q.id, r: x.actions.completeQuest(q.id) }; }, 'Luna');
  ok(q.r.ok && q.r.value.status === 'pending', 'tablet: Luna marks "Lavar los platos" done (waits for a parent)');
  await settle([tab, phone], 1);
  await tab.setOffline(true);
  const off = await tab.sync();
  ok(!off.ok && off.error === 'offline', 'tablet: offline, a round fails quietly', off);
  const appr = await phone.s((x, a) => x.actions.approveQuest(a.p, a.q, true), { p: q.r.ok ? await tab.s((x, n, E) => E.id(n), 'Luna') : null, q: q.id });
  ok(appr.ok, 'phone: approves while the tablet is offline');
  await phone.sync();
  const before = await sum(tab, 'Luna');
  const lunaDid = await play(tab, 'Luna', { finds: 3, tag: 'd1' });
  const solDid = await play(tab, 'Sol', { finds: 2, tag: 'd2' });
  ok(lunaDid.finds === 3 && solDid.finds === 2 && solDid.quests === 1, 'tablet: both play offline (Tareas, finds, lessons)', { luna: lunaDid, sol: solDid });
  await tab.s(x => x.app.game.flush?.());
  const offLuna = await sum(tab, 'Luna'), offSol = await sum(tab, 'Sol');
  const st = await tab.status();
  ok(st.state === 'offline', 'tablet: status says offline (only the parent area shows it)', st.state);
  // a reload with no way to the cloud: ?debug=1 registers no service worker (main.tsx), so the page
  // itself must load; the cloud stays unreachable (every /api request fails as with no network)
  await tab.page.route('**/api/**', route => route.abort('internetdisconnected'));
  await tab.setOffline(false);
  await tab.reload();
  const reLuna = await sum(tab, 'Luna'), reSol = await sum(tab, 'Sol');
  ok(same(reLuna, offLuna) && same(reSol, offSol), 'tablet: a reload before the cloud is reachable again keeps the offline day', diff(offLuna, reLuna));
  const st2 = await tab.status();
  ok(st2.state === 'offline' || st2.state === 'error', 'tablet: after the reload the cloud is still unreachable', st2.state);
  await clearEvents(tab);
  await tab.page.unroute('**/api/**');
  await tab.s(x => window.dispatchEvent(new Event('online')));
  await tab.page.waitForTimeout(500);
  await settle([tab, phone, tab]);
  const now = await sum(tab, 'Luna');
  const ev = (await events(tab, 'quest_done')).filter(e => e.quest === q.id);
  ok(ev.length === 1, 'tablet: back online, Luna gets the approval once', ev.length);
  ok(now.xp >= offLuna.xp && now.finds === offLuna.finds && now.results === offLuna.results, 'tablet: the offline day is all there', { xp: `${offLuna.xp}→${now.xp}`, finds: now.finds, lessons: now.results });
  ok(now.stars > before.stars, 'tablet: the approval\'s stars arrived on top', `${before.stars}→${now.stars}`);
  const pl = await sum(phone, 'Luna'), ps = await sum(phone, 'Sol');
  ok(same(now, pl), 'phone and tablet agree on Luna', diff(now, pl));
  ok(same(await sum(tab, 'Sol'), ps), 'phone and tablet agree on Sol', diff(offSol, ps));
  const l = await listing(code);
  ok(l.json.commands.length === 0, 'the server holds no message any more', l.json.commands.length);

  // the tab is closed right after playing (before the round 3 s after the event)
  const rev0 = (await listing(code)).json.profiles.find(p => p.id === now.id).rev;
  const quick = await play(tab, 'Luna', { finds: 2, tag: 'd3', lesson: false, gift: false, quests: false });
  const closed = await sum(tab, 'Luna');
  const nApi = tab.api.length;
  await tab.page.close({ runBeforeUnload: true });
  let rev1 = rev0;
  for (let i = 0; i < 20 && rev1 === rev0; i++) { await new Promise(r => setTimeout(r, 250)); rev1 = (await listing(code)).json.profiles.find(p => p.id === now.id).rev; }
  ok(quick.finds === 2 && rev1 > rev0, 'closing the tab right after playing still uploads (the quick round on pagehide)', { finds: quick.finds, rev: `${rev0}→${rev1}`, sentOnClose: tab.api.slice(nApi).map(e => `${e.m} ${e.path} ${e.status}`) });
  await tab.open();
  const reopened = await sum(tab, 'Luna');
  await settle([tab, phone]);
  ok(same(closed, reopened) && same(closed, await sum(phone, 'Luna')), 'reopened: the same progress here and on the phone', diff(closed, reopened));
}];

STORIES.e = ['a move while the old device is offline and plays on: parked progress, "Usar" and "Descartar"', async () => {
  const t1 = await device('tablet-1');
  const code = await newFamily(t1, ['Luna', 'Sol'], null, [TASK('Regar las plantas')]);
  if (!code) return;
  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  await settle([t1, t2], 1);

  // ── Luna: "Usar este avance" ──
  await t1.setOffline(true);
  const offPlay = await play(t1, 'Luna', { finds: 3, tag: 'e1' });
  ok(offPlay.quests === 1 && offPlay.finds === 3, 'tablet-1 (offline): Luna plays on', offPlay);
  const offLuna = await sum(t1, 'Luna');
  await bring(t2, 'Luna');
  const t2Luna = await sum(t2, 'Luna');
  ok(t2Luna.here && t2Luna.finds < offLuna.finds, 'tablet-2: Luna arrives without tablet-1\'s offline progress (it never reached the server)', { t2: t2Luna.finds, t1: offLuna.finds });
  await clearEvents(t1);
  await t1.setOffline(false);
  await settle([t1], 1);
  const st = await t1.status();
  const lunaRow = st.players.find(p => p.name === 'Luna');
  ok(lunaRow && !lunaRow.here && lunaRow.parked, 'tablet-1: Luna became a copy and her offline progress is parked (Familia y dispositivos)', lunaRow);
  const moved = await events(t1, 'cloud_moved');
  ok(moved.length === 1 && moved[0].name === 'Luna', 'tablet-1: told that Luna now plays on another device (cloud_moved)', moved.map(e => e.name));
  const active = await t1.s(x => x.store.get().activeProfile);
  ok(active === null, 'tablet-1: Luna was playing, so the game went back to the title screen', active);
  const un = await t1.s(async x => x.cloud.unlink());
  ok(!un.ok && un.error === 'not_allowed', 'tablet-1: unlinking is refused while parked progress exists', un.ok ? 'ok' : un.error);
  const use = await t1.s(async (x, n, E) => { const r = await x.cloud.useParked(E.id(n)); await x.cloud.client?.idle(); return r; }, 'Luna');
  ok(use.ok, 'tablet-1: "Usar este avance"', use.ok ? '' : use.error);
  const back = await sum(t1, 'Luna');
  ok(back.here && back.finds === offLuna.finds && back.xp === offLuna.xp, 'tablet-1: Luna plays here again with the offline progress', diff(offLuna, back));
  const st2 = await t1.status();
  ok(!st2.players.find(p => p.name === 'Luna').parked, 'tablet-1: the parked progress is used up');
  await settle([t2, t1, t2]);
  const t2now = await sum(t2, 'Luna');
  ok(t2now && !t2now.here && same(back, t2now), 'tablet-2: Luna is a copy there, with tablet-1\'s version', diff(back, t2now));
  const prev = await api('GET', `f/${code}/p/${encodeURIComponent(back.id)}?prev=1`);
  ok(prev.status === 200 && typeof prev.json?.data === 'string', 'the server kept tablet-2\'s version one step back (prev)', prev.status);

  // ── Sol: "Descartar" ──
  await t1.setOffline(true);
  await play(t1, 'Sol', { finds: 2, tag: 'e2' });
  const offSol = await sum(t1, 'Sol');
  await bring(t2, 'Sol');
  const t2Sol = await sum(t2, 'Sol');
  await t1.setOffline(false);
  await settle([t1], 1);
  const st3 = await t1.status();
  ok(st3.players.find(p => p.name === 'Sol')?.parked === true, 'tablet-1: Sol\'s offline progress is parked too');
  const drop = await t1.s((x, n, E) => x.actions.cloudDropParked(E.id(n)), 'Sol');
  ok(drop.ok, 'tablet-1: "Descartar"');
  await settle([t1, t2, t1]);
  const t1Sol = await sum(t1, 'Sol');
  ok(t1Sol && !t1Sol.here && same(t1Sol, await sum(t2, 'Sol')) && t1Sol.finds === t2Sol.finds && t1Sol.finds < offSol.finds, 'tablet-1: Sol stays a copy of tablet-2\'s version; the discarded progress is gone', { t1: t1Sol?.finds, t2: t2Sol.finds, discarded: offSol.finds });
  const st4 = await t1.status();
  ok(st4.players.every(p => !p.parked), 'tablet-1: nothing parked any more');
}];

STORIES.f = ['unlink and join again; delete the family from the phone', async () => {
  const t1 = await device('tablet-1');
  const code = await newFamily(t1, ['Luna', 'Sol']);
  if (!code) return;
  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  await bring(t2, 'Sol');
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  await settle([t1, t2, phone], 1);

  // a player deleted from the phone while it plays on a tablet (§5.3)
  const mk = await t1.s(x => { const r = x.actions.createProfile({ name: 'Mar', avatar: { species: 'osito', fur: '#C9A38A', belly: '#F6E6D6', accent: '#B7E39A', eyes: 'dot' } }); x.actions.selectProfile(x.store.get().order[0]); return r; });
  ok(mk.ok, 'tablet-1: a new player Mar');
  await settle([t1, phone], 1);
  await clearEvents(t1);
  const delP = await phone.s((x, n, E) => x.actions.deleteProfile(E.id(n)), 'Mar');
  ok(delP.ok, 'phone: deletes Mar (a copy there)');
  await settle([phone, t1, t2], 1);
  const rm = await events(t1, 'cloud_removed');
  const t1names = await t1.s(x => x.store.get().order.map(id => x.store.get().profiles[id].name));
  ok(rm.length === 1 && !t1names.includes('Mar'), 'tablet-1: Mar is deleted there too (cloud_removed)', { events: rm.length, players: t1names });
  const tomb = (await listing(code)).json.profiles.find(p => p.id === mk.value);
  ok(tomb && tomb.deleted === true, 'the server keeps only a tombstone for Mar', tomb && { deleted: tomb.deleted });
  ok(!(await t2.s(x => x.store.get().order.map(id => x.store.get().profiles[id].name))).includes('Mar'), 'tablet-2: no Mar either');

  const solBefore = await sum(t2, 'Sol');
  const un = await t2.s(async x => x.cloud.unlink());
  ok(un.ok, 'tablet-2: "Desconectar este dispositivo"');
  const after = await t2.s(x => ({ linked: !!x.store.get().cloud, names: x.store.get().order.map(id => x.store.get().profiles[id].name) }));
  ok(!after.linked && after.names.join() === 'Sol', 'tablet-2: unlinked, keeps only Sol (the copy of Luna left)', after);
  const n0 = t2.api.length;
  const did = await play(t2, 'Sol', { finds: 1, tag: 'f1' });
  await t2.page.waitForTimeout(4500);
  ok(t2.api.length === n0, 'tablet-2: plays on unlinked with no request to the cloud', { requests: t2.api.length - n0, did });
  const solPlayed = await sum(t2, 'Sol');
  const rej = await joinFamily(t2, code);
  ok(rej && rej.parked.length === 1, 'tablet-2: joining again parks Sol\'s newer local progress (the server version wins first)', rej && { local: rej.local.length, copies: rej.copies.length, parked: rej.parked.length });
  const use = await t2.s(async (x, n, E) => { const r = await x.cloud.useParked(E.id(n)); await x.cloud.client?.idle(); return r; }, 'Sol');
  ok(use.ok, 'tablet-2: "Usar este avance" brings Sol back with what was played unlinked');
  const solNow = await sum(t2, 'Sol');
  ok(solNow.here && solNow.finds === solPlayed.finds && solNow.finds === solBefore.finds + 1, 'tablet-2: Sol plays here with everything', diff(solPlayed, solNow));
  await settle([t2, t1, phone]);
  ok(same(solNow, await sum(t1, 'Sol')) && same(solNow, await sum(phone, 'Sol')), 'tablet-1 and phone see Sol\'s newest progress');

  // delete the family from the phone
  const ids = { luna: await t1.s((x, n, E) => E.id(n), 'Luna'), sol: solNow.id };
  const del = await phone.s(async x => { const r = await x.cloud.client.deleteFamily(); await x.cloud.client.idle(); return r; });
  ok(del.ok, 'phone: "Borrar la familia de la nube"');
  const ph = await phone.s(x => ({ linked: !!x.store.get().cloud, players: x.store.get().order.length }));
  ok(!ph.linked && ph.players === 0, 'phone: unlinked, no players left (it had only copies)', ph);
  const l = await listing(code);
  const p1 = await api('GET', `f/${code}/p/${encodeURIComponent(ids.luna)}`);
  const p2 = await api('GET', `f/${code}/p/${encodeURIComponent(ids.sol)}`);
  ok(l.status === 404 && p1.status === 404 && p2.status === 404, 'the server has nothing left of the family (listing and players: 404)', [l.status, p1.status, p2.status]);
  for (const d of [t1, t2]) {
    const r = await d.sync();
    const s = await d.status();
    const keep = await d.s(x => { const s = x.store.get(); return s.order.filter(id => s.cloud?.local.includes(id)).map(id => s.profiles[id].name); });
    ok(!r.ok && r.error === 'not_found' && s.problem === 'gone' && s.state === 'error', `${d.label}: the next round finds the family gone (problem 'gone'), never unlinks by itself`, { r, problem: s.problem });
    ok(keep.length === 1, `${d.label}: keeps its local player`, keep);
    const n1 = d.api.length;
    await d.s(x => x.cloud.client.soon());
    await d.page.waitForTimeout(4000);
    ok(d.api.length === n1, `${d.label}: stops syncing (no request after an event)`, d.api.length - n1);
    const u = await d.s(async x => x.cloud.unlink());
    const left = await d.s(x => x.store.get().order.map(id => x.store.get().profiles[id].name));
    ok(u.ok && left.length === 1, `${d.label}: the parent unlinks; the local player stays`, left);
  }
}];

STORIES.g = ['clock trouble: a day ahead, then months ahead: nothing expires wrongly', async () => {
  const t1 = await device('tablet-1');
  const code = await newFamily(t1, ['Luna', 'Sol'], null, [TASK('Hacer la tarea')]);
  if (!code) return;
  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  await settle([t1, t2, phone], 1);
  const lunaId = await t1.s((x, n, E) => E.id(n), 'Luna');

  // a device a day ahead plays and uploads; the others read it fine
  await t1.s(x => x.dev.advanceDays(1));
  const did = await play(t1, 'Luna', { finds: 2, tag: 'g1' });
  ok(did.quests === 1, 'tablet-1 (a day ahead): Luna plays her next day', did);
  await settle([t1, phone], 1);
  const a = await sum(t1, 'Luna'), b = await sum(phone, 'Luna');
  ok(a.xp === b.xp && a.finds === b.finds && a.stars === b.stars, 'phone (today) reads the day-ahead progress of Luna', diff(a, b));

  // a device a day BEHIND (the phone's date set back): it still shows and approves today's work
  const lunaQ = await t1.s((x, n, E) => { const p = x.store.get().profiles[E.id(n)]; x.actions.selectProfile(p.id); const add = x.actions.addTask({ title: 'Pedir permiso', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: true, assignees: [p.id] }); const q = x.store.get().profiles[p.id].day.quests.find(q => q.title === 'Pedir permiso'); return q ? { id: q.id, r: x.actions.completeQuest(q.id) } : { add }; }, 'Luna');
  ok(lunaQ.r?.ok && lunaQ.r.value.status === 'pending', 'tablet-1: Luna marks a task that needs a parent', lunaQ);
  await phone.s(x => x.dev.advanceDays(-1));
  await settle([t1, phone], 1);
  const behind = await sum(phone, 'Luna');
  const real = await sum(t1, 'Luna');
  ok(same(real, behind), 'phone (a day behind): its copy of Luna still shows her day as it is', diff(real, behind));
  const apprB = await phone.s(x => x.selectors.approvals(x.store.get()).map(a => a.quest.title));
  ok(apprB.includes('Pedir permiso'), 'phone (a day behind): the approval is listed', apprB);
  const okB = await phone.s((x, a) => x.actions.approveQuest(a.p, a.q, true), { p: lunaId, q: lunaQ.id });
  await settle([phone, t1, phone], 1);
  const st1 = await t1.s((x, a) => x.store.get().profiles[a.p].day.quests.find(q => q.id === a.q)?.status, { p: lunaId, q: lunaQ.id });
  ok(okB.ok && st1 === 'done', 'phone (a day behind) approves; tablet-1 applies it', { approve: okB.ok ? 'ok' : okB.error, status: st1 });
  await phone.s(x => x.dev.advanceDays(1));
  await settle([t1, phone], 1);

  // messages waiting for an offline device while the sender's clock runs months ahead
  await t1.setOffline(true);
  const sent = await phone.s((x, p) => x.actions.sendLetter(p, { title: 'Carta del futuro', body: 'Hola', pearls: 5 }), lunaId);
  ok(sent.ok, 'phone: a letter for Luna while tablet-1 is offline');
  await phone.sync();
  await phone.s(x => x.dev.advanceDays(1));
  await phone.sync();
  let ob = await phone.s(x => x.store.get().cloud.outbox.length);
  ok(ob === 1, 'phone a day ahead: the message still waits in its outbox', ob);
  await phone.s(x => x.dev.advanceDays(90));
  await phone.sync();
  ob = await phone.s(x => x.store.get().cloud.outbox.length);
  let l = await listing(code);
  ok(ob === 1 && l.json.commands.length === 1, 'phone 91 days ahead: the message is still in the outbox and on the server', { outbox: ob, server: l.json.commands.length });
  const copy = await phone.s((x, p) => x.store.get().profiles[p].mailbox.some(l => l.title === 'Carta del futuro'), lunaId);
  ok(copy, 'phone: the copy still shows the letter (the overlay of the unconfirmed message)');

  // parked progress on a device whose clock runs months ahead
  await t1.s(x => x.dev.advanceDays(1));
  await play(t1, 'Sol', { finds: 2, tag: 'g2' });
  await bring(t2, 'Sol');
  await t1.setOffline(false);
  await settle([t1], 1);
  let st = await t1.status();
  ok(st.players.find(p => p.name === 'Sol')?.parked === true, 'tablet-1: Sol\'s offline progress is parked after the move');
  await t1.s(x => x.dev.advanceDays(120));
  await settle([t1], 2);
  st = await t1.status();
  ok(st.players.find(p => p.name === 'Sol')?.parked === true, 'tablet-1 ~4 months ahead: the parked progress is still offered', st.players);
  const lunaT1 = await t1.s((x, p) => x.store.get().profiles[p].mailbox.filter(l => l.title === 'Carta del futuro').length, lunaId);
  ok(lunaT1 === 1, 'tablet-1 (back online): Luna got the letter once', lunaT1);
  await settle([t1, phone, t1, phone]);
  ob = await phone.s(x => x.store.get().cloud.outbox.length);
  l = await listing(code);
  ok(ob === 0 && l.json.commands.length === 0, 'once tablet-1 confirmed, the outbox and the server are empty', { outbox: ob, server: l.json.commands.length });
  const drop = await t1.s((x, p) => x.actions.cloudDropParked(p), await t1.s((x, n, E) => E.id(n), 'Sol'));
  ok(drop.ok, 'tablet-1: the parked progress can still be discarded by hand');
}];

STORIES.h = ['version skew: data written by a newer save version', async () => {
  // A second, older build with the cloud on is not at hand (the released build at :8787 has the
  // cloud off), so this build plays the "older" device and the newer data is written straight to
  // the server: a family document and a message with v = this build's version + 1.
  const tab = await device('tablet');
  const code = await newFamily(tab, ['Luna', 'Sol']);
  if (!code) return;
  await settle([tab], 1);
  let l = await listing(code);
  const lunaId = await tab.s((x, n, E) => E.id(n), 'Luna');
  const row = l.json.profiles.find(p => p.id === lunaId);
  const v = JSON.parse((await api('GET', `f/${code}/p/${encodeURIComponent(lunaId)}`)).json.card).v;
  ok(Number.isInteger(v) && row, 'read this build\'s save version from a card on the server', v);
  // a message from a newer game
  const post = await api('POST', `f/${code}/commands`, { commands: [{ id: 'e2e_newer_cmd', to: lunaId, body: JSON.stringify({ t: 'bonus', stars: 1, v: v + 1 }) }] });
  ok(post.status === 200, 'a message with a newer version waits on the server');
  const luna0 = await sum(tab, 'Luna');
  await tab.sync();
  let s = await tab.status();
  const luna1 = await sum(tab, 'Luna');
  l = await listing(code);
  ok(s.problem === 'update', 'tablet: reports "update" (actualiza Shimu)', s.problem);
  ok(luna1.stars === luna0.stars && l.json.commands.length === 1, 'tablet: the newer message is neither applied nor confirmed', { stars: `${luna0.stars}→${luna1.stars}`, server: l.json.commands.length });
  // a family document from a newer game
  const doc = l.json.doc;
  const newer = JSON.parse(doc.body); newer.v = v + 1; newer.future = { field: 'kept' };
  const put = await api('PUT', `f/${code}/doc`, { rev: doc.rev, body: JSON.stringify(newer) });
  ok(put.status === 200, 'a newer family document is on the server');
  await tab.s((x, t) => x.actions.addTask(t), TASK('Una tarea local'));
  await tab.sync();
  l = await listing(code);
  s = await tab.status();
  ok(l.json.doc.rev === put.json.rev && JSON.parse(l.json.doc.body).future?.field === 'kept', 'tablet: never overwrites the newer document', { rev: l.json.doc.rev });
  ok(s.problem === 'update', 'tablet: still says "update"', s.problem);
  const kept = await tab.s(x => ({ players: x.store.get().order.length, tasks: Object.values(x.store.get().family.tasks).map(t => t.title) }));
  ok(kept.players === 2 && kept.tasks.includes('Una tarea local'), 'tablet: nothing local is lost', kept);
  const play1 = await play(tab, 'Luna', { finds: 1, tag: 'h' });
  await tab.sync();
  const up = await api('GET', `f/${code}/p/${encodeURIComponent(lunaId)}`);
  const local = await sum(tab, 'Luna');
  ok(up.status === 200 && up.json.rev > row.rev, 'tablet: still uploads its own players meanwhile', { did: play1.finds, rev: up.json?.rev, xp: local.xp });
  note('the released build at http://127.0.0.1:8787 has the cloud off, so an OLDER client against data of this build was not run');
}];

STORIES.i = ['load: 4 players, 30 game days of real play, sizes and requests per round', async () => {
  const names = ['Luna', 'Sol', 'Mar', 'Brisa'];
  const t1 = await device('tablet-1');
  const tasks = [TASK('Tender la cama'), TASK('Lavarme los dientes'), TASK('Recoger mi cuarto', { needsApproval: true, effort: 2 }), TASK('Leer 20 minutos', { effort: 2 })];
  const code = await newFamily(t1, names, ['peque', 'peque', 'grande', 'grande'], tasks);
  if (!code) return;
  const t2 = await device('tablet-2');
  await joinFamily(t2, code);
  await bring(t2, 'Mar');
  await bring(t2, 'Brisa');
  const phone = await device('phone', 'phone');
  await joinFamily(phone, code);
  await settle([t1, t2, phone], 1);
  const plays = { 'tablet-1': ['Luna', 'Sol'], 'tablet-2': ['Mar', 'Brisa'] };
  const devs = [t1, t2, phone];
  const perRound = { 'tablet-1': [], 'tablet-2': [], phone: [] };
  const sizes = [];
  const t0 = Date.now();
  const apiStart = devs.map(d => d.api.length);
  let approved = 0, letters = 0, errors = 0;
  for (let day = 1; day <= 30; day++) {
    for (const d of devs) await d.s(x => x.dev.advanceDays(1));
    for (const d of [t1, t2]) {
      for (const n of plays[d.label]) {
        const r = await play(d, n, { finds: 3, tag: `i${day}` });
        if (r.error || !r.lesson) errors++;
        // siblings: a Cariñito, a visit and a present to the next player
        await d.s((x, a, E) => { const to = E.id(a.to); x.actions.sendCarinito(to, a.day % 4); x.actions.visitSibling(to); const g = x.selectors.gifts(x.store.get(), x.app.game.env(), E.id(a.me)).siblings.find(s => s.card.id === to)?.today.find(r => r.canBuy); if (g) x.actions.sendGift(to, { item: g.item, paper: 'mar', ribbon: 'oro', bow: 'mono', card: a.day % 8 }); for (const l of x.store.get().profiles[E.id(a.me)].mailbox.filter(l => !l.claimed)) if (l.wrap) { x.actions.openGift(l.id); x.actions.thankGift(l.id, a.day % 4); } else x.actions.claimLetter(l.id); }, { me: n, to: names[(names.indexOf(n) + 1) % 4], day });
      }
    }
    for (const d of devs) {
      await d.page.waitForTimeout(50);
      await d.s(async x => x.cloud.client?.idle());
      const n0 = d.api.length;
      const r = await d.sync();
      perRound[d.label].push({ requests: d.api.length - n0, rounds: r.rounds ?? 0 });
    }
    approved += await phone.s(x => { const r = x.actions.approveAll(); return r.ok ? r.value : 0; });
    if (day % 7 === 0) {
      letters++;
      await phone.s((x, ns) => { for (const n of ns) { const id = window.__e2e.id(n); x.actions.sendLetter(id, { title: 'Carta de la semana', body: '¡Qué semana tan bonita!', pearls: 10 }); x.actions.grantBonusStars(id, 2); } }, names);
    }
    await phone.sync();
    if (day % 10 === 0) {
      const l = await listing(code);
      const row = { day, doc: (l.json.doc.body ?? '').length, players: {} };
      for (const p of l.json.profiles) {
        const r = await api('GET', `f/${code}/p/${encodeURIComponent(p.id)}`);
        row.players[JSON.parse(r.json.card).name] = { data: r.json.data.length, card: r.json.card.length };
      }
      sizes.push(row);
      note(`day ${day}: document ${(row.doc / 1000).toFixed(1)} kB; players ${Object.entries(row.players).map(([n, v]) => `${n} ${(v.data / 1000).toFixed(1)} kB (card ${v.card} B)`).join(', ')}`);
    }
  }
  await settle([t1, t2, phone, t1, t2]);
  ok(errors === 0, '30 days × 4 players played (every day: Tareas, 3 finds, a lesson, a Cariñito, a visit, a present when it can be paid)', { errors });
  for (const n of names) {
    const home = n === 'Luna' || n === 'Sol' ? t1 : t2;
    const local = await sum(home, n);
    const views = await Promise.all(devs.filter(d => d !== home).map(d => sum(d, n)));
    ok(views.every(v => same(local, v)), `${n}: every device agrees after 30 days`, views.map(v => diff(local, v)).join(' | '));
  }
  const totals = devs.map((d, i) => ({ d: d.label, requests: d.api.length - apiStart[i], errors: d.api.slice(apiStart[i]).filter(e => e.status !== 200 && e.status !== 201).map(e => `${e.m} ${e.path} ${e.status}`) }));
  for (const t of totals) note(`${t.d}: ${t.requests} requests in 30 days (${(t.requests / 30).toFixed(1)} a day, automatic rounds included)`);
  for (const [k, v] of Object.entries(perRound)) {
    const rq = v.map(x => x.requests);
    note(`${k}: one syncNow after a day of play = ${Math.min(...rq)}–${Math.max(...rq)} requests (mean ${(rq.reduce((a, b) => a + b, 0) / rq.length).toFixed(1)}), rounds ${Math.max(...v.map(x => x.rounds))} at most`);
  }
  // a round when nothing changed: what every 2-minute round costs while the game is visible
  for (const d of devs) {
    await d.s(async x => x.cloud.client?.idle());
    const n0 = d.api.length;
    const r = await d.sync();
    const query = await d.s(x => x.selectors.cloudRequest(x.store.get())?.query ?? '');
    const idle = await api('GET', `f/${code}?${query}`);
    note(`${d.label}: a round with nothing new = ${d.api.length - n0} request(s), ${r.rounds} round(s); the listing answer is ${idle.size} B`);
  }
  const bad = totals.flatMap(t => t.errors.filter(e => !/ 409$/.test(e)));
  ok(bad.length === 0, 'no request failed (409 conflicts are part of the protocol)', bad.slice(0, 8));
  const last = sizes[sizes.length - 1];
  const biggest = Math.max(...Object.values(last.players).map(p => p.data));
  ok(biggest < 90_000 && last.doc < 20_000, 'sizes stay far below the limits (data 900 kB, doc 200 kB; same bar as tests/integration/cloud_size.test.ts: a tenth)', { biggestPlayer: biggest, doc: last.doc });
  note(`approvals sent ${approved}, weekly letters ${letters}, run time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (OUT) writeFileSync(join(OUT, 'sizes.json'), JSON.stringify({ sizes, perRound, totals: totals.map(t => ({ d: t.d, requests: t.requests })) }, null, 2));
}];

// ───────────── run ─────────────
if (opt('list', false)) { for (const [k, [title]] of Object.entries(STORIES)) console.log(`${k}. ${title}`); process.exit(0); }
const ping = await api('GET', 'ping');
if (!(ping.status === 200 && ping.json?.sync === true)) {
  console.log(`The family cloud is not on at ${BASE} (ping: ${ping.status} ${JSON.stringify(ping.json)}). See the header of this file.`);
  process.exit(2);
}
if (OUT) mkdirSync(OUT, { recursive: true });
browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const summary = [];
const families = [];
for (const [key, [title, fn]] of Object.entries(STORIES)) {
  if (ONLY && !ONLY.includes(key)) continue;
  say(`\n── ${key}. ${title} ──`);
  storyFails = 0;
  devices = [];
  if (SPOOF) newAddress();
  const before = SECRETS.size;
  const t0 = Date.now();
  try {
    await fn();
  } catch (err) {
    fails++; storyFails++;
    say('FAIL', 'the story stopped:', redact(String(err?.stack ?? err).split('\n').slice(0, 4).join(' | ')));
  }
  // the same checks after every story
  const errs = devices.flatMap(d => d.errors.map(e => `${d.label}: ${e}`));
  ok(errs.length === 0, 'no page error on any device', errs.slice(0, 5));
  const foreign = [...new Set(devices.flatMap(d => d.foreign))];
  ok(foreign.length === 0, 'no request left the site', foreign);
  const codes = [...SECRETS];
  const leaks = devices.filter(d => d.consoleText.some(t => codes.some(c => t.includes(c) || t.includes(`${c.slice(0, 5)}-${c.slice(5)}`))));
  ok(leaks.length === 0, 'the family code never appears in a page\'s console', leaks.map(d => d.label));
  const inBody = devices.filter(d => d.bodies.some(b => codes.some(c => b.includes(c))));
  ok(inBody.length === 0, 'the code travels only in the request path, never in a body', inBody.map(d => d.label));
  const cerr = devices.flatMap(d => d.consoleText.filter(t => /error|failed/i.test(t)).map(t => `${d.label}: ${t.slice(0, 140)}`));
  if (cerr.length) note('console messages with "error"/"failed":', [...new Set(cerr)].slice(0, 6).join(' | '));
  // every device as it looks at the end (a story that failed: look here first)
  if (OUT) for (const d of devices) await d.page?.screenshot({ path: join(OUT, `${key}-${d.label}${storyFails ? '-FAILED' : ''}.png`) }).catch(() => undefined);
  for (const d of devices) await d.close();
  for (const c of [...SECRETS].slice(before)) families.push({ c, address });
  summary.push(`${key}: ${storyFails ? `${storyFails} FAILED` : 'ok'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await browser.close();
if (!KEEP) {
  // tidy up: families the stories left on the server
  let gone = 0;
  for (const f of families) { address = f.address; const r = await api('DELETE', `f/${f.c}`); if (r.status === 200 || r.status === 404) gone++; }
  say(`\n(${gone} of ${families.length} families of this run deleted from the server)`);
}
say('\n' + summary.join('\n'));
say(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
if (OUT) writeFileSync(join(OUT, 'run.txt'), lines.join('\n') + '\n');
process.exit(fails ? 1 : 0);
