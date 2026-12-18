#!/usr/bin/env node
/**
 * Real-finger test of room decorating: touches are sent through Chrome DevTools
 * (Input.dispatchTouchEvent: touchStart / touchMove / touchEnd on the canvas), like a child's finger.
 *
 *   node tools/dev/room-touch.mjs --port 5241 [--preset phone|tablet] [--out <dir>] [--standins]
 *
 * Checks, in a starter room in edit mode (the script plays the app: every `roomPlace` is applied
 * with setRoom, as the game does):
 *   1 drag a floor piece to a free place  → `roomPlace` with that piece's uid and the target cell
 *   2 drag it onto another piece          → no `roomPlace`, the piece glides back home
 *   3 tap a piece                         → selected (`roomSelect`), not moved
 *   4 rotate                              → `roomPlace` with the next rot that fits
 *   5 add a new piece                     → `roomPlace` uid null; after setRoom the new piece is selected
 *   6 a wall piece dragged across the corner (wall 0 → wall 1) → `roomPlace` with wall 1
 *   7 tap empty floor                     → selection cleared
 * Prints one line per check and exits with code 1 if any failed. With --out, saves a picture per step.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const port = opt('port', '5241');
const preset = opt('preset', 'phone');
const out = opt('out', null);
const SIZES = { phone: [390, 844], tablet: [1180, 820] };
const [W, H] = SIZES[preset] ?? SIZES.phone;
if (out) mkdirSync(out, { recursive: true });
const here = dirname(fileURLToPath(import.meta.url));
const common = readFileSync(resolve(here, 'room-common.js'), 'utf8');

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'es-MX' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e).split('\n')[0]));
await page.goto(`http://127.0.0.1:${port}/?fresh=1&debug=1&nosound=1&noui=1&time=11`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__shimu && window.__shimu.world, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(page);
const wait = ms => page.waitForTimeout(ms);

// the room, through the same in-page setup as tools/room.mjs
const cfg = { time: 11, size: 8, room: { starter: true, pieces: [] }, edit: true, noui: true, standins: !!opt('standins'), settle: 1500 };
await page.evaluate(`(async()=>{ window.__roomCfg = ${JSON.stringify(cfg)}; ${common} })()`);
// play the app: record events and apply every roomPlace with setRoom
await page.evaluate(() => {
  const s = window.__shimu, w = s.world;
  window.__ev = [];
  window.__scene = null;
  const orig = w.setRoom.bind(w);
  w.setRoom = scene => { window.__scene = scene; orig(scene); };
  // the scene room-common.js passed is not reachable: rebuild it from the view
  for (const ev of ['roomPlace', 'roomSelect', 'roomTap', 'label']) w.on(ev, p => {
    window.__ev.push([ev, p]);
    if (ev === 'roomPlace' && window.__scene) {
      const sc = window.__scene, room = sc.room;
      const uid = p.uid ?? 'n' + (window.__n = (window.__n || 0) + 1);
      const placed = room.placed.filter(q => q.uid !== p.uid);
      placed.push({ uid, item: p.item, x: p.x, z: p.z, rot: p.rot, ...(p.wall !== undefined ? { wall: p.wall } : {}) });
      setTimeout(() => w.setRoom({ ...sc, room: { ...room, placed } }), 120);
    }
  });
});
// re-send the scene so the wrapper knows it (room-common.js built it in its own scope)
await page.evaluate(async () => {
  const w = window.__shimu.world, view = w.debug.room();
  const sc = view.scene; // RoomView keeps the scene it shows
  w.setRoom(sc);
});

const fails = [];
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails.push(name); };
const shot = async name => { if (out) await page.screenshot({ path: resolve(out, name + '.png') }); };

const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
/** A finger: down at a, slide to b in steps (holding a moment), up. */
const drag = async (a, b, { steps = 14, hold = 250 } = {}) => {
  await touch('touchStart', a.x, a.y);
  await wait(60);
  for (let k = 1; k <= steps; k++) { await touch('touchMove', a.x + (b.x - a.x) * k / steps, a.y + (b.y - a.y) * k / steps); await wait(35); }
  await wait(hold);
  await touch('touchEnd');
};
const tap = async p => { await touch('touchStart', p.x, p.y); await wait(70); await touch('touchEnd'); };

