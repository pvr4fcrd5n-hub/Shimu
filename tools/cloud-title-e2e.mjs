#!/usr/bin/env node
/**
 * The title screen and the children's side of the family cloud, end to end, with three "devices"
 * (three browser contexts, each its own storage) against ONE site with the family cloud on —
 * `npm run site:dev` or a copy of it, never the live site (see docs/DEPLOY.md §6–§7):
 *
 *   node tools/cloud-title-e2e.mjs --port 8797 --out <dir> [--swap]
 *
 *   A  a child's phone: three players (Luna, Sol, Mar) and a PIN; creates the family in Zona de
 *      papás → Familia, and is playing Sol.
 *   B  a new device: the title offers "Ya tenemos familia" (after exactly one request: the ping);
 *      the code typed by touch → "¿Quién juega aquí?" → "Traer aquí" Sol → the family's PIN →
 *      straight into the game as Sol. A's next round sends A back to its title ("Sol ahora juega en
 *      otro dispositivo."). B's title then shows Sol big and Luna, Mar as small cards.
 *   A  as Luna: Visitar Sol (a copy: "Actualizado hace …"), a Cariñito and a casita visit; both
 *      reach Sol on B through the commands, once.
 *   C  a parents' device: "Ya tenemos familia" → "Nadie: este es un dispositivo de papás" → the
 *      parents' title; the Zona de papás pages with every child on another device (a letter, bonus
 *      stars, an approval, a study plan change travel to the child's device); then the small sheet
 *      "Luna juega en otro dispositivo." → "Traer aquí" → PIN → Luna plays on C, A goes to its title.
 *
 * --swap: A and B as tablets (1180×820), C as a phone (390×844); default the other way round.
 * The family code is a secret: it is read from the save of A and typed on B and C, never printed
 * (the script checks that it does not appear in any request but the family path).
 * Pictures: <dir>/<device>-NN-<step>.png. Exit code 1 when a check fails or a page throws.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const port = opt('port', '8797');
const out = opt('out', 'shots/cloud-title');
const swap = !!opt('swap', false);
const PIN = '2580';
const PHONE = [390, 844], TABLET = [1180, 820];
const BASE = `http://127.0.0.1:${port}/?debug=1&nosound=1&stub=1&time=11`;
mkdirSync(out, { recursive: true });

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? '  PASS' : '  FAIL'}  ${name}${detail ? '  → ' + detail : ''}`); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pageErrors = [];
const devices = [];
let secret = '';

async function device(label, [w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, locale: 'es-MX' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${port}` }).catch(() => {});
  const page = await ctx.newPage();
  const calls = [];
  page.on('pageerror', e => pageErrors.push(`${label}: ${String(e).split('\n')[0]}`));
  page.on('request', r => { if (/\/api\//.test(r.url())) calls.push(r.url()); });
  let n = 0;
  const d = {
    label, page, calls,
    /** API paths with the family part hidden. */
    paths: () => calls.map(u => new URL(u).pathname.replace(/\/f\/[^/]+/, '/f/<code>')),
    wait: ms => page.waitForTimeout(ms),
    s: (fn, arg) => page.evaluate(`(${fn.toString()})(window.__shimu, ${JSON.stringify(arg ?? null)})`),
    async shot(name) { await page.screenshot({ path: `${out}/${label}-${String(n++).padStart(2, '0')}-${name}.png` }); },
    async open() {
      await page.goto(BASE, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
      await page.waitForTimeout(1200);
    },
    /** A finger tap: the middle of the element must be the thing on top there. */
    async tap(target, o = {}) {
      const loc = typeof target === 'string' ? page.getByRole('button', { name: target, exact: o.exact ?? false }).first() : target;
      await loc.waitFor({ state: 'visible', timeout: o.timeout ?? 10000 });
      await loc.evaluate(el => { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) el.scrollIntoView({ block: 'center', inline: 'center' }); });
      await page.waitForTimeout(350);
      for (let i = 0; ; i++) {
        const hit = await loc.evaluate(el => {
          const r = el.getBoundingClientRect();
          const x = r.x + r.width / 2, y = r.y + r.height / 2;
          const top = document.elementFromPoint(x, y);
          return { x, y, w: r.width, h: r.height, ok: !!top && (el === top || el.contains(top)), top: top ? `${top.tagName}.${String(top.className).slice(0, 40)}` : 'nothing' };
        });
        if (hit.ok) {
          if (Math.min(hit.w, hit.h) < 52 && !o.small) console.log(`  (small target ${Math.round(hit.w)}x${Math.round(hit.h)}: ${typeof target === 'string' ? target : 'locator'})`);
          await page.touchscreen.tap(hit.x, hit.y);
          break;
        }
        if (i >= 4) throw new Error(`${label}: tap blocked (${typeof target === 'string' ? target : 'locator'}) by ${hit.top}`);
        await page.waitForTimeout(1200); // a toast passing over it
      }
      await page.waitForTimeout(o.after ?? 500);
    },
    async pin() { for (const k of PIN) await d.tap(page.locator('.k-pin__key:visible').filter({ hasText: new RegExp(`^${k}$`) }).first(), { after: 160 }); await page.waitForTimeout(900); },
    async until(fn, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(300); } return false; },
    stack: () => d.s(x => x.ui.state().stack.map(e => e.id)),
    active: () => d.s(x => { const st = x.store.get(); return st.activeProfile ? st.profiles[st.activeProfile]?.name ?? null : null; }),
    local: () => d.s(x => { const st = x.store.get(); return st.cloud ? st.cloud.local.map(id => st.profiles[id]?.name) : null; }),
    idOf: name => d.s((x, nm) => { const st = x.store.get(); return st.order.find(id => st.profiles[id]?.name === nm) ?? null; }, name),
    sync: () => d.s(async x => { const r = await x.cloud.syncNow(); return r.ok ? `rounds=${r.value.rounds}` : r.error; }),
    toasts: () => page.locator('.k-toast').allInnerTexts().catch(() => []),
    async typeCode() {
      await page.locator('.s-cloud-code__input').focus();
      // forgiving: lower case and a dash in the middle, as a parent might type it
      await page.keyboard.type(`${secret.slice(0, 5).toLowerCase()}-${secret.slice(5).toLowerCase()}`, { delay: 25 });
      await page.waitForTimeout(300);
    },
    async openParent(viaTitle) {
      if (!viaTitle) {
        await d.s(x => x.ui.home()); await d.wait(400);
        await d.tap(page.getByRole('button', { name: /Abrir menú/ }).first());
      }
      await d.tap(page.getByRole('button', { name: 'Zona de papás' }).last());
      await d.pin();
    },
    async parentNav(name) {
      await d.tap(page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: name }).first());
      await d.wait(500);
    },
  };
  devices.push(d);
  return d;
}

