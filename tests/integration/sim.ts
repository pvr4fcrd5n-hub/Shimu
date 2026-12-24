/**
 * The 21-day simulation used by pacing.test.ts (kept separate so balance experiments can reuse it
 * with modified catalogs). 21 days of winter break (Dec 19 – Jan 8) through `createGame` with the real catalogs.
 *
 * Kids (play styles):
 *  - typical: the design's pacing kid (§10) — 4 life quests of mixed effort, 2 Aventuras, talks to
 *    friends, collects and sells finds (home island + orchard), one gift, the piñata, a Cariñito;
 *  - light: 2 easy tasks (every 4th day 1 + "Hoy no"), little play, skips days 9 and 16;
 *  - eager: does everything every day (all Aventuras, garden, a second island daily, shopping).
 * typical + light share one device (twins); eager runs on its own device with a light twin.
 *
 * Asserts the design's pacing targets within a tolerance and prints day-by-day tables plus the
 * income breakdown by source. The eager kid is reported, not held to the targets.
 */
import { expect } from 'vitest';
import { CATALOGS } from '../../src/data';
import type { Catalogs } from '../../src/data/schema';
import type { GameEvent, IslandQuest, ProfileId } from '../../src/core/types';
import * as sel from '../../src/core/selectors';
import { boxPool } from '../../src/core/boxes';
import { allSelectors, expectOk, islandSpawns, localMs, makeGame, moveDays, PLOTS, SHIMU_TREES, type TestGame } from './helpers';

let data: Catalogs = CATALOGS;
let SPAWNS = { shimu: islandSpawns(data, 'shimu'), coral: islandSpawns(data, 'coral'), bosque: islandSpawns(data, 'bosque'), cumbre: islandSpawns(data, 'cumbre'), numeros: islandSpawns(data, 'numeros') } as const;
type IslandKey = keyof typeof SPAWNS;
let HOME_NPCS = data.npcList.filter(n => n.island === 'shimu').map(n => n.id);
export let POOL_SIZE = boxPool({ data } as never, '2026-12-20').length;

export interface Style {
  name: string;
  /** Aventuras done per day (at most). */
  aventuras: number;
  /** Friends talked to per day (rotating). */
  talks: number;
  /** Home-island find spawns visited per day. */
  homeFinds: number;
  trees: boolean;
  garden: boolean;
  /** Visit one other unlocked island a day and collect there. */
  tour: boolean;
  gift: boolean;
  shop: boolean;
  /** Real-life days skipped entirely (1-based). */
  skips: Set<number>;
  /** Pass the last task on these days. */
  passDay: (d: number) => boolean;
  playMinutes: number;
}

export const TYPICAL: Style = {
  name: 'typical', aventuras: 2, talks: 3, homeFinds: 8, trees: true, garden: false, tour: false, gift: true, shop: true,
  skips: new Set(), passDay: () => false, playMinutes: 15,
};
export const EAGER: Style = {
  name: 'eager', aventuras: 99, talks: 4, homeFinds: 99, trees: true, garden: true, tour: true, gift: true, shop: true,
  skips: new Set(), passDay: () => false, playMinutes: 25,
};
export const LIGHT: Style = {
  name: 'light', aventuras: 0, talks: 1, homeFinds: 3, trees: false, garden: false, tour: false, gift: false, shop: false,
  skips: new Set([9, 16]), passDay: d => d % 4 === 3, playMinutes: 5,
};

export interface Row {
  day: number; date: string; pearls: number; income: number; stars: number; dayStars: number; level: number; xp: number;
  dayXp: number; boxes: number; boxPieces: number; outfits: number; islands: string; aventuras: number; streak: number;
}

export interface KidLog {
  rows: Row[]; boxPieces: number; converted: number; aventuras: number; unlockDay: Record<string, number>;
  /** Box pieces that were outfit pieces / furniture (the pool holds both). */
  boxOutfits: number; boxFurniture: number;
  /** Pearls / XP by source and box pieces by box source, over the whole run. */
  pearlsBy: Record<string, number>; xpBy: Record<string, number>; piecesBy: Record<string, number>;
}