/** Page helpers: where things are on screen, free spots by the real rules. */
const info = () => page.evaluate(() => {
  const w = window.__shimu.world, v = w.debug.room(), d = v.debugInfo();
  return { pieces: d.pieces, selected: d.selected, owner: d.owner, room: window.__scene.room };
});
const screenOf = (x, y, z) => page.evaluate(([x, y, z]) => window.__shimu.world.debug.room().screenOf(x, y, z), [x, y, z]);
const events = async () => page.evaluate(() => window.__ev.splice(0));
const rules = (fn, arg) => page.evaluate(async ([src, arg]) => {
  const r = await import('/src/core/room.ts'), c = await import('/src/engine/room/catalog.ts');
  return new Function('r', 'c', 'room', 'arg', src)(r, c, window.__scene.room, arg);
}, [fn, arg]);
const CELL = 0.5;
const cellCentre = (spec, rot, x, z) => { const sw = rot % 2 ? spec.d : spec.w, sd = rot % 2 ? spec.w : spec.d; return [(x + sw / 2) * CELL, (z + sd / 2) * CELL]; };

let st = await info();
await shot('0-start');
// pick a floor piece that is not the biggest: the table if there is one
const floorPieces = await rules(`return room.placed.map(p => ({ uid: p.uid, item: p.item, x: p.x, z: p.z, rot: p.rot, spec: c.pieceInfo(p.item)?.spec })).filter(p => p.spec && p.spec.kind === 'floor');`);
const mover = floorPieces.find(p => /table/.test(p.item)) ?? floorPieces[floorPieces.length - 1];
const other = floorPieces.find(p => p.uid !== mover.uid);

// 1: drag to a free place far from where it is
const target = await rules(`
  const items = c.roomItems(), m = arg, n = room.size; let best = null, bd = -1;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const p = { item: m.item, x, z, rot: m.rot };
    if (!r.canPlace(room, items, p, m.uid).ok) continue;
    const d = Math.hypot(x - m.x, z - m.z);
    if (d > bd && d < 4.5) { bd = d; best = p; }
  }
  return best;`, mover);
{
  const pc = st.pieces.find(p => p.uid === mover.uid);
  const [tx, tz] = cellCentre(mover.spec, mover.rot, target.x, target.z);
  const a = await screenOf(pc.x, pc.y + 0.02, pc.z), b = await screenOf(tx, pc.y + 0.02, tz);
  await drag(a, b);
  await wait(500);
  const ev = (await events()).filter(e => e[0] === 'roomPlace');
  const e = ev[0]?.[1];
  check('1 drag to a free place', ev.length === 1 && e.uid === mover.uid && e.x === target.x && e.z === target.z, JSON.stringify({ want: [target.x, target.z], got: e && [e.x, e.z] }));
  await shot('1-dragged');
  mover.x = target.x; mover.z = target.z;
}

// 2: drag onto another piece → glides back
{
  st = await info();
  const pc = st.pieces.find(p => p.uid === mover.uid);
  const op = st.pieces.find(p => p.uid === other.uid);
  const a = await screenOf(pc.x, pc.y + 0.02, pc.z), b = await screenOf(op.x, pc.y + 0.02, op.z);
  await drag(a, b, { hold: 400 });
  await wait(900);
  const ev = (await events()).filter(e => e[0] === 'roomPlace');
  const after = (await info()).pieces.find(p => p.uid === mover.uid);
  check('2 drop on another piece glides back', ev.length === 0 && Math.hypot(after.x - pc.x, after.z - pc.z) < 0.03, JSON.stringify({ events: ev.length, moved: +Math.hypot(after.x - pc.x, after.z - pc.z).toFixed(3) }));
}

// 3: a tap selects without moving
{
  await page.evaluate(() => window.__shimu.world.roomSelect(null));
  await wait(200); await events();
  st = await info();
  const op = st.pieces.find(p => p.uid === other.uid);
  const a = await screenOf(op.x, op.y + 0.1, op.z);
  await tap(a);
  await wait(400);
  const ev = await events();
  const sel = ev.filter(e => e[0] === 'roomSelect').pop()?.[1];
  check('3 tap selects', sel?.uid === other.uid && !ev.some(e => e[0] === 'roomPlace'), JSON.stringify(sel));
}

