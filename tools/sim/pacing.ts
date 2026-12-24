/**
 * Six-week pacing simulation engine for one family of three (Luna, Sol, Mar).
 *
 * HOW TO RUN (from the repository root; not part of `npm test`):
 *
 *   npx vitest run --config tools/sim/vitest.config.ts --maxWorkers=1
 *
 * `pacing.sim.test.ts` runs the scenarios (5 seeds each) through this engine and writes the raw
 * results to tools/sim/out/data.json (override the folder with the SHIMU_SIM_OUT environment
 * variable) plus `tables.md` next to it. See tools/sim/README.md.
 *
 * What it drives: the real game façade (`createGame` in src/core/game.ts, the same object the app
 * uses: every action runs the pure core function inside one immer update and emits its events),
 * with the real catalogs (`CATALOGS`), the real island layouts (`ISLAND_DEFS`: find spawns, fruit
 * trees, garden plots, spots) and the real learning engine (`createLearning`) loaded with the five
 * shipped packs in public/content/packs. Lessons are played step by step through the engine's own
 * session run (`buildSession` → `startRun` → `answer`/`next` → `summarize` → `finishStudy`).
 *
 * Nothing is granted by writing save fields. Stand-ins for things the 3D world does:
 *   - walking: `travel`, `collectFind(spawn)`, `shakeTree(spot, fruit)`, `visitSpot`, `emoteNear`
 *     are called with the ids from the real island data, as the engine would when the avatar
 *     reaches them (no position check exists in core for these).
 *   - the lesson screen: answers are produced by `correctAnswer(question)` (right) or the string
 *     '__nope__' (wrong); the clock advances 4 s per step.
 * Refusals of real functions (limits, levels, pearls) are counted, never bypassed.
 *
 * Determinism: the game seed and every behaviour roll derive from (scenario, seed, player, day,
 * purpose) through the core's own `createRng(seedFrom(...))`. Same seed → same output.
 */