const newLog = (): KidLog => ({
  rows: [], boxPieces: 0, converted: 0, aventuras: 0, unlockDay: {}, boxOutfits: 0, boxFurniture: 0, pearlsBy: {}, xpBy: {}, piecesBy: {},
});
const bump = (r: Record<string, number>, k: string, n = 1) => { if (n) r[k] = (r[k] ?? 0) + n; };

function track(t: TestGame, logs: Record<ProfileId, KidLog>): void {
  t.game.bus.on((e: GameEvent) => {
    if (!('profile' in e)) return;
    const log = logs[e.profile];
    if (!log) return;
    switch (e.type) {
      case 'reward':
        bump(log.pearlsBy, e.reason, e.reward.pearls ?? 0);
        bump(log.xpBy, e.reason, e.reward.xp ?? 0);
        break;
      case 'box_opened':
        log.boxPieces += e.loot.items.length;
        for (const g of e.loot.items) {
          if (data.items[g.item]?.kind === 'furniture') log.boxFurniture++; else log.boxOutfits++;
        }
        log.converted += e.loot.duplicatesConverted.length;
        bump(log.pearlsBy, 'box', e.loot.pearls);
        break;
      case 'level_up': bump(log.pearlsBy, 'level_up', e.reward.pearls ?? 0); break;
      case 'day_complete':
        bump(log.pearlsBy, 'day_complete', e.reward.pearls ?? 0);
        bump(log.xpBy, 'day_complete', e.reward.xp ?? 0);
        break;
      case 'quest_done': if (e.quest.kind === 'island') log.aventuras++; break;
      default: break;
    }
  });
}

// ───────────── play helpers ─────────────

function openAll(t: TestGame, pid: ProfileId, log: KidLog): void {
  const p = () => t.game.store.get().profiles[pid];
  while (p().boxes.length) {
    const box = p().boxes[0];
    const loot = expectOk(t.game.actions.openBox(box.id), 'openBox');
    const src = box.source.startsWith('level') ? 'level' : box.source.split(':')[0];
    bump(log.piecesBy, src, loot.items.length);
  }
}

function wrapUp(t: TestGame, pid: ProfileId, log: KidLog): void {
  const a = t.game.actions;
  const p = () => t.game.store.get().profiles[pid];
  for (const l of p().mailbox.filter(x => !x.claimed)) expectOk(a.claimLetter(l.id), 'claimLetter');
  for (const l of p().mailbox.filter(x => !x.read)) expectOk(a.readLetter(l.id), 'read');
  for (const id of sel.lighthouse(t.game.store.get(), t.game.env(), pid).claimable) expectOk(a.claimTeamMilestone(id), 'team');
  openAll(t, pid, log);
  for (const c of sel.collections(t.game.store.get(), t.game.env(), pid).filter(x => x.claimable)) expectOk(a.claimCollection(c.id), 'collection');
  openAll(t, pid, log);
}

/** Sell every find except one of each item a friend loves (kept as gifts). */
function sellFinds(t: TestGame, pid: ProfileId): void {
  const loved = new Set(data.npcList.flatMap(n => n.loves));
  const list = sel.sellable(t.game.store.get(), t.game.env(), pid)
    .map(e => ({ item: e.item, qty: loved.has(e.item) ? e.qty - 1 : e.qty }))
    .filter(e => e.qty > 0);
  if (list.length) expectOk(t.game.actions.sellMany(list), 'sellMany');
}

function collect(t: TestGame, island: IslandKey, limit = Infinity): void {
  let n = 0;
  for (const s of SPAWNS[island]) {
    if (n >= limit) break;
    const r = t.game.actions.collectFind(s);
    if (r.ok) n++;
    else expect(['empty', 'already_done']).toContain(r.error);
  }
}