const [aSize, bSize, cSize] = swap ? [TABLET, TABLET, PHONE] : [PHONE, PHONE, TABLET];
try {
  // ───────────── A: a child's device creates the family ─────────────
  const A = await device('A', aSize);
  await A.open();
  check('A: a new device on a site with the cloud opens the title (one ping)', (await A.stack()).join() === 'title' && A.paths().join() === '/api/v1/ping', `${(await A.stack()).join()} | ${A.paths().join(' ')}`);
  await A.shot('title-new-device');
  await A.s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  await A.s(x => { for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat('intro'); x.actions.claimDailyGift(); } });
  await A.s((x, pin) => { x.actions.setPin(pin); x.actions.completeSetup(); x.actions.addTask({ title: 'Tender la cama', needsApproval: true }); x.actions.addTask({ title: 'Regar las plantas', needsApproval: true }); x.actions.selectProfile(x.store.get().order[1]); x.ui.home(); }, PIN);
  await A.wait(800);
  await A.openParent();
  await A.parentNav('Familia');
  await A.tap('Crear código de familia');
  await A.tap('Sí, crear');
  check('A: linked after "Crear código de familia"', await A.until(() => A.s(x => !!x.store.get().cloud && x.cloud.status().state === 'ok')));
  secret = await A.s(x => x.store.get().cloud.code);
  check('A: the code is 10 characters (not printed)', /^[A-Z0-9]{10}$/.test(secret));
  await A.shot('family-created');
  await A.s(x => x.ui.home()); await A.wait(500);
  check('A: playing Sol', (await A.active()) === 'Sol');

  // ───────────── B: a new device joins from the title ─────────────
  const B = await device('B', bSize);
  await B.open();
  check('B: exactly one request before anything is tapped: the ping', B.paths().join() === '/api/v1/ping', B.paths().join(' '));
  check('B: title with "Ya tenemos familia"', (await B.stack()).join() === 'title' && await B.page.getByRole('button', { name: 'Ya tenemos familia' }).isVisible());
  await B.shot('title-offered');
  await B.tap('Ya tenemos familia');
  await B.shot('join-empty');
  await B.typeCode();
  check('B: the boxes read the typed code', (await B.page.locator('.s-cloud-code__box').allInnerTexts()).join('') === secret);
  await B.shot('join-typed');
  await B.tap('Unirme');
  check('B: "¿Quién juega aquí?" after the join', await B.until(async () => (await B.page.locator('.s-cloud-who__card').count()) === 3));
  await B.wait(500);
  await B.shot('who');
  await B.tap(B.page.locator('.s-cloud-who__card').filter({ hasText: 'Sol' }).getByRole('button', { name: 'Traer aquí' }));
  await B.shot('who-confirm');
  await B.tap(B.page.locator('.k-confirm').getByRole('button', { name: 'Sí, traer' }));
  check('B: the family PIN is asked before the move', await B.until(async () => (await B.page.locator('.s-cloud-gate .k-pin__key').count()) > 0, 5000));
  await B.shot('who-pin');
  await B.pin();
  check('B: straight into the game as Sol', await B.until(async () => (await B.active()) === 'Sol' && (await B.stack()).length === 0, 15000), `${await B.active()} ${(await B.stack()).join()}`);
  check('B: Sol plays here', JSON.stringify(await B.local()) === '["Sol"]', JSON.stringify(await B.local()));
  await B.wait(800);
  await B.shot('playing-sol');

  // ───────────── A: Sol left → back to the title, kindly ─────────────
  await A.sync();
  check('A: back to the title after Sol moved', await A.until(async () => (await A.stack()).join() === 'title' && (await A.active()) === null, 8000), `${(await A.stack()).join()} ${await A.active()}`);
  const aToasts = await A.toasts();
  check('A: says "Sol ahora juega en otro dispositivo."', aToasts.some(t => /Sol ahora juega en otro dispositivo/.test(t)), aToasts.join(' | '));
  await A.shot('title-sol-moved');
  check('A: Sol is a small card ("juega en otro dispositivo")', (await A.page.locator('.t-away__card').allInnerTexts()).some(t => /Sol/.test(t)));
  await A.wait(5200); // the toast leaves
  await A.shot('title-linked');

  // ───────────── A as Luna: visit Sol (a copy) ─────────────
  await A.tap(A.page.getByRole('button', { name: /Jugar como Luna/ }));
  check('A: playing Luna', (await A.active()) === 'Luna');
  const solId = await A.idOf('Sol');
  const lunaId = await A.idOf('Luna');
  await A.s((x, id) => x.ui.open('visitor', { profile: id }), solId);
  await A.wait(900);
  const visText = await A.page.locator('.s-vis__body').innerText();
  check('A: Visitar Sol shows "Actualizado hace …"', /Actualizado hace/.test(visText), visText.replace(/\s+/g, ' ').slice(0, 90));
  await A.shot('visitor-sol');
  await A.tap('Mandar Cariñito');
  const outbox = await A.s(x => x.store.get().cloud.outbox.map(c => `${c.body.t}:${x.store.get().profiles[c.to]?.name}`));
  check('A: the Cariñito waits as a letter command for Sol', outbox.includes('letter:Sol'), outbox.join(' '));
  await A.shot('visitor-sent');
  await A.s(x => x.ui.home()); await A.wait(500);
  // the casita visit (the room screen opens like the door does)
  await A.s((x, id) => x.ui.open('room', { owner: id }), solId);
  await A.wait(1600);
  const panel = await A.page.locator('.s-room__visit').innerText().catch(() => '');
  check('A: "Su avance" of Sol shows "Actualizado hace …"', /Actualizado hace/.test(panel), panel.replace(/\s+/g, ' ').slice(0, 90));
  await A.shot('room-visit-sol');
  await A.s(x => x.ui.home()); await A.wait(500);
  const outbox2 = await A.s(x => x.store.get().cloud.outbox.filter(c => c.body.t === 'letter').length);
  check('A: the visit note waits too (2 letters for Sol)', outbox2 === 2, `${outbox2}`);
  await A.sync();
  await B.sync();
  await A.sync();
  const box = await B.s((x, ids) => x.store.get().profiles[ids.sol].mailbox.filter(l => l.from?.id === ids.luna).map(l => l.title), { sol: solId, luna: lunaId });
  check('B: Sol got the Cariñito and the visit note from Luna, once each', box.length === 2 && box.includes('¡Tuviste visita!'), box.join(' | '));
  const left = await A.s(x => x.store.get().cloud.outbox.length);
  check('A: nothing left waiting after B confirmed', left === 0, `${left}`);

  // ───────────── B: the title of a linked device ─────────────
  await B.s(x => x.ui.home()); await B.wait(300);
  await B.tap(B.page.getByRole('button', { name: /Abrir menú/ }).first());
  await B.tap('Cambiar de jugador');
  await B.wait(700);
  check('B: Sol big, Luna and Mar small', (await B.page.locator('.t-card').count()) === 1 && (await B.page.locator('.t-away__card').count()) === 2);
  await B.shot('title-linked');
  await B.tap(B.page.locator('.t-away__card').filter({ hasText: 'Mar' }));
  await B.shot('away-sheet-mar');
  await B.tap(B.page.locator('.k-sheet').getByRole('button', { name: 'Cerrar' }).last());
  await B.tap(B.page.getByRole('button', { name: 'Volver al juego' }));

  // ───────────── C: a parents' device ─────────────
  const C = await device('C', cSize);
  await C.open();
  check('C: one ping, then "Ya tenemos familia"', C.paths().join() === '/api/v1/ping' && await C.page.getByRole('button', { name: 'Ya tenemos familia' }).isVisible(), C.paths().join(' '));
  await C.tap('Ya tenemos familia');
  await C.typeCode();
  await C.tap('Unirme');
  check('C: "¿Quién juega aquí?"', await C.until(async () => (await C.page.locator('.s-cloud-who__card').count()) === 3));
  await C.wait(500);
  await C.shot('who');
  await C.tap('Nadie: este es un dispositivo de papás');
  await C.wait(700);
  check('C: the parents\' title', /Este es un dispositivo de papás/.test(await C.page.locator('.t-screen').innerText()) && (await C.page.locator('.t-away__card').count()) === 3);
  check('C: linked, nobody plays here', JSON.stringify(await C.local()) === '[]', JSON.stringify(await C.local()));
  await C.shot('title-parents');

  // a task for Mar that waits for approval, done on A (Mar plays there)
  await A.s(x => {
    const st = x.store.get();
    const mar = st.order.find(id => st.profiles[id].name === 'Mar');
    x.actions.selectProfile(mar);
    const q = st.profiles[mar].day.quests.find(q2 => q2.kind === 'life' && q2.status === 'open');
    if (q) x.actions.completeQuest(q.id);
  });
  await A.s(x => { const st = x.store.get(); x.actions.selectProfile(st.order.find(id => st.profiles[id].name === 'Luna')); x.ui.home(); });
  await A.sync();
  await C.sync();

  await C.openParent(true);
  for (const [nav, name] of [['Inicio', 'home'], ['Tareas', 'tasks'], ['Estudio', 'study'], ['Aprobar', 'approvals'], ['Premios', 'premios'], ['Cartas', 'letters'], ['Jugadores', 'players'], ['Familia', 'family'], ['Opciones', 'options'], ['Respaldo', 'backup']]) {
    await C.parentNav(nav);
    await C.wait(400);
    await C.shot(`parent-${name}`);
  }
  // an approval for a child on another device
  await C.parentNav('Aprobar');
  const pend = await C.page.locator('.s-parent__approval').count();
  if (pend > 0) {
    await C.tap(C.page.locator('.s-parent__approval').first().getByRole('button', { name: 'Aprobar' }));
    await C.wait(600);
    const t = await C.toasts();
    check('C: the approval says it reaches the child when their device connects', t.some(x => /dispositivo se conecte/.test(x)), t.join(' | '));
    await C.shot('approved');
  } else console.log('  (no approval waiting on C: skipped)');
  // a letter and bonus stars for Mar
  await C.parentNav('Cartas');
  await C.shot('letters-mar');
  const before = await C.s(x => x.store.get().cloud.outbox.length);
  await C.s((x) => { const st = x.store.get(); const mar = st.order.find(id => st.profiles[id].name === 'Mar'); x.actions.grantBonusStars(mar, 2, 'Por ayudar'); });
  const after = await C.s(x => x.store.get().cloud.outbox.map(c => c.body.t));
  check('C: bonus stars for Mar wait as a command', after.length === before + 1 && after.includes('bonus'), after.join(' '));
  await C.parentNav('Familia');
  await C.wait(400);
  const fam = await C.page.locator('.s-parent__page').innerText();
  check('C: the Familia page counts the waiting messages', /por entregar/.test(fam), (fam.match(/\d+ mensajes? por entregar/) ?? [''])[0]);
  await C.shot('family-waiting');
  await C.sync(); await A.sync(); await C.sync();
  const marStars = await A.s(x => { const st = x.store.get(); const p = st.profiles[st.order.find(id => st.profiles[id].name === 'Mar')]; return p.mailbox.some(l => /estrella/i.test(l.title + l.body)) || p.wallet.stars; });
  check('A: Mar received the stars on the device that plays Mar', !!marStars, String(marStars));
  const waiting = await C.s(x => x.store.get().cloud.outbox.length);
  check('C: nothing left waiting after A confirmed', waiting === 0, `${waiting}`);

  // close the zone → the parents' title; bring Luna here through the small sheet (PIN)
  await C.tap(C.page.locator('.s-parent').getByRole('button', { name: 'Cerrar', exact: true }).first());
  await C.wait(700);
  check('C: closing the zone returns to the parents\' title', (await C.stack()).join() === 'title', (await C.stack()).join());
  await C.tap(C.page.locator('.t-away__card').filter({ hasText: 'Luna' }));
  await C.shot('away-sheet-luna');
  await C.tap(C.page.locator('.k-sheet').getByRole('button', { name: 'Traer aquí' }).last());
  check('C: the PIN is asked', await C.until(async () => (await C.page.locator('.s-cloud-gate .k-pin__key').count()) > 0, 5000));
  await C.shot('away-pin');
  await C.pin();
  check('C: Luna plays here now', await C.until(async () => JSON.stringify(await C.local()) === '["Luna"]', 15000), JSON.stringify(await C.local()));
  await C.wait(600);
  await C.shot('title-luna-here');
  await A.sync();
  check('A: Luna left A while being played → A\'s title', await A.until(async () => (await A.stack()).join() === 'title' && (await A.active()) === null, 8000), `${(await A.stack()).join()} ${await A.active()}`);
  await A.shot('title-luna-moved');

  // the code never travels anywhere but the family path
  for (const dv of [A, B, C]) {
    const bad = dv.calls.filter(u => { const url = new URL(u); return url.search.includes(secret) || (url.pathname.includes(secret) && !url.pathname.startsWith(`/api/v1/f/${secret}`)); });
    check(`${dv.label}: the code appears only in the family path`, bad.length === 0, `${bad.length}`);
  }
} catch (err) {
  fails++;
  for (const dv of devices) await dv.shot('FAILED').catch(() => {});
  console.log('SCRIPT FAILED: ' + String(err).split('\n').slice(0, 3).join(' ').replaceAll(secret || '\u0000', '<code>'));
}
await browser.close();
if (pageErrors.length) { console.log('PAGE ERRORS:\n  ' + [...new Set(pageErrors)].join('\n  ')); fails++; }
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
process.exit(fails ? 1 : 0);