// 4: rotate the moved piece
{
  await page.evaluate(uid => window.__shimu.world.roomSelect(uid), mover.uid);
  await wait(200); await events();
  const ok = await page.evaluate(() => window.__shimu.world.roomRotate());
  await wait(500);
  const e = (await events()).filter(e => e[0] === 'roomPlace')[0]?.[1];
  const fits = e ? await rules(`return r.canPlace(room, c.roomItems(), arg.p, arg.uid).ok;`, { p: { item: e.item, x: e.x, z: e.z, rot: e.rot }, uid: mover.uid }) : false;
  check('4 rotate', ok && e && e.uid === mover.uid && e.rot !== mover.rot && fits, JSON.stringify({ ok, rot: e && [mover.rot, e.rot], at: e && [e.x, e.z] }));
  await shot('4-rotated');
}

// 5: add a new piece, it gets selected once the room confirms it
{
  const item = await rules(`return c.devFurnitureItem('fu_chair', ['#FFC4D6']);`);
  await events();
  const ok = await page.evaluate(id => window.__shimu.world.roomAdd(id), item);
  await wait(900);
  const ev = await events();
  const e = ev.filter(x => x[0] === 'roomPlace')[0]?.[1];
  st = await info();
  const added = st.room.placed.find(p => p.item === item);
  check('5 add', ok && e && e.uid === null && added && st.selected === added.uid, JSON.stringify({ ok, at: e && [e.x, e.z], selected: st.selected, added: added?.uid }));
  await shot('5-added');
}

// 6: a wall piece across the corner
{
  const item = await rules(`return c.devFurnitureItem('fu_frame', ['#FFE08A', '#8FD3F4']);`);
  await page.evaluate(id => window.__shimu.world.roomAdd(id), item);
  await wait(900);
  let e = (await events()).filter(x => x[0] === 'roomPlace')[0]?.[1];
  st = await info();
  const wp = st.room.placed.find(p => p.item === item);
  if (!wp) check('6 wall piece across the corner', false, 'could not add a wall piece');
  else {
    // a free stretch on the other wall, by the rules
    const otherWall = wp.wall === 1 ? 0 : 1;
    const tgt = await rules(`
      const items = c.roomItems();
      for (const x of [2, 3, 1, 4, 0, 5]) { const p = { item: arg.item, x, z: 0, rot: 0, wall: arg.wall }; if (r.canPlace(room, items, p, arg.uid).ok) return p; }
      return null;`, { item, wall: otherWall, uid: wp.uid });
    const pc = st.pieces.find(p => p.uid === wp.uid);
    const spec = await rules(`return c.pieceInfo(arg).spec;`, item);
    const u = (tgt.x + spec.w / 2) * CELL;
    const to = otherWall === 1 ? [0.0, pc.y, u] : [u, pc.y, 0.0];
    const a = await screenOf(pc.x, pc.y, pc.z), b = await screenOf(to[0], to[1], to[2]);
    await drag(a, b, { steps: 20 });
    await wait(700);
    e = (await events()).filter(x => x[0] === 'roomPlace')[0]?.[1];
    check('6 wall piece across the corner', e && e.uid === wp.uid && e.wall === otherWall && e.x === tgt.x, JSON.stringify({ from: [wp.wall, wp.x], want: [otherWall, tgt.x], got: e && [e.wall, e.x] }));
    await shot('6-wall');
  }
}

// 7: a tap on empty floor clears the selection
{
  st = await info();
  // a free cell away from the owner (a tap on the critter is a different thing)
  const free = await rules(`const f = r.freeCells(room, c.roomItems()); let b = f[0], bd = -1;
    for (const q of f) { const d = Math.hypot((q.x + 0.5) * 0.5 - arg.x, (q.z + 0.5) * 0.5 - arg.z) - Math.hypot(q.x - room.size / 2, q.z - room.size / 2) * 0.2; if (d > bd) { bd = d; b = q; } }
    return b;`, st.owner ?? { x: 0, z: 0 });
  const a = await screenOf((free.x + 0.5) * CELL, 0.0, (free.z + 0.5) * CELL);
  await events();
  await tap(a);
  await wait(400);
  const ev = await events();
  st = await info();
  check('7 tap on empty floor clears the selection', st.selected === null && ev.some(e => e[0] === 'roomSelect' && e[1] === null), JSON.stringify({ selected: st.selected }));
}

if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
await browser.close();
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length || errors.length ? 1 : 0);