function doAventura(t: TestGame, pid: ProfileId, q: IslandQuest): void {
  const a = t.game.actions;
  const p = () => t.game.store.get().profiles[pid];
  const g = q.goal;
  if (q.island !== p().world.island) expectOk(a.travel(q.island), 'travel');
  switch (g.type) {
    case 'visit': a.visitSpot(g.spot); break;
    case 'emote': a.emoteNear(g.npc); break;
    case 'talk': for (const npc of g.npcs) a.talk(npc); break;
    case 'wear': {
      for (const s of sel.wardrobe(t.game.store.get(), t.game.env(), pid).filter(x => !g.slot || x.slot === g.slot)) {
        const other = s.pieces.find(x => !x.worn);
        if (other) { expectOk(a.equip(other.item), 'equip'); break; }
      }
      break;
    }
    case 'deliver': {
      if ((p().inventory[g.item] ?? 0) <= 0) {
        const stock = sel.tiendita(t.game.store.get(), t.game.env(), pid).find(e => e.item === g.item);
        if (stock?.canBuy) expectOk(a.buy(g.item), 'buy for deliver');
      }
      if ((p().inventory[g.item] ?? 0) > 0) expectOk(a.giveGift(g.npc, g.item), 'deliver');
      break;
    }
    case 'collect': collect(t, q.island as IslandKey); break;
    case 'water': for (const plot of PLOTS) if (p().world.plants[plot]) a.waterPlot(plot); break;
    case 'shake': for (const tree of SHIMU_TREES) a.shakeTree(tree.spot, tree.fruit); break;
  }
  if (p().world.island !== 'shimu') expectOk(a.travel('shimu'), 'travel home');
}

function garden(t: TestGame, pid: ProfileId): void {
  const a = t.game.actions;
  const s = () => t.game.store.get();
  const p = () => s().profiles[pid];
  for (const v of sel.garden(s(), t.game.env(), pid, PLOTS).plots) if (v.ripe) expectOk(a.harvestPlot(v.plotId), 'harvest');
  for (const plot of PLOTS) {
    if (p().world.plants[plot]) continue;
    let seed = sel.inventory(s(), t.game.env(), pid).seeds[0]?.item;
    if (!seed && p().wallet.pearls >= 80) { expectOk(a.buy('seed_daisy', 2), 'buy seeds'); seed = 'seed_daisy'; }
    if (seed) expectOk(a.plantSeed(plot, seed), 'plant');
  }
  for (const plot of PLOTS) if (p().world.plants[plot]) a.waterPlot(plot);
}

