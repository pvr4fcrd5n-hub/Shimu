/**
 * Integration test helpers: in-memory storage, a manual clock and a game wired like the app's,
 * plus synthetic island data (spawns, trees, plots) built from the real catalogs, because the
 * island layouts are still being built by the lead.
 */
import { createGame, createManualClock, type Game, type ManualClock, type SpawnRef } from '../../src/core/game';
import type { StorageLike } from '../../src/core/save/persist';
import type { Catalogs } from '../../src/data/schema';
import type { GameEvent, IslandId, ItemId, Ms } from '../../src/core/types';
import * as sel from '../../src/core/selectors';

export class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  writes = 0;
  failing = false;
  getItem(k: string): string | null { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string): void {
    if (this.failing) throw new Error('QuotaExceededError');
    this.writes++;
    this.map.set(k, v);
  }
  removeItem(k: string): void { this.map.delete(k); }
  copy(): MemoryStorage { const s = new MemoryStorage(); s.map = new Map(this.map); return s; }
}

/** Local-time epoch ms (month 1-based). */
export function localMs(y: number, m: number, d: number, h = 12, min = 0): Ms {
  return new Date(y, m - 1, d, h, min).getTime();
}

/** Move a manual clock by whole calendar days, optionally to a given local hour (DST-safe). */
export function moveDays(clock: ManualClock, n: number, hour?: number, minute = 0): void {
  const dt = new Date(clock.now());
  clock.set(new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n, hour ?? dt.getHours(), hour === undefined ? dt.getMinutes() : minute).getTime());
}

export interface TestGame { game: Game; clock: ManualClock; storage: MemoryStorage; events: GameEvent[] }

export function makeGame(opts: { start: Ms; data: Catalogs; storage?: MemoryStorage; seed?: number | string }): TestGame {
  const clock = createManualClock(opts.start);
  const storage = opts.storage ?? new MemoryStorage();
  const game = createGame({ storage, data: opts.data, clock, seed: opts.seed ?? 7, scheduler: null, strict: true });
  const events: GameEvent[] = [];
  game.bus.on(e => { events.push(e); });
  return { game, clock, storage, events };
}

export function expectOk<T>(r: { ok: true; value: T } | { ok: false; error: string }, what = 'action'): T {
  if (!r.ok) throw new Error(`${what} failed: ${r.error}`);
  return r.value;
}

// ───────────── synthetic island data from the real catalogs ─────────────

/** Spawns per find tag on each island (a typical layout: a few of each kind). */
const SPAWN_PLAN: Record<string, Record<string, { n: number; chance: number }>> = {
  shimu: { concha: { n: 4, chance: 0.9 }, bicho: { n: 4, chance: 0.8 }, flor: { n: 4, chance: 0.9 }, tesoro: { n: 2, chance: 0.5 } },
  coral: { concha: { n: 5, chance: 0.9 }, fruta: { n: 2, chance: 0.9 }, tesoro: { n: 2, chance: 0.5 } },
  bosque: { bicho: { n: 4, chance: 0.8 }, flor: { n: 3, chance: 0.9 }, tesoro: { n: 3, chance: 0.6 }, fruta: { n: 1, chance: 0.9 } },
  cumbre: { flor: { n: 4, chance: 0.9 }, bicho: { n: 3, chance: 0.8 }, tesoro: { n: 4, chance: 0.6 }, fruta: { n: 2, chance: 0.8 } },
  numeros: { flor: { n: 4, chance: 0.9 }, bicho: { n: 3, chance: 0.8 }, tesoro: { n: 4, chance: 0.6 }, fruta: { n: 2, chance: 0.8 } },
};

export function islandSpawns(data: Catalogs, island: IslandId): SpawnRef[] {
  const out: SpawnRef[] = [];
  for (const [tag, { n, chance }] of Object.entries(SPAWN_PLAN[island] ?? {})) {
    const items = data.itemList.filter(i => i.kind === 'find' && i.find?.tag === tag && i.find.islands.includes(island)).map(i => i.id);
    if (!items.length) continue;
    for (let k = 0; k < n; k++) out.push({ id: `${island}_${tag}_${k}`, items, chance });
  }
  return out;
}

/** Orchard trees on Isla Shimu (spot id → fruit). */
export const SHIMU_TREES: { spot: string; fruit: ItemId }[] = [
  { spot: 'tree_0', fruit: 'f_apple' }, { spot: 'tree_1', fruit: 'f_orange' }, { spot: 'tree_2', fruit: 'f_mango' },
  { spot: 'tree_3', fruit: 'f_apple' }, { spot: 'tree_4', fruit: 'f_orange' },
];

export const PLOTS = ['plot_0', 'plot_1', 'plot_2', 'plot_3', 'plot_4', 'plot_5'];

/** Run every selector for a profile (the UI does this all the time); returns a JSON-able bundle. */
export function allSelectors(game: Game, pid: string, spawns: SpawnRef[] = []): unknown {
  const s = game.store.get();
  const env = game.env();
  return {
    active: sel.activeProfile(s)?.id,
    profiles: sel.profileList(s),
    others: sel.otherProfiles(s, pid),
    hud: sel.hud(s, env, pid),
    log: sel.questLog(s, env, pid),
    progress: sel.dayProgress(s, env, pid),
    gift: sel.dailyGift(s, env, pid),
    islands: sel.islandList(s, env, pid),
    lighthouse: sel.lighthouse(s, env, pid),
    world: sel.worldState(s, env),
    wardrobe: sel.wardrobe(s, env, pid),
    collections: sel.collections(s, env, pid),
    bag: sel.inventory(s, env, pid),
    boxes: sel.boxList(s, pid),
    boutique: sel.boutique(s, env, pid),
    tiendita: sel.tiendita(s, env, pid),
    sellable: sel.sellable(s, env, pid),
    premios: sel.premios(s, env, pid),
    album: sel.album(s, env, pid),
    mail: sel.mailbox(s, pid),
    carinito: sel.carinito(s, env, pid),
    friends: sel.friendList(s, env, pid),
    spawns: sel.spawnStates(s, env, pid, spawns),
    hidden: sel.hiddenSpawns(s, env, pid, spawns),
    trees: sel.treesShaken(s, env, pid),
    garden: sel.garden(s, env, pid, PLOTS),
    fiesta: sel.fiesta(s, env, pid),
    quiet: sel.isQuietTime(s, game.clock.now()),
    approvals: sel.approvals(s),
    deliver: sel.premiosToDeliver(s),
    tasks: sel.taskList(s, env),
    parent: sel.parentOverview(s, env),
    readAloud: sel.readAloud(s, pid),
    ownTasks: sel.ownTasks(s, env, pid),
    houses: sel.houses(s, env, pid),
    visits: sel.otherProfiles(s, pid).map(c => sel.visitCard(s, env, c.id)),
    room: sel.room(s, env, pid),
    roomState: sel.roomState(s, env, pid),
    furnitureStock: sel.furnitureStock(s, env, pid),
    styleStock: sel.styleStock(s, env, pid),
    services: env.data.npcList.map(n => sel.npcServices(s, env, pid, n.id)),
  };
}
