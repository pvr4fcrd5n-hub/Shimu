/**
 * A WorldApi with no 3D: lets the UI run (and be screenshot-tested) without WebGL.
 * Thumbnails are simple coloured SVG placeholders. Use `fire` to simulate engine events in tests.
 */
import type { Vec2 } from '../core/types';
import type { InteractTarget, RoomScene, ThumbRequest, WorldApi, WorldEvents, WorldMode } from './api';
import { canPlace, firstFreeSpot } from '../core/room';
import { CATALOGS } from '../data';

type Handlers = { [K in keyof WorldEvents]?: Set<(p: WorldEvents[K]) => void> };

export interface StubWorld extends WorldApi {
  fire<K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]): void;
  log: string[];
}

function hashHue(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

function placeholder(label: string, size: number): string {
  const hue = hashHue(label);
  const text = label.replace(/[^a-zA-Z0-9]/g, ' ').trim().split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">` +
    `<rect width="100" height="100" rx="24" fill="hsl(${hue} 70% 86%)"/>` +
    `<circle cx="50" cy="46" r="26" fill="hsl(${hue} 60% 72%)"/>` +
    `<text x="50" y="56" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle" fill="hsl(${hue} 40% 30%)">${text}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function createStubWorld(): StubWorld {
  const handlers: Handlers = {};
  const log: string[] = [];
  let mode: WorldMode = 'explore';
  let island: string | null = null;
  let pos: Vec2 = { x: 0, z: 0 };
  // room: the same rules as the 3D room, so the decorating UI can be tested without WebGL
  let room: RoomScene | null = null;
  let selected: string | null = null;
  const select = (uid: string | null) => {
    if (uid === selected) return;
    selected = uid;
    const p = uid ? room?.room.placed.find(q => q.uid === uid) : undefined;
    fire('roomSelect', p ? { uid: p.uid, item: p.item } : null);
  };
  const note = (s: string) => { log.push(s); if (log.length > 200) log.shift(); };
  const fire = <K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]) => {
    handlers[ev]?.forEach(fn => fn(payload));
  };
  return {
    log,
    fire,
    async mount() { note('mount'); queueMicrotask(() => fire('ready', undefined)); },
    dispose() { note('dispose'); },
    setQuality(q) { note('quality ' + q); },
    async loadIsland(id) { island = id; note('loadIsland ' + id); fire('arrive', { island: id }); fire('ready', undefined); },
    island: () => island,
    setPlayer() { note('setPlayer'); },
    setPreview() { note('setPreview'); },
    setVisitors(list) { note('setVisitors ' + list.length); },
    setPet(look) { note('setPet ' + (look ? look.stage + ' ' + look.species : 'null')); },
    setPetScene(look) { note('setPetScene ' + (look ? look.stage + ' ' + look.species : 'null')); },
    pet(cue) { note('pet ' + cue.op); },
    setRunaway(book) { note('setRunaway ' + (book?.id ?? 'null')); },
    setHide(game) { note('setHide ' + (game ? game.hiders.map(h => h.id).join(' ') : 'null')); },
    hide(cue) { note('hide ' + cue.op); },
    setMaps(hunt) { note('setMaps ' + (hunt ? `${hunt.at.x},${hunt.at.z}` : 'null')); },
    maps(cue) { note('maps ' + cue.op); },
    setLibrary(show) { note('setLibrary ' + show.books.length); },
    library(cue) { note('library ' + cue.op); },
    setCinema() { note('setCinema'); },
    cinema(cue) { note('cinema ' + cue.op); },
    wheel(cue) { note('wheel ' + cue.op); if (cue.op === 'show') window.setTimeout(() => fire('wheelSound', 'built'), 300); },
    brew(cue) { note('brew ' + cue.op); },
    setPotion(p) { note('setPotion ' + (p ? p.effect : 'null')); },
    setSpots(o) { note('setSpots ' + Object.keys(o).length); },
    setRoom(scene) {
      note('setRoom ' + (scene ? scene.room.placed.length : 'null'));
      room = scene;
      if (selected && !scene?.room.placed.some(p => p.uid === selected)) select(null);
    },
    roomAdd(item) {
      note('roomAdd ' + item);
      if (!room) return false;
      const n = room.room.size;
      const spot = firstFreeSpot(room.room, CATALOGS.items, item, { x: Math.floor(n / 2), z: Math.floor(n / 2) });
      if (!spot) return false;
      fire('roomPlace', { uid: null, ...spot });
      return true;
    },
    roomSelect(uid) { note('roomSelect ' + uid); select(uid && room?.room.placed.some(p => p.uid === uid) ? uid : null); },
    roomRotate() {
      note('roomRotate');
      const p = room?.room.placed.find(q => q.uid === selected);
      if (!room || !p || p.wall !== undefined) return false;
      for (let k = 1; k < 4; k++) {
        const rot = ((p.rot + k) % 4) as 0 | 1 | 2 | 3;
        const to = { item: p.item, x: p.x, z: p.z, rot };
        if (canPlace(room.room, CATALOGS.items, to, p.uid).ok) { fire('roomPlace', { uid: p.uid, ...to }); return true; }
      }
      return false;
    },
    setCollected(ids) { note('setCollected ' + ids.length); },
    setMarkers(list) { note('setMarkers ' + list.length); },
    setWorldState() { note('setWorldState'); },
    setMode(m) { mode = m; note('setMode ' + m); if (m === 'library') window.setTimeout(() => fire('libraryReady', undefined), 60); if (m === 'cinema') window.setTimeout(() => fire('cinemaReady', undefined), 60); },
    mode: () => mode,
    setViewInsets() { /* no-op */ },
    fishing() { /* no-op */ },
    setFishing() { /* no-op */ },
    turn() { /* no-op */ },
    showRide(on) { note('showRide ' + on); },
    async walkTo(target: InteractTarget | Vec2, opts) {
      note('walkTo');
      await new Promise(r => setTimeout(r, 150));
      if ('kind' in target) { if (opts?.interact) fire('interact', { target }); } else pos = { ...target };
      return true;
    },
    playerPos: () => pos,
    teleport(p) { pos = { ...p }; },
    emote(name) { note('emote ' + name); },
    npcEmote(id, name) { note(`npcEmote ${id} ${name}`); },
    celebrate(kind) { note('celebrate ' + kind); },
    setClock() { /* no-op */ },
    setInputEnabled() { /* no-op */ },
    setSecrets(look) { note('setSecrets ' + (look ? `${look.seen.length}+${look.ducks.length}` : 'none')); },
    playSecret(id, step) { note(`playSecret ${id} ${step ?? ''}`); },
    useNearest() { note('useNearest'); },
    async renderThumb(req: ThumbRequest) {
      const size = req.size ?? 128;
      if (req.kind === 'item') return placeholder(req.item, size);
      if (req.kind === 'npc') return placeholder(req.npc, size);
      if (req.kind === 'pet') return placeholder(req.pet.stage + ' ' + req.pet.species, size);
      if (req.kind === 'house') return placeholder('house ' + req.stage, size);
      if (req.kind === 'book') return placeholder('book ' + req.cover.emblem, size);
      if (req.kind === 'model') return placeholder(req.model, size);
      return placeholder(req.avatar.species, size);
    },
    on(ev, fn) {
      const set = (handlers[ev] ??= new Set() as never) as Set<typeof fn>;
      set.add(fn);
      return () => { set.delete(fn); };
    },
    stats: () => ({ fps: 60, drawCalls: 0, triangles: 0 }),
  };
}