function playDay(t: TestGame, style: Style, pid: ProfileId, twin: ProfileId, d: number, log: KidLog): void {
  if (style.skips.has(d)) return;
  const a = t.game.actions;
  const s = () => t.game.store.get();
  const p = () => s().profiles[pid];
  expectOk(a.selectProfile(pid), 'select');
  expectOk(a.claimDailyGift(), 'daily gift');

  // Tareas de hoy
  const open = sel.questLog(s(), t.game.env(), pid)!.life.filter(r => !r.carried && r.quest.status === 'open');
  open.forEach((row, i) => {
    if (style.passDay(d) && i === open.length - 1) expectOk(a.passQuest(row.quest.id), 'pass');
    else {
      const r = expectOk(a.completeQuest(row.quest.id), 'complete');
      if (i === open.length - 1) expect(r.dayCompleteReady).toBe(true);
    }
  });
  if (sel.dayProgress(s(), t.game.env(), pid)!.ready) expectOk(a.claimDayComplete(), 'day complete');

  // the island
  if (p().world.island !== 'shimu') expectOk(a.travel('shimu'), 'travel home');
  collect(t, 'shimu', style.homeFinds);
  if (style.trees) for (const tree of SHIMU_TREES) expectOk(a.shakeTree(tree.spot, tree.fruit), 'shake');
  if (style.garden) garden(t, pid);
  for (let k = 0; k < style.talks; k++) a.talk(HOME_NPCS[(d * style.talks + k) % HOME_NPCS.length]);

  // Aventuras
  for (const q of sel.questLog(s(), t.game.env(), pid)!.island.filter(x => x.status === 'open').slice(0, style.aventuras)) doAventura(t, pid, q);

  if (style.tour) {
    const away = p().islands.unlocked.filter(i => i !== 'shimu') as IslandKey[];
    if (away.length) {
      const island = away[d % away.length];
      expectOk(a.travel(island), 'travel');
      collect(t, island);
      const local = data.npcList.find(n => n.island === island);
      if (local) a.talk(local.id);
      expectOk(a.travel('shimu'), 'travel back');
    }
  }

  if (style.gift) {
    for (const npc of data.npcList) {
      const item = npc.loves.find(i => (p().inventory[i] ?? 0) > 0);
      if (item && p().islands.unlocked.includes(npc.island) && sel.friendInfo(s(), t.game.env(), pid, npc.id)!.canGift) {
        expectOk(a.giveGift(npc.id, item), 'gift');
        break;
      }
    }
  }

  if (sel.carinito(s(), t.game.env(), pid).canSend) expectOk(a.sendCarinito(twin, d), 'cariñito');
  const f = sel.fiesta(s(), t.game.env(), pid);
  if (f.canHitPinata) expectOk(a.hitPinata(), 'pinata');
  const bread = sel.rosca(s(), t.game.env(), pid);
  if (bread?.open && !bread.today) expectOk(a.shareRosca({ tops: [], found: bread.lucky }), 'rosca');
  wrapUp(t, pid, log);

  const fresh = sel.wardrobe(s(), t.game.env(), pid).flatMap(x => x.pieces).find(x => x.fresh);
  if (fresh) expectOk(a.equip(fresh.item), 'equip fresh');
  sellFinds(t, pid);
  if (style.shop) {
    const buy = sel.boutique(s(), t.game.env(), pid).find(e => e.canBuy && p().wallet.pearls >= e.price + 40);
    if (buy) expectOk(a.buy(buy.item), 'boutique');
  }
  for (let k = 0; k < style.playMinutes / 2; k++) a.playTick(120);
  JSON.stringify(allSelectors(t.game, pid, SPAWNS.shimu));
}

function snapshot(t: TestGame, pid: ProfileId, d: number, log: KidLog): void {
  const p = t.game.store.get().profiles[pid];
  const sum = p.history[t.game.env().day];
  const prev = log.rows[log.rows.length - 1];
  for (const isl of p.islands.unlocked) if (!(isl in log.unlockDay)) log.unlockDay[isl] = d;
  log.rows.push({
    day: d, date: t.game.env().day.slice(5), pearls: p.wallet.pearls, income: sum?.pearls ?? 0, stars: p.wallet.stars,
    dayStars: sum?.stars ?? 0, level: p.level, xp: p.xp, dayXp: p.xp - (prev?.xp ?? 0), boxes: p.stats.boxesOpened ?? 0,
    boxPieces: log.boxPieces, outfits: Object.keys(p.inventory).filter(id => data.items[id]?.kind === 'outfit').length,
    islands: p.islands.unlocked.map(i => i.slice(0, 3)).join('+'), aventuras: log.aventuras, streak: p.streak.current,
  });
}

const pad = (v: string | number, n: number) => String(v).padStart(n);

export function report(name: string, log: KidLog): string {
  const head = ' day  date   pearls  +prl  stars  +st  lvl    xp   +xp  boxes  boxPcs  outfits  avent  streak  islands';
  const lines = log.rows.map(r => [pad(r.day, 4), ` ${r.date}`, pad(r.pearls, 7), pad(r.income, 5), pad(r.stars, 6), pad(r.dayStars, 4),
    pad(r.level, 4), pad(r.xp, 5), pad(r.dayXp, 5), pad(r.boxes, 6), pad(r.boxPieces, 7), pad(r.outfits, 8), pad(r.aventuras, 6),
    pad(r.streak, 7), `  ${r.islands}`].join(''));
  const fmt = (r: Record<string, number>) => Object.entries(r).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ');
  return [`── ${name} ──`, head, ...lines,
    `pearls by source (21 days): ${fmt(log.pearlsBy)}`,
    `XP by source (21 days, level-ups excluded): ${fmt(log.xpBy)}`,
    `box pieces by box source: ${fmt(log.piecesBy)}`,
    `box pieces by kind: outfit ${log.boxOutfits}, furniture ${log.boxFurniture}`].join('\n');
}