import { createGame, createManualClock, type Game, type ManualClock, type SpawnRef } from '../../src/core/game';
import { CATALOGS } from '../../src/data';
import { ISLAND_DEFS } from '../../src/data/islands';
import * as sel from '../../src/core/selectors';
import { CONFIG } from '../../src/core/config';
import { correctAnswer, createLearning, isNew, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { expansionInfo } from '../../src/core/home';
import type { ContentPack, GameEvent, IslandQuest, ItemDef, Profile, ProfileId, SaveFile, StudyQuest } from '../../src/core/types';
import shippedIndex from '../../public/content/index.json';

export const DATA = CATALOGS;

// ───────────── the shipped study packs (as the app loads them from content/index.json) ─────────────

const PACK_FILES = import.meta.glob('../../public/content/packs/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export function shippedPacks(): ContentPack[] {
  return (shippedIndex as { packs: { file: string }[] }).packs.map(e => {
    const raw = PACK_FILES[`../../public/content/${e.file}`];
    if (!raw) throw new Error(`missing pack ${e.file}`);
    return JSON.parse(JSON.stringify(raw)) as ContentPack;
  });
}

// ───────────── island data from the real layouts ─────────────

type Isl = 'shimu' | 'coral' | 'bosque';
const ISL: Isl[] = ['shimu', 'coral', 'bosque'];
const SPAWNS: Record<Isl, (SpawnRef & { tag: string })[]> = Object.fromEntries(
  ISL.map(i => [i, ISLAND_DEFS[i].finds.map(f => ({ id: f.id, items: f.items, chance: f.chance, tag: f.tag }))]),
) as never;
const TREES: Record<Isl, { spot: string; fruit: string }[]> = Object.fromEntries(
  ISL.map(i => [i, ISLAND_DEFS[i].spots.filter(s => s.service === 'tree' && s.item).map(s => ({ spot: s.id, fruit: s.item! }))]),
) as never;
const PLOTS = ISLAND_DEFS.shimu.spots.filter(s => s.service === 'plot').map(s => s.id);
const HOME_NPCS = DATA.npcList.filter(n => n.island === 'shimu').map(n => n.id);
/** Items any friend loves or a deliver Aventura asks for: kept (one each) instead of sold. */
const KEEP = new Set<string>([
  ...DATA.npcList.flatMap(n => n.loves),
  ...DATA.questTemplates.flatMap(t => (t.goal.type === 'deliver' ? [t.goal.item] : [])),
]);
const WRONG = '__nope__';

// ───────────── supply: what a player can own ─────────────

export const OWNABLE_KINDS = ['outfit', 'furniture', 'wall', 'floor'] as const;
export const OBTAINABLE: ItemDef[] = DATA.itemList.filter(d =>
  (OWNABLE_KINDS as readonly string[]).includes(d.kind) && d.sources.some(s => ['starter', 'box', 'shop', 'event', 'friend'].includes(s)));
const OBTAINABLE_IDS = new Set(OBTAINABLE.map(d => d.id));
/** Box pool (outfit pieces and furniture with source 'box', seasonal ones included) and the shops' catalog. */
export const BOX_POOL_IDS = new Set(OBTAINABLE.filter(d => (d.kind === 'outfit' || d.kind === 'furniture') && d.sources.includes('box')).map(d => d.id));
export const SOLD_IDS = new Set(OBTAINABLE.filter(d => d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0 && d.rarity <= 3).map(d => d.id));

// ───────────── players and scenarios ─────────────

export interface PlayerSpec {
  name: 'Luna' | 'Sol' | 'Mar';
  stage: 'peque' | 'grande';
  /** Local hour she plays (the three share one device: morning, noon, afternoon). */
  hour: number;
  /** Plays on day index d (0 = Dec 18)? */
  plays: (d: number) => boolean;
  /** Probability of doing each parent task. */
  taskP: number;
  /** Lessons attempted per day at most, probability of starting each, probability of a right answer. */
  lessons: number;
  lessonP: number;
  correctP: number;
  /** Extra practices after the day's lessons. */
  extra: number;
  /** Aventuras attempted per day at most, and probability of finishing each one that needs a trip. */
  quests: number;
  questP: number;
  /** Friends talked to per day (99 = everyone reachable). */
  talks: number;
  /** A gift every N days (when she owns something giftable). */
  giftEvery: number;
  shakes: number;
  finds: number;
  /** Mis metas ('grande'): goals added per day, effort of each, probability of doing each. */
  goals?: { efforts: (1 | 2 | 3)[]; p: number };
  /** The parent sets her lessons per day to this on day 1 (setStudyPlan); default plan otherwise. */
  plan?: number;
  /** Uses her one "Hoy no" on a leftover quest when that makes the day complete. */
  usePass?: boolean;
  /**
   * Learning curve: the chance of a right answer rises with practice,
   *   p = 1 - (1 - correctP) * learnCurve^(right answers to that item so far).
   * Unset = a flat `correctP` forever (nothing is ever learnt).
   */
  learnCurve?: number;
  /**
   * Explores a side island for fun: after the home finds she flies to the newest side island she
   * has (Bosque, else Coral), talks to its friends and picks up `exploreFinds` finds (default 4) there.
   */
  explore?: boolean;
  exploreFinds?: number;
  /**
   * Collects everything: with `explore`, visits EVERY side island she has (not only the newest),
   * picks up `exploreFinds` finds on each and shakes `shakes` trees there too.
   */
  exploreAll?: boolean;
  /** Sends a Cariñito to every sibling each day (the design allows one per pair); default one a day, rotating. */
  carinitoAll?: boolean;
  /** Shop purchases a day at most; overrides the scenario's `buy` for this player. */
  buysPerDay?: number;
}

export interface Scenario {
  id: string;
  label: string;
  players: PlayerSpec[];
  /** Spending policy: 'items' (base) or 'premios' (a 200-pearl coupon a week first). */
  policy: 'items' | 'premios';
  days: number;
  /** Keep this many pearls after a shop purchase. */
  keep: number;
  /** 'one' = one shop purchase a day (the policy as written); 'all' = repeat while something new is affordable. */
  buy: 'one' | 'all';
}

export const LUNA: PlayerSpec = {
  name: 'Luna', stage: 'peque', hour: 9, plays: () => true, taskP: 0.85, lessons: 99, lessonP: 0.8, correctP: 0.8, extra: 0,
  quests: 99, questP: 0.8, talks: 4, giftEvery: 2, shakes: 6, finds: 8,
};
export const LUNA_LIGHT: PlayerSpec = {
  ...LUNA, plays: d => [0, 2, 4, 5].includes(d % 7), taskP: 0.6, lessons: 1, lessonP: 1, plan: 1,
};
export const LUNA_PASS: PlayerSpec = { ...LUNA, usePass: true };
export const SOL: PlayerSpec = {
  name: 'Sol', stage: 'peque', hour: 12, plays: () => true, taskP: 1, lessons: 99, lessonP: 1, correctP: 0.95, extra: 3,
  quests: 99, questP: 1, talks: 99, giftEvery: 1, shakes: 6, finds: 8,
};
export const MAR: PlayerSpec = {
  name: 'Mar', stage: 'grande', hour: 16, plays: () => true, taskP: 0.8, lessons: 2, lessonP: 1, correctP: 0.7, extra: 0,
  quests: 1, questP: 1, talks: 2, giftEvery: 2, shakes: 6, finds: 8, goals: { efforts: [1, 2], p: 0.7 }, plan: 2,
};

/** Mar on the default study plan (3 lessons a day), doing all three. */
export const MAR_PLAN3: PlayerSpec = { ...MAR, lessons: 3, plan: undefined };

/**
 * The "real" behaviour on top of a profile: learns with practice (0.75 decay of the wrong-answer
 * chance per right answer), up to 3 shop purchases a day, a Cariñito to every sibling.
 */
export const realistic = (p: PlayerSpec): PlayerSpec => ({ ...p, learnCurve: 0.75, buysPerDay: 3, carinitoAll: true });
/** Real Luna also explores: 4 of her 8 finds on her newest side island, and she talks to its friend. */
export const LUNA_REAL: PlayerSpec = realistic({ ...LUNA, finds: 4, explore: true, exploreFinds: 4 });
export const SOL_REAL: PlayerSpec = realistic(SOL);
export const MAR_REAL: PlayerSpec = realistic(MAR);
/** Real Luna who collects everything: every find on Shimu and on every side island she has, every tree. */
export const LUNA_COLLECTOR: PlayerSpec = { ...LUNA_REAL, finds: 99, explore: true, exploreFinds: 99, exploreAll: true, shakes: 99 };

/** Mar's four parent tasks (efforts 1, 2, 2, 3), titles from the "Hermana o hermano mayor" routine. */
const MAR_TASKS: [string, 1 | 2 | 3][] = [['Tender mi cama', 1], ['Leer 30 minutos', 2], ['Ordenar mi cuarto', 2], ['Cuidar a los peques un rato', 3]];

// ───────────── records ─────────────

export interface DayRec {
  d: number;
  date: string;
  played: boolean;
  wallet: number;
  stars: number;
  xp: number;
  level: number;
  dayStars: number;
  dayXp: number;
  earned: Record<string, number>;
  spent: Record<string, number>;
  life: { total: number; done: number; pending: number; passed: number; approvedToday: number };
  study: { titles: string[]; planned: number; learn: number; review: number; done: number; freshLeft: number; freshTotal: number; extraPaid: number; empty: number; refusedPay: number };
  island: { total: number; done: number; templates: string[] };
  dayComplete: boolean;
  boxes: { opened: number; pieces: number; outfit: number; furniture: number; converted: number; convertedPearls: number; bySource: Record<string, number> };
  owned: { outfit: number; furniture: number; style: number; obtainable: number; boxPool: number; sold: number };
  shop: { boutiqueNew: number; furnitureNew: number; styleNew: number; newAffordable: number; bought: string | null; walletAtShop: number; saving: string | null };
  events: string[];
  /** `repeat` counts every talk with a line heard before (a second talk the same day included); `sameDay` is the part of it that is the day's own line again. */
  dialogue: { lines: number; fresh: number; repeat: number; sameDay: number };
  refusals: Record<string, number>;
  streak: number;
  hearts: Record<string, number>;
  collectionsClose: number;
}

export interface RunResult {
  scenario: string;
  seed: number;
  players: Record<string, { stage: string; days: DayRec[] }>;
  family: { d: number; stars: number }[];
  /** Per player: dialogue lines seen per friend and kind, first repeat day. */
  dialogue: Record<string, Record<string, {
    daily: number; fiesta: number; dailyRepeatDay: number | null; fiestaRepeatDay: number | null;
    /** First day a line heard on an EARLIER day came again (same-day re-talks ignored). */
    dailyRepeatDayX?: number | null; fiestaRepeatDayX?: number | null;
  }>>;
  /** Per player: island quest template counts. */
  templates: Record<string, Record<string, number>>;
  /** Per player: day the planner first had nothing new for her (all items of her packs seen). */
  studyNothingNew: Record<string, number | null>;
  reconcileErrors: string[];
}

// ───────────── the engine ─────────────

const AVATARS = {
  Luna: { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' },
  Sol: { species: 'zorrito', fur: '#F2A65A', belly: '#FFF3E2', accent: '#7A4A2A', eyes: 'dot' },
  Mar: { species: 'panda', fur: '#FFFFFF', belly: '#EEEEEE', accent: '#4466AA', eyes: 'dot' },
} as const;

function localMs(y: number, m: number, d: number, h = 12, min = 0): number {
  return new Date(y, m - 1, d, h, min).getTime();
}

function ok<T>(r: { ok: true; value: T } | { ok: false; error: string }, what: string): T {
  if (!r.ok) throw new Error(`${what} failed: ${r.error}`);
  return r.value;
}

const bump = (r: Record<string, number>, k: string, n = 1) => { if (n) r[k] = (r[k] ?? 0) + n; };

export function runScenario(sc: Scenario, seed: number): RunResult {
  const learning: LearningEngine = createLearning(shippedPacks());
  if (learning.lib.rejected().length) throw new Error(`rejected packs: ${JSON.stringify(learning.lib.rejected())}`);
  const clock: ManualClock = createManualClock(localMs(2026, 12, 18, 8, 0));
  const game: Game = createGame({ storage: null, data: DATA, clock, seed: `pacing|${sc.id}|${seed}`, scheduler: null, strict: true, learning });
  const A = game.actions;
  const S = () => game.store.get();
  const env = () => game.env();
  const roll = (...k: (string | number)[]) => createRng(seedFrom('beh', sc.id, seed, ...k));

  // ── family setup (day 1, 8:00): three profiles, the tasks, the Premios ──
  const pids: Record<string, ProfileId> = {};
  for (const p of sc.players) pids[p.name] = ok(A.createProfile({ name: p.name, avatar: { ...AVATARS[p.name] }, stage: p.stage }), 'createProfile');
  ok(A.completeSetup(), 'completeSetup');
  const peques = sc.players.filter(p => p.stage === 'peque').map(p => pids[p.name]);
  ok(A.addRoutine('vacaciones', peques), 'addRoutine');
  const mar = sc.players.find(p => p.name === 'Mar');
  if (mar) {
    for (const [title, effort] of MAR_TASKS) {
      ok(A.addTask({ title, icon: 'star', category: 'hogar', effort, schedule: { kind: 'daily' }, assignees: [pids.Mar] }), 'addTask');
    }
  }
  for (const p of sc.players) if (p.plan !== undefined) ok(A.setStudyPlan(pids[p.name], { sessionsPerDay: p.plan }), 'setStudyPlan');
  if (sc.policy === 'premios') {
    for (const c of Object.values(S().family.coupons)) ok(A.updateCoupon(c.id, { active: true }), 'updateCoupon');
  }
  const coupon200 = Object.values(S().family.coupons).find(c => c.price === 200);

  // ── per-day accumulators, fed by the game's event bus ──
  interface Acc { earned: Record<string, number>; events: string[]; boxes: DayRec['boxes']; approved: number }
  const freshAcc = (): Acc => ({ earned: {}, events: [], boxes: { opened: 0, pieces: 0, outfit: 0, furniture: 0, converted: 0, convertedPearls: 0, bySource: {} }, approved: 0 });
  const acc: Record<ProfileId, Acc> = {};
  const name = (pid: ProfileId) => Object.keys(pids).find(n => pids[n] === pid)!;
  for (const n of Object.keys(pids)) acc[pids[n]] = freshAcc();
  /** Set while claiming a letter: where its pearls came from. */
  let letterKind = 'letter';
  let boxSource = '';
  game.bus.on((e: GameEvent) => {
    if (!('profile' in e)) return;
    const a = acc[e.profile];
    if (!a) return;
    switch (e.type) {
      case 'reward': {
        const pearls = e.reward.pearls ?? 0;
        let src: string = e.reason;
        if (e.reason === 'quest_study') src = e.label === 'Práctica extra' ? 'extra_practice' : 'study';
        else if (e.reason === 'quest_life') src = 'life';
        else if (e.reason === 'quest_island') src = 'island';
        else if (e.reason === 'daily_gift') src = 'daily_gift';
        else if (e.reason === 'friend') src = 'friendship';
        else if (e.reason === 'letter') src = letterKind;
        else if (e.reason === 'find') src = 'tree';
        else if (e.reason === 'other') src = e.label === 'Piñata' ? 'pinata' : `other:${e.label}`;
        bump(a.earned, src, pearls);
        break;
      }
      case 'level_up': bump(a.earned, 'level_up', e.reward.pearls ?? 0); a.events.push(`level:${e.level}`); break;
      case 'day_complete': bump(a.earned, 'day_complete', e.reward.pearls ?? 0); break;
      case 'team_goal': bump(a.earned, 'team', e.reward.pearls ?? 0); a.events.push(`team:${e.milestone}`); break;
      case 'box_opened': {
        const conv = e.loot.duplicatesConverted.reduce((n, g) => n + (CONFIG.boxes.ownedAllPearls[(DATA.items[g.item]?.rarity ?? 1) - 1] ?? 0), 0);
        bump(a.earned, 'box', e.loot.pearls - conv);
        bump(a.earned, 'box_owned_pearls', conv);
        a.boxes.opened++;
        a.boxes.pieces += e.loot.items.length;
        for (const g of e.loot.items) { if (DATA.items[g.item]?.kind === 'furniture') a.boxes.furniture++; else a.boxes.outfit++; }
        bump(a.boxes.bySource, boxSource, e.loot.items.length);
        a.boxes.converted += e.loot.duplicatesConverted.length;
        a.boxes.convertedPearls += conv;
        break;
      }
      case 'island_unlocked': a.events.push(`island:${e.island}`); break;
      case 'friend_level': a.events.push(`friend:${e.npc}:${e.level}`); break;
      case 'collection_complete': a.events.push(`collection:${e.collection}`); break;
      case 'streak': if (e.milestone) a.events.push(`streak:${e.days}`); break;
      case 'room_expanded': a.events.push(`room:${e.size}`); break;
      case 'quest_done': if (e.quest.kind === 'study' && (e.quest as StudyQuest).mode === 'learn') a.events.push('learn'); break;
      default: break;
    }
  });

  // ── trackers ──
  const result: RunResult = {
    scenario: sc.id, seed, players: {}, family: [], dialogue: {}, templates: {}, studyNothingNew: {}, reconcileErrors: [],
  };
  const lineSeen: Record<string, Map<string, Set<string>>> = {};
  /** Per player: `npc|kind|line` → the day it was first heard. */
  const lineDay: Record<string, Map<string, number>> = {};
  for (const p of sc.players) {
    result.players[p.name] = { stage: p.stage, days: [] };
    result.dialogue[p.name] = {};
    result.templates[p.name] = {};
    result.studyNothingNew[p.name] = null;
    lineSeen[p.name] = new Map();
    lineDay[p.name] = new Map();
  }
  const prevWallet: Record<string, number> = {};
  for (const p of sc.players) prevWallet[p.name] = S().profiles[pids[p.name]].wallet.pearls;

  const prof = (pid: ProfileId): Profile => S().profiles[pid];
  /** Per player and item key: right answers so far (for `learnCurve`). */
  const rightSoFar: Record<string, Record<string, number>> = {};

  // ───────────── one lesson through the real session run ─────────────
  function playLesson(pid: ProfileId, spec: PlayerSpec, target: { packId: string; skills: string[]; mode: StudyQuest['mode']; questions: number },
    questId: string | null, rngSeed: number, ans: ReturnType<typeof createRng>, refusals: Record<string, number>): 'paid' | 'extra' | 'empty' | 'unpaid' {
    const p = prof(pid);
    const plan = learning.buildSession(p, target, env().day, createRng(rngSeed));
    if (!plan.items.length && !plan.teach.length) return 'empty';
    const run = learning.startRun(plan, { now: clock.now(), typing: spec.stage === 'grande' });
    for (let guard = 0; guard < 2000; guard++) {
      const step = run.current();
      if (step.kind === 'done') break;
      clock.advance(4000);
      if (step.kind === 'teach') {
        run.next(clock.now());
        if (step.lastOfSkill && step.skill) ok(A.markTaught(step.skill), 'markTaught');
        continue;
      }
      if (step.kind !== 'question') break;
      const kRight = rightSoFar[spec.name]?.[step.item.key] ?? 0;
      const pRight = spec.learnCurve ? 1 - (1 - spec.correctP) * Math.pow(spec.learnCurve, kRight) : spec.correctP;
      const isRight = ans.next() < pRight;
      if (isRight) (rightSoFar[spec.name] ??= {})[step.item.key] = kRight + 1;
      const answer = isRight ? correctAnswer(step.item.question) : WRONG;
      const o = run.answer(answer, clock.now());
      if (o.record) ok(A.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'recordStudyAnswer');
      run.next(clock.now());
    }
    if (!run.isDone()) throw new Error('lesson did not finish');
    const res = learning.summarize(plan, run.answers(), run.startedAt, clock.now());
    const r = A.finishStudy(questId, res);
    if (!r.ok) { bump(refusals, `finishStudy:${r.error}`); return 'unpaid'; }
    if (r.value.extra) return r.value.reward.pearls ? 'extra' : 'unpaid';
    return 'paid';
  }

  // ───────────── one player's day ─────────────
  function playDay(spec: PlayerSpec, d: number, rec: Partial<DayRec>, refusals: Record<string, number>): void {
    const pid = pids[spec.name];
    const others = sc.players.filter(x => x.name !== spec.name).map(x => pids[x.name]);
    const r = (k: string) => roll(spec.name, d, k);
    ok(A.selectProfile(pid), 'select');
    const g = A.claimDailyGift();
    if (!g.ok) bump(refusals, `dailyGift:${g.error}`);
    claimLetters(pid);

    // ── Mis metas (grande): two "solo hoy" goals ──
    if (spec.goals) {
      spec.goals.efforts.forEach((effort, i) => {
        const res = A.addOwnTask({ title: `Mi meta ${i + 1}`, effort, repeat: 'today' });
        if (!res.ok) bump(refusals, `addOwnTask:${res.error}`);
      });
    }

    // ── Tareas de hoy ──
    const rt = r('tasks');
    for (const q of prof(pid).day.quests.filter(x => x.kind === 'life' && x.status === 'open' && x.day === env().day)) {
      const pDo = q.kind === 'life' && q.self ? spec.goals!.p : spec.taskP;
      if (rt.next() < pDo) ok(A.completeQuest(q.id), 'completeQuest');
    }

    // ── Estudio ──
    const rs = r('study'), ra = r('answers');
    const studyToday = prof(pid).day.quests.filter((x): x is StudyQuest => x.kind === 'study' && x.day === env().day);
    let attempted = 0;
    for (const q of studyToday) {
      if (q.status !== 'open' || attempted >= spec.lessons) continue;
      if (rs.next() >= spec.lessonP) continue;
      attempted++;
      const out = playLesson(pid, spec, q, q.id, seedFrom('lesson', q.id), ra, refusals);
      if (out === 'empty') bump(rec.study as never, 'empty');
      if (out === 'extra' || out === 'unpaid') bump(rec.study as never, 'refusedPay');
    }
    const cards = prof(pid).day.quests.filter((x): x is StudyQuest => x.kind === 'study' && x.day === env().day);
    if (spec.extra > 0 && cards.length && cards.every(c => c.status !== 'open')) {
      const packs = [...new Set(cards.map(c => c.packId))];
      for (let k = 0; k < spec.extra; k++) {
        const left = Math.max(0, CONFIG.study.maxPaidExtraPerDay - prof(pid).day.extraSessions);
        const packId = packs[(left + packs.length) % packs.length];
        const ofPack = cards.filter(c => c.packId === packId);
        const target = { packId, skills: [...new Set(ofPack.flatMap(c => c.skills))], mode: 'review' as const, questions: ofPack[0]?.questions ?? 8 };
        const out = playLesson(pid, spec, target, null, seedFrom('lesson', `practice:${packId}`, env().day, clock.now()), ra, refusals);
        if (out === 'extra') bump(rec.study as never, 'extraPaid');
      }
    }
    if (spec.usePass) {
      const left = prof(pid).day.quests.filter(x => (x.kind === 'life' || x.kind === 'study') && x.day === env().day && x.status === 'open');
      if (left.length === 1) { const ps = A.passQuest(left[0].id); if (ps.ok) rec.events!.push('pass'); else bump(refusals, `pass:${ps.error}`); }
    }
    if (sel.dayProgress(S(), env(), pid)?.ready) ok(A.claimDayComplete(), 'claimDayComplete');

    // ── the island ──
    if (prof(pid).world.island !== 'shimu') ok(A.travel('shimu'), 'travel home');
    const talked = new Set<string>();
    const talkTo = (npc: string) => {
      const res = A.talk(npc);
      if (!res.ok) { bump(refusals, `talk:${res.error}`); return; }
      talked.add(npc);
      const v = res.value;
      if (v.kind === 'daily' || v.kind === 'fiesta') {
        const key = `${npc}|${v.kind}`;
        const seen = lineSeen[spec.name].get(key) ?? new Set<string>();
        const line = v.lines.join(' / ');
        const st = result.dialogue[spec.name][npc] ?? (result.dialogue[spec.name][npc] = { daily: 0, fiesta: 0, dailyRepeatDay: null, fiestaRepeatDay: null });
        rec.dialogue!.lines++;
        const lk = `${key}|${line}`;
        const firstDay = lineDay[spec.name].get(lk);
        if (firstDay !== undefined && firstDay < d + 1) {
          if (v.kind === 'daily' && st.dailyRepeatDayX == null) st.dailyRepeatDayX = d + 1;
          if (v.kind === 'fiesta' && st.fiestaRepeatDayX == null) st.fiestaRepeatDayX = d + 1;
        } else if (firstDay !== undefined) rec.dialogue!.sameDay++;
        if (firstDay === undefined) lineDay[spec.name].set(lk, d + 1);
        if (seen.has(line)) {
          rec.dialogue!.repeat++;
          if (v.kind === 'daily' && st.dailyRepeatDay === null) st.dailyRepeatDay = d + 1;
          if (v.kind === 'fiesta' && st.fiestaRepeatDay === null) st.fiestaRepeatDay = d + 1;
        } else {
          rec.dialogue!.fresh++;
          seen.add(line);
          st[v.kind]++;
        }
        lineSeen[spec.name].set(key, seen);
      }
    };
    const openIsland = () => prof(pid).day.quests.filter((x): x is IslandQuest => x.kind === 'island' && x.status === 'open' && x.day === env().day);
    // talks: friends an open home talk-Aventura asks for first, then a daily rotation of home friends
    const wanted: string[] = [];
    for (const q of openIsland().slice(0, spec.quests)) if (q.goal.type === 'talk' && q.island === 'shimu') wanted.push(...q.goal.npcs);
    const rotation = HOME_NPCS.map((_, i) => HOME_NPCS[(d * Math.min(spec.talks, HOME_NPCS.length) + i) % HOME_NPCS.length]);
    const homeTalks = spec.talks >= 99 ? HOME_NPCS : [...new Set([...wanted, ...rotation])].slice(0, Math.max(spec.talks, wanted.length));
    for (const npc of homeTalks) talkTo(npc);
    // finds on the home island: spawns a home collect-Aventura asks for first, then the others
    const rf = r('finds');
    const homeCollectTags = openIsland().filter(q => q.island === 'shimu' && q.goal.type === 'collect').map(q => (q.goal as { tag: string }).tag);
    const order = rf.shuffle(SPAWNS.shimu).sort((x, y) => Number(homeCollectTags.includes(y.tag)) - Number(homeCollectTags.includes(x.tag)));
    let found = 0;
    for (const s of order) {
      if (found >= spec.finds) break;
      const res = A.collectFind(s);
      if (res.ok) found++;
    }
    // a side island for fun (`explore`)
    if (spec.explore) {
      const open = (['bosque', 'coral'] as const).filter(i => prof(pid).islands.unlocked.includes(i));
      for (const side of spec.exploreAll ? open : open.slice(0, 1)) {
        ok(A.travel(side), 'travel explore');
        for (const n of DATA.npcList.filter(x => x.island === side)) if (!talked.has(n.id)) talkTo(n.id);
        let got = 0;
        for (const s of r(spec.exploreAll ? `explore:${side}` : 'explore').shuffle(SPAWNS[side])) { if (got >= (spec.exploreFinds ?? 4)) break; if (A.collectFind(s).ok) got++; }
        if (spec.exploreAll) {
          for (const t of r(`trees:${side}`).shuffle(TREES[side]).slice(0, spec.shakes)) {
            const res = A.shakeTree(t.spot, t.fruit);
            if (!res.ok) bump(refusals, `shake:${res.error}`);
          }
        }
        ok(A.travel('shimu'), 'travel home');
      }
    }
    // fruit trees
    for (const t of r('trees').shuffle(TREES.shimu).slice(0, spec.shakes)) {
      const res = A.shakeTree(t.spot, t.fruit);
      if (!res.ok) bump(refusals, `shake:${res.error}`);
    }
    // garden: harvest, plant what she has, water every planted plot
    for (const v of sel.garden(S(), env(), pid, PLOTS).plots) if (v.ripe) ok(A.harvestPlot(v.plotId), 'harvest');
    for (const plot of PLOTS) {
      if (prof(pid).world.plants[plot]) continue;
      const seedItem = sel.inventory(S(), env(), pid).seeds[0]?.item;
      if (seedItem) ok(A.plantSeed(plot, seedItem), 'plant');
    }
    for (const plot of PLOTS) if (prof(pid).world.plants[plot]) A.waterPlot(plot);

    // ── Aventuras that need a trip or a special action ──
    const rq = r('quests');
    for (const q of openIsland().slice(0, spec.quests)) {
      if (rq.next() >= spec.questP) continue;
      doQuest(pid, q, others, talkTo, refusals);
    }
    if (prof(pid).world.island !== 'shimu') ok(A.travel('shimu'), 'travel home');
    // an eager player also visits the friends of the other islands
    if (spec.talks >= 99) {
      for (const isl of ['coral', 'bosque'] as const) {
        if (!prof(pid).islands.unlocked.includes(isl)) continue;
        ok(A.travel(isl), 'travel');
        for (const n of DATA.npcList.filter(x => x.island === isl)) if (!talked.has(n.id)) talkTo(n.id);
        ok(A.travel('shimu'), 'travel home');
      }
    }

    // ── a gift every N days: a loved item if she has one for a friend she talked to, else the candy or a cheap find ──
    if (d % spec.giftEvery === 0) giveGift(pid, talked, refusals);

    // ── fiesta, siblings ──
    const f = sel.fiesta(S(), env(), pid);
    if (f.canHitPinata) ok(A.hitPinata(), 'pinata');
    const bread = sel.rosca(S(), env(), pid);
    if (bread?.open && !bread.today) ok(A.shareRosca({ tops: [], found: bread.lucky }), 'rosca');
    if (others.length) {
      for (const to of spec.carinitoAll ? others : [others[d % others.length]]) {
        const c = A.sendCarinito(to, d);
        if (!c.ok) bump(refusals, `carinito:${c.error}`);
      }
      const visit = others[(d + 1) % others.length];
      const v = A.visitSibling(visit);
      if (!v.ok) bump(refusals, `visit:${v.error}`);
    }
    wrapUp(pid);
    sellFinds(pid, refusals);
  }

  function claimLetters(pid: ProfileId): void {
    for (const l of prof(pid).mailbox.filter(x => !x.claimed && x.gift)) {
      letterKind = l.from.kind === 'twin' ? 'carinito' : `letter:${l.from.kind}`;
      ok(A.claimLetter(l.id), 'claimLetter');
      letterKind = 'letter';
    }
    for (const l of prof(pid).mailbox.filter(x => !x.read)) A.readLetter(l.id);
  }

  function openBoxes(pid: ProfileId): void {
    while (prof(pid).boxes.length) {
      const b = prof(pid).boxes[0];
      boxSource = b.source.startsWith('level') ? 'level' : b.source.split(':')[0];
      ok(A.openBox(b.id), 'openBox');
    }
  }

  function wrapUp(pid: ProfileId): void {
    claimLetters(pid);
    for (const id of sel.lighthouse(S(), env(), pid).claimable) ok(A.claimTeamMilestone(id), 'team');
    openBoxes(pid);
    for (let k = 0; k < 3; k++) {
      const claimable = sel.collections(S(), env(), pid).filter(c => c.claimable);
      if (!claimable.length) break;
      for (const c of claimable) ok(A.claimCollection(c.id), 'collection');
      openBoxes(pid);
    }
  }

  function sellFinds(pid: ProfileId, refusals: Record<string, number>): void {
    const list = sel.sellable(S(), env(), pid)
      .map(e => ({ item: e.item, qty: KEEP.has(e.item) ? e.qty - 1 : e.qty }))
      .filter(e => e.qty > 0);
    if (!list.length) return;
    // Tito's daily basket (CONFIG.prices.sellPearlsPerDay): the core sells rows in order until it
    // is full; what does not fit stays in the bag for another day. 'limit_reached' is a refusal.
    const res = A.sellMany(list);
    if (res.ok) { if (res.value.left > 0) bump(refusals, 'sell:units_left_in_bag', res.value.left); }
    else if (res.error === 'limit_reached') bump(refusals, 'sell:limit_reached');
    else throw new Error(`sellMany failed: ${res.error}`);
  }

  function giveGift(pid: ProfileId, talked: Set<string>, refusals: Record<string, number>): void {
    const p = prof(pid);
    const giftable = (id: string) => ['find', 'gift', 'seed', 'material'].includes(DATA.items[id]?.kind ?? '') && (p.inventory[id] ?? 0) > 0;
    const friends = [...talked].filter(n => sel.friendInfo(S(), env(), pid, n)?.canGift);
    if (!friends.length) return;
    for (const npc of friends) {
      const loved = DATA.npcs[npc].loves.find(giftable);
      if (loved) { ok(A.giveGift(npc, loved), 'gift loved'); return; }
    }
    const npc = friends.slice().sort((a, b) => (p.friends[a]?.points ?? 0) - (p.friends[b]?.points ?? 0))[0];
    const items = Object.keys(p.inventory).filter(giftable).sort((a, b) =>
      Number(DATA.items[b].kind === 'gift') - Number(DATA.items[a].kind === 'gift') || DATA.items[a].rarity - DATA.items[b].rarity);
    if (!items.length) { bump(refusals, 'gift:nothing_giftable'); return; }
    ok(A.giveGift(npc, items[0]), 'gift');
  }

  function doQuest(pid: ProfileId, q: IslandQuest, others: ProfileId[], talkTo: (npc: string) => void, refusals: Record<string, number>): void {
    if (prof(pid).day.quests.find(x => x.id === q.id)?.status !== 'open') return;
    const goal = q.goal;
    if (q.island !== prof(pid).world.island) {
      const t = A.travel(q.island);
      if (!t.ok) { bump(refusals, `travel:${t.error}`); return; }
    }
    switch (goal.type) {
      case 'visit': A.visitSpot(goal.spot); break;
      case 'emote': A.emoteNear(goal.npc); break;
      case 'talk': for (const npc of goal.npcs) talkTo(npc); break;
      case 'wear': {
        const p = prof(pid);
        const piece = Object.keys(p.inventory).find(id => {
          const def = DATA.items[id];
          return def?.kind === 'outfit' && !(p.stats[`worn:${id}`] > 0) && (!goal.slot || def.outfit?.slot === goal.slot);
        });
        if (piece) ok(A.equip(piece), 'equip');
        else bump(refusals, 'wear:no_unworn_piece');
        break;
      }
      case 'deliver': {
        if ((prof(pid).inventory[goal.item] ?? 0) <= 0) {
          const stock = sel.tiendita(S(), env(), pid).find(e => e.item === goal.item);
          if (stock && prof(pid).wallet.pearls >= stock.price) {
            const b = ok(A.buy(goal.item), 'buy quest item');
            spend(pid, 'quest_items', b.spent);
          } else bump(refusals, stock ? 'deliver:not_enough_pearls' : 'deliver:no_item');
        }
        if ((prof(pid).inventory[goal.item] ?? 0) > 0) ok(A.giveGift(goal.npc, goal.item), 'deliver');
        break;
      }
      case 'collect': {
        for (const s of SPAWNS[q.island as Isl] ?? []) {
          if (prof(pid).day.quests.find(x => x.id === q.id)?.status !== 'open') break;
          if (s.tag === goal.tag) A.collectFind(s);
        }
        break;
      }
      case 'water': for (const plot of PLOTS) if (prof(pid).world.plants[plot]) A.waterPlot(plot); break;
      case 'shake': for (const t of TREES[q.island as Isl] ?? []) A.shakeTree(t.spot, t.fruit); break;
      case 'decorate': {
        const free = sel.inventory(S(), env(), pid).furniture.find(x => x.free > 0);
        if (free) { const pl = A.placeFurniture(free.item); if (!pl.ok) bump(refusals, `decorate:${pl.error}`); }
        else bump(refusals, 'decorate:no_free_piece');
        break;
      }
      case 'visit_home': if (others.length) A.visitSibling(others[0]); break;
    }
    const after = prof(pid).day.quests.find(x => x.id === q.id);
    if (after?.status === 'open') bump(refusals, `quest_unfinished:${goal.type}`);
    if (prof(pid).world.island !== 'shimu') ok(A.travel('shimu'), 'travel home');
  }

  // ── spending (recorded per sink) ──
  let spentToday: Record<ProfileId, Record<string, number>> = {};
  function spend(pid: ProfileId, sink: string, n: number) { bump(spentToday[pid] ??= {}, sink, n); }

  function shopDay(spec: PlayerSpec, pid: ProfileId, rec: Partial<DayRec>, refusals: Record<string, number>): void {
    const p = () => prof(pid);
    // 1. seeds when she has none (the cheapest, one per empty plot, at least one)
    if (!sel.inventory(S(), env(), pid).seeds.length) {
      const seeds = sel.tiendita(S(), env(), pid).filter(e => DATA.items[e.item].kind === 'seed').sort((a, b) => a.price - b.price || (a.item < b.item ? -1 : 1));
      const empty = PLOTS.filter(pl => !p().world.plants[pl]).length;
      const qty = Math.max(1, empty);
      if (seeds[0] && p().wallet.pearls >= seeds[0].price * qty) spend(pid, 'seeds', ok(A.buy(seeds[0].item, qty), 'buy seeds').spent);
    }
    // 2. (Premios variant) one 200-pearl Premio a week, before anything else
    if (sc.policy === 'premios' && coupon200) {
      const view = sel.premios(S(), env(), pid).offers.find(o => o.id === coupon200.id);
      if (view && view.boughtThisWeek === 0) {
        if (p().wallet.pearls >= coupon200.price) {
          ok(A.buyCoupon(coupon200.id), 'buyCoupon');
          spend(pid, 'premio', coupon200.price);
          rec.events!.push('premio');
        } else { rec.shop!.saving = 'premio'; recordOffers(pid, rec); return; }
      }
    }
    // 3. room expansion as soon as the level allows it (saves for it first)
    const exp = expansionInfo(p(), { data: DATA });
    if (exp.next !== null && exp.levelOk) {
      if (p().wallet.pearls >= exp.pearls) spend(pid, 'expansion', ok(A.expandRoom(), 'expandRoom').spent);
      else { rec.shop!.saving = `room${exp.next}`; recordOffers(pid, rec); return; }
    }
    // 4. the most expensive offer she does not own and can afford, keeping `keep` pearls
    recordOffers(pid, rec);
    const buys = spec.buysPerDay ?? (sc.buy === 'one' ? 1 : 50);
    for (let n = 0; n < buys; n++) {
      const offers = currentOffers(pid);
      const best = offers.filter(o => o.price <= p().wallet.pearls - sc.keep).sort((a, b) => b.price - a.price || (a.item < b.item ? -1 : 1))[0];
      if (!best) break;
      const res = A.buy(best.item);
      if (!res.ok) { bump(refusals, `buy:${res.error}`); return; }
      const kind = DATA.items[best.item].kind;
      spend(pid, kind === 'outfit' ? 'outfit' : kind === 'furniture' ? 'furniture' : 'wall_floor', res.value.spent);
      rec.shop!.bought = rec.shop!.bought ? `${rec.shop!.bought},${best.item}` : best.item;
    }
  }

  function currentOffers(pid: ProfileId): { item: string; price: number }[] {
    const s = S(), e = env();
    return [...sel.boutique(s, e, pid), ...sel.furnitureStock(s, e, pid), ...sel.styleStock(s, e, pid)]
      .filter(x => x.owned === 0).map(x => ({ item: x.item, price: x.price }));
  }

  function recordOffers(pid: ProfileId, rec: Partial<DayRec>): { item: string; price: number }[] {
    const s = S(), e = env();
    const b = sel.boutique(s, e, pid).filter(x => x.owned === 0);
    const f = sel.furnitureStock(s, e, pid).filter(x => x.owned === 0);
    const st = sel.styleStock(s, e, pid).filter(x => x.owned === 0);
    const wallet = prof(pid).wallet.pearls;
    const all = [...b, ...f, ...st];
    rec.shop!.boutiqueNew = b.length;
    rec.shop!.furnitureNew = f.length;
    rec.shop!.styleNew = st.length;
    rec.shop!.walletAtShop = wallet;
    rec.shop!.newAffordable = all.filter(x => x.price <= wallet - sc.keep).length;
    return all.map(x => ({ item: x.item, price: x.price }));
  }

  // ───────────── the 42 days ─────────────
  const start = new Date(2026, 11, 18);
  for (let d = 0; d < sc.days; d++) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d);
    const Y = dt.getFullYear(), M = dt.getMonth() + 1, D = dt.getDate();
    for (const pid of Object.values(pids)) acc[pid] = freshAcc();
    spentToday = {};
    clock.set(localMs(Y, M, D, 8, 0));
    ok(A.tick(), 'tick');
    // the parents, in the morning: approve what waits (Mis metas of yesterday), deliver Premios
    const before: Record<ProfileId, number> = {};
    for (const pid of Object.values(pids)) before[pid] = prof(pid).day.quests.filter(q => q.status === 'pending').length;
    ok(A.approveAll(), 'approveAll');
    for (const pid of Object.values(pids)) acc[pid].approved = before[pid] - prof(pid).day.quests.filter(q => q.status === 'pending').length;
    for (const x of sel.premiosToDeliver(S())) ok(A.deliverCoupon(x.profileId, x.coupon.id), 'deliverCoupon');

    const recs: Record<string, Partial<DayRec>> = {};
    const refusalsOf: Record<string, Record<string, number>> = {};
    for (const spec of sc.players) {
      const pid = pids[spec.name];
      clock.set(localMs(Y, M, D, spec.hour, 0));
      const rec: Partial<DayRec> = {
        study: { titles: [], planned: 0, learn: 0, review: 0, done: 0, freshLeft: 0, freshTotal: 0, extraPaid: 0, empty: 0, refusedPay: 0 },
        dialogue: { lines: 0, fresh: 0, repeat: 0, sameDay: 0 },
        shop: { boutiqueNew: 0, furnitureNew: 0, styleNew: 0, newAffordable: 0, bought: null, walletAtShop: 0, saving: null },
        events: [],
      };
      const refusals: Record<string, number> = {};
      const played = spec.plays(d);
      if (played) {
        playDay(spec, d, rec, refusals);
        shopDay(spec, pid, rec, refusals);
      } else {
        recordOffers(pid, rec);
      }
      recs[spec.name] = rec;
      refusalsOf[spec.name] = refusals;
      (rec as DayRec).played = played;
    }

    // ── end of day snapshot (after everyone played, so late events like a sibling's Cariñito count today) ──
    for (const spec of sc.players) {
      const pid = pids[spec.name];
      const p = prof(pid);
      const rec = recs[spec.name] as DayRec;
      const a = acc[pid];
      const today = p.day.day;
      const quests = p.day.quests.filter(q => q.day === today);
      const life = quests.filter(q => q.kind === 'life');
      const study = quests.filter((q): q is StudyQuest => q.kind === 'study');
      const island = quests.filter((q): q is IslandQuest => q.kind === 'island');
      const prevDay = result.players[spec.name].days[d - 1];
      // study: how much of her packs she has never seen
      let freshLeft = 0, freshTotal = 0;
      for (const [packId, units] of Object.entries(p.study.packs)) {
        if (Array.isArray(units) && units.length === 0) continue;
        for (const ref of learning.lib.skillRefs(packId, units)) {
          for (const k of learning.lib.itemKeys(ref)) { freshTotal++; if (isNew(p.learning.items[k])) freshLeft++; }
        }
      }
      if (freshLeft === 0 && result.studyNothingNew[spec.name] === null) result.studyNothingNew[spec.name] = d + 1;
      for (const q of island) bump(result.templates[spec.name], q.template);
      const owned = { outfit: 0, furniture: 0, style: 0, obtainable: 0, boxPool: 0, sold: 0 };
      for (const [id, n] of Object.entries(p.inventory)) {
        if (n <= 0) continue;
        const k = DATA.items[id]?.kind;
        if (k === 'outfit') owned.outfit++; else if (k === 'furniture') owned.furniture++; else if (k === 'wall' || k === 'floor') owned.style++;
        if (OBTAINABLE_IDS.has(id)) owned.obtainable++;
        if (BOX_POOL_IDS.has(id)) owned.boxPool++;
        if (SOLD_IDS.has(id)) owned.sold++;
      }
      const earned = a.earned;
      const spent = spentToday[pid] ?? {};
      const inc = Object.values(earned).reduce((x, y) => x + y, 0);
      const out = Object.values(spent).reduce((x, y) => x + y, 0);
      if (prevWallet[spec.name] + inc - out !== p.wallet.pearls) {
        result.reconcileErrors.push(`${spec.name} day ${d + 1}: ${prevWallet[spec.name]} + ${inc} - ${out} != ${p.wallet.pearls}`);
      }
      prevWallet[spec.name] = p.wallet.pearls;
      const hearts: Record<string, number> = {};
      for (const n of DATA.npcList) hearts[n.id] = p.friends[n.id]?.level ?? 0;
      const close = sel.collections(S(), env(), pid).filter(c => !c.complete && c.total - c.owned === 1).length;
      Object.assign(rec, {
        d: d + 1, date: today, wallet: p.wallet.pearls, stars: p.wallet.stars, xp: p.xp, level: p.level,
        dayStars: p.wallet.stars - (prevDay?.stars ?? 0), dayXp: p.xp - (prevDay?.xp ?? 0),
        earned, spent,
        life: { total: life.length, done: life.filter(q => q.status === 'done').length, pending: life.filter(q => q.status === 'pending').length, passed: life.filter(q => q.status === 'passed').length, approvedToday: a.approved },
        island: { total: island.length, done: island.filter(q => q.status === 'done').length, templates: island.map(q => q.template) },
        dayComplete: p.day.completeClaimed,
        boxes: a.boxes,
        owned,
        events: [...a.events, ...rec.events],
        refusals: refusalsOf[spec.name],
        streak: p.streak.current,
        hearts,
        collectionsClose: close,
      });
      rec.study.titles = study.map(q => `${q.status === 'done' ? '+' : '-'}${q.packId}:${q.title}`);
      rec.study.planned = study.length;
      rec.study.learn = study.filter(q => q.mode === 'learn').length;
      rec.study.review = study.filter(q => q.mode === 'review').length;
      rec.study.done = study.filter(q => q.status === 'done').length;
      rec.study.freshLeft = freshLeft;
      rec.study.freshTotal = freshTotal;
      result.players[spec.name].days.push(rec);
    }
    result.family.push({ d: d + 1, stars: sel.lighthouse(S(), env(), pids[sc.players[0].name]).familyStars });
  }
  return result;
}

/** Static supply tables: what exists, by source, rarity and level tier. */
export function supplyTables() {
  const rows: Record<string, Record<string, number>> = {};
  for (const d of OBTAINABLE) {
    const key = d.kind === 'wall' || d.kind === 'floor' ? 'wall_floor' : d.kind;
    const src = d.sources.slice().sort().join('+');
    const r = rows[key] ??= {};
    bump(r, 'total');
    bump(r, `src:${src}`);
    bump(r, `rarity:${d.rarity}`);
    bump(r, `level:${d.minLevel ?? 1}`);
    if (d.season) bump(r, 'seasonal');
    if (d.sources.includes('box')) bump(r, 'inBoxPool');
    if (d.sources.includes('shop') && typeof d.price === 'number' && d.rarity <= 3) {
      bump(r, 'sold');
      bump(r, `soldPrice:${d.price < 100 ? '<100' : d.price < 200 ? '100-199' : '200+'}`);
    }
  }
  const sold = OBTAINABLE.filter(d => d.sources.includes('shop') && typeof d.price === 'number' && d.rarity <= 3);
  const soldValue = sold.reduce((n, d) => n + d.price!, 0);
  return { rows, soldValue, soldCount: sold.length };
}

export type { SaveFile };
