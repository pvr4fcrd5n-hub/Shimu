// In-page part of tools/room.mjs (pasted after `window.__roomCfg = {...}`; run by tools/shot.mjs --eval-file).
// Builds a room scene through the debug API and shows it in 'room' mode. See tools/room.mjs for options.
const cfg = window.__roomCfg;
const s = window.__shimu;
const wait = ms => new Promise(r => setTimeout(r, ms));
s.dev.newGame({ profiles: 2 });
await wait(1200);
const standins = cfg.standins ? (await import('/src/dev/roomStandins.ts')).registerStandins() : [];
const cat = await import('/src/engine/room/catalog.ts');
const rules = await import('/src/core/room.ts');
const data = await import('/src/data/index.ts');
if (cfg.noui) document.getElementById('app').style.display = 'none';
document.querySelectorAll('vite-error-overlay').forEach(e => e.remove());
const w = s.world;
if (cfg.quality) w.setQuality(cfg.quality);
w.setClock({ mode: 'fixed', hour: cfg.time });

// ── the room ──
const size = cfg.size;
const items = () => cat.roomItems();
/** [shape or furniture item id, colours, x, z, rot, wall?] → an item id (catalog item if it exists, else a dev item). */
const itemFor = (shape, colors) => (data.itemDef(shape)?.kind === 'furniture' ? shape : cat.devFurnitureItem(shape, colors || []));
const room = { size, wall: null, floor: null, placed: [] };
const skipped = [];
const put = (spec, i) => {
  const [shape, colors, x, z, rot, wall] = spec;
  const item = itemFor(shape, colors);
  let p = { item, x, z, rot: rot || 0 };
  if (wall !== undefined) p.wall = wall;
  if (!rules.canPlace(room, items(), p).ok) p = rules.firstFreeSpot(room, items(), item, { x, z });
  if (!p) { skipped.push(shape); return; }
  room.placed.push({ uid: 'p' + i, item, x: p.x, z: p.z, rot: p.rot, ...(p.wall !== undefined ? { wall: p.wall } : {}) });
};
let def = cfg.room;
if (def.starter && Array.isArray(data.CATALOGS.starterRoom)) {
  // the catalog's own starter room, when it exists
  data.CATALOGS.starterRoom.forEach((p, i) => room.placed.push({ uid: 'p' + i, ...p }));
} else (def.pieces || []).forEach(put);
if (def.wall) room.wall = data.itemDef(def.wall[0])?.kind === 'wall' ? def.wall[0] : cat.devStyleItem('wall', def.wall[0], def.wall[1] || []);
if (def.floor) room.floor = data.itemDef(def.floor[0])?.kind === 'floor' ? def.floor[0] : cat.devStyleItem('floor', def.floor[0], def.floor[1] || []);

// ── who is there ──
const outfit = {};
for (const id of data.CATALOGS.starterOutfit || []) { const d = data.itemDef(id); if (d?.outfit) outfit[d.outfit.slot] = id; }
const owner = { name: 'Luna', avatar: { species: 'conejito', fur: '#FFE3EC', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' }, outfit };
const guest = { name: 'Sol', avatar: { species: 'osito', fur: '#E8B98C', belly: '#FFF1DC', accent: '#8FD3F4', eyes: 'sparkle' }, outfit: {} };
const scene = { room, owner, edit: !!cfg.edit, ...(cfg.guest ? { guest } : {}) };
w.setRoom(scene);
w.setMode('room');
await wait(cfg.settle ?? 1800);
document.querySelectorAll('vite-error-overlay').forEach(e => e.remove());

const view = w.debug.room();
const events = [];
for (const ev of ['roomPlace', 'roomSelect', 'roomTap', 'label']) w.on(ev, p => events.push([ev, p]));
if (cfg.select !== undefined && cfg.select !== null) { w.roomSelect('p' + cfg.select); await wait(300); }

// ── a finger held mid-drag (synthetic pointer events): --drag <index>:<x>,<z>  or  <index>:w<wall>,<x> ──
if (cfg.drag) {
  const [idx, where] = cfg.drag.split(':');
  const info = view.debugInfo().pieces.find(p => p.uid === 'p' + idx);
  const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  if (info && canvas) {
    const placed = room.placed.find(p => p.uid === 'p' + idx);
    const spec = cat.pieceInfo(placed.item).spec;
    let to;
    if (where.startsWith('w')) {
      const [wl, x] = where.slice(1).split(',').map(Number);
      const u = (x + spec.w / 2) * 0.5;
      to = wl === 1 ? [0, info.y, u] : [u, info.y, 0];
    } else {
      const [x, z] = where.split(',').map(Number);
      const f = rules.footprint(spec, placed.rot);
      to = [(x + f.w / 2) * 0.5, info.y, (z + f.d / 2) * 0.5];
    }
    const a = view.screenOf(info.x, info.y + (spec.kind === 'wallhang' ? 0 : 0.05), info.z), b = view.screenOf(to[0], to[1] + (spec.kind === 'wallhang' ? 0 : 0.05), to[2]);
    const ev = (type, x, y, target) => target.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true }));
    ev('pointerdown', a.x, a.y, canvas);
    for (let k = 1; k <= 12; k++) { ev('pointermove', a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12, window); await wait(30); }
    await wait(500);
  }
}

// ── numbers ──
let stats = null;
if (cfg.stats) {
  const times = [];
  let last = performance.now();
  await new Promise(res => { let n = 0; const f = now => { times.push(now - last); last = now; if (++n < 90) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  times.sort((x, y) => x - y);
  stats = { ...w.stats(), frameMsMedian: +times[times.length >> 1].toFixed(1), frameMsP90: +times[Math.floor(times.length * 0.9)].toFixed(1) };
}
const d = view.debugInfo();
return { pieces: room.placed.length, skipped, standins: standins.length, owner: d.owner, selected: d.selected, events, stats };