const AVATAR = { species: 'zorrito', fur: '#F2A65A', belly: '#FFF3E2', accent: '#7A4A2A', eyes: 'dot' } as const;

export function simulate(a: Style, b: Style, catalogs: Catalogs = CATALOGS, days = 21, seed?: number) {
  data = catalogs;
  SPAWNS = { shimu: islandSpawns(data, 'shimu'), coral: islandSpawns(data, 'coral'), bosque: islandSpawns(data, 'bosque'), cumbre: islandSpawns(data, 'cumbre'), numeros: islandSpawns(data, 'numeros') };
  HOME_NPCS = data.npcList.filter(n => n.island === 'shimu').map(n => n.id);
  POOL_SIZE = boxPool({ data } as never, '2026-12-20').length;
  const t = makeGame({ start: localMs(2026, 12, 19, 9), data, seed });
  const act = t.game.actions;
  const pa = expectOk(act.createProfile({ name: 'Uno', avatar: AVATAR }));
  const pb = expectOk(act.createProfile({ name: 'Dos', avatar: { ...AVATAR, species: 'conejito' } }));
  expectOk(act.completeSetup());
  // the pacing paragraph's 4 tasks of mixed effort: 1 + 2 + 2 + 3 stars
  for (const [title, effort] of [['Tender la cama', 1], ['Leer 20 minutos', 2], ['Recoger mi cuarto', 2], ['Ayudar en la cocina', 3]] as const) {
    expectOk(act.addTask({ title, icon: 'star', category: 'hogar', effort, schedule: { kind: 'daily' }, assignees: [pa] }));
  }
  for (const title of ['Lavarme los dientes', 'Tender mi cama']) {
    expectOk(act.addTask({ title, icon: 'star', category: 'cuerpo', effort: 1, schedule: { kind: 'daily' }, assignees: [pb] }));
  }
  const logs: Record<ProfileId, KidLog> = { [pa]: newLog(), [pb]: newLog() };
  track(t, logs);
  let minPearls = Infinity;
  for (let d = 1; d <= days; d++) {
    if (d > 1) moveDays(t.clock, 1, 9);
    expectOk(act.tick());
    playDay(t, a, pa, pb, d, logs[pa]);
    t.clock.advance(3 * 3600_000);
    playDay(t, b, pb, pa, d, logs[pb]);
    for (const pid of [pa, pb]) {
      snapshot(t, pid, d, logs[pid]);
      minPearls = Math.min(minPearls, t.game.store.get().profiles[pid].wallet.pearls);
    }
  }
  return { t, pa, pb, A: logs[pa], B: logs[pb], minPearls };
}

export const avg = (rows: Row[], f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0) / rows.length;

export function summary(name: string, log: KidLog): string {
  const r = log.rows;
  return `${name}: ${avg(r, x => x.income).toFixed(1)} pearls/day, ${avg(r, x => x.dayXp).toFixed(1)} XP/day, ` +
    `${avg(r, x => x.dayStars).toFixed(2)} stars/day, level ${r[6].level} on day 7 and ${r[20].level} on day 21, ` +
    `coral day ${log.unlockDay.coral}, bosque day ${log.unlockDay.bosque ?? '—'}, ${log.boxPieces} box pieces ` +
    `(${log.boxOutfits} outfit, ${log.boxFurniture} furniture; pool ${POOL_SIZE})`;
}

