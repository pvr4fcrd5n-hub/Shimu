/**
 * Carrera de Planetitas (docs/GAME_DESIGN.md "Carreras"): soap-box races round little planets with
 * Castor. Seven times in a race a question shows and the player answers by the lane they drive in.
 *
 *  - `raceGates` deals the questions (pure, from an rng): sums made here by age and planet, English
 *    words, and short questions of the child's own active study packs. Always three answers, one right.
 *    This is practice for fun: what the child knows (`profile.learning`) is read, never written.
 *  - Stars come from right answers, never from speed; all of them together open the next planet.
 *  - The first race of a game day pays like the other games and a bit more; later ones pay their right
 *    answers up to a daily limit. Carts are bought with pearls and are only a look.
 *
 * No save field of its own:
 *   stats['game:race']           races finished
 *   stats['race:star:<planet>']  best stars on that planet (0-3)
 *   stats['race:cart:<cart>']    1 = owned (the first cart is everybody's)
 *   stats['race:on']             the chosen cart, by its place in CONFIG.race.carts
 *   world.collected['game:race'] the day the first race paid
 *   world.flags 'raceExtra', 'raceWin'  per-day counters: pearls of later races, the 1st-place bonus
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { ContentPack, DayKey, ItemId, Lang, McqQuestion, NpcId, Profile, ProfileId, Reward, SaveFile, SubjectId } from './types';
import { bumpDaily, bumpStat, dailyCount, getProfile, spendPearls } from './common';
import { grantReward } from './economy';
import { islandEvent } from './quests';
import { stageOf } from './siblings';

const C = CONFIG.race;

export type RacePlanetId = (typeof C.planets)[number]['id'];
export type RaceCartId = (typeof C.carts)[number]['id'];
export const RACE_PLANET_IDS: readonly RacePlanetId[] = C.planets.map(p => p.id);
export const RACE_CART_IDS: readonly RaceCartId[] = C.carts.map(c => c.id);

/** Saved keys. Never change their shape: saves hold them. */
export const RACE_STAT = 'game:race';
export const raceStarKey = (planet: RacePlanetId): string => `race:star:${planet}`;
export const raceCartKey = (cart: RaceCartId): string => `race:cart:${cart}`;
export const RACE_ON_STAT = 'race:on';
const EXTRA = 'raceExtra', WIN = 'raceWin';

export type Lane = 0 | 1 | 2;
type Three = [string, string, string];

// ───────────────────────────── the questions ─────────────────────────────

/** A word of the two languages; `group` holds words that can be told apart ("animal", "color"). */
export interface RaceWord { group: string; es: string; en: string }
export interface RaceWords { peque: RaceWord[]; grande: RaceWord[] }

export interface RaceGate {
  /** Read while driving: at most CONFIG.race.promptMax characters. */
  prompt: string;
  /** What the bubbles of the left, middle and right lane say (at most CONFIG.race.optionMax characters). */
  options: Three;
  right: Lane;
  subject: SubjectId;
  /** A few words over the question: "En inglés". */
  cap?: string;
  /** A picture instead of (or beside) the words. */
  pic?: { item: ItemId } | { emoji: string };
  /** What is read aloud when it shows, and once it is answered (the English word). */
  say?: { text: string; lang: Lang };
  after?: { text: string; lang: Lang };
  /** The question with its answer, for the list of what was missed: "7 + 8 = 15". */
  answer: string;
  /** Two gates with the same key ask the same thing. */
  key: string;
}

export interface RaceContent { packs: readonly ContentPack[]; words: RaceWords }

/** A question before its answers are dealt to the lanes. */
type Ask = Omit<RaceGate, 'options' | 'right'> & { good: string; bad: [string, string] };

const num = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)},${String(n % 1000).padStart(3, '0')}` : String(n));

function sum(rng: Rng, prompt: string, value: number, slips: number[], more: { say?: string; key?: string; answer?: string } = {}): Ask {
  const pool = [...new Set(slips)].filter(n => Number.isInteger(n) && n >= 0 && n !== value);
  // two slips at random (so the right one is not always the one in the middle), then the numbers beside it
  const bad = rng.shuffle(pool).slice(0, 2);
  for (let d = 1; bad.length < 2; d++) for (const n of [value + d, value - d]) if (n >= 0 && bad.length < 2 && !bad.includes(n)) bad.push(n);
  return {
    prompt, good: num(value), bad: [num(bad[0]!), num(bad[1]!)], subject: 'mate',
    say: { text: more.say ?? prompt, lang: 'es' }, answer: more.answer ?? `${prompt} = ${num(value)}`, key: more.key ?? prompt,
  };
}

const plus = (rng: Rng, a: number, b: number): Ask =>
  sum(rng, `${a} + ${b}`, a + b, [a + b + 1, a + b - 1, a + b + 2, ...(a + b > 12 ? [a + b + 10, a + b - 10] : []), Math.abs(a - b)], { key: `+${Math.min(a, b)},${Math.max(a, b)}` });
const minus = (rng: Rng, a: number, b: number): Ask =>
  sum(rng, `${a} − ${b}`, a - b, [a - b + 1, a - b - 1, a - b + 2, ...(a - b > 10 ? [a - b + 10, a - b - 10] : []), ...(a + b <= 100 || a > 100 ? [a + b] : [])]);
const times = (rng: Rng, a: number, b: number): Ask =>
  sum(rng, `${a} × ${b}`, a * b, [a * (b + 1), a * (b - 1), (a + 1) * b, a + b, a * b + 1, a * b - 1], { key: `x${Math.min(a, b)},${Math.max(a, b)}` });
/** a × b ÷ a: the table read backwards. */
const over = (rng: Rng, a: number, b: number): Ask => sum(rng, `${a * b} ÷ ${a}`, b, [b + 1, b - 1, b + 2, a * b - a > 99 ? a : a * b - a, a]);
const bigPlus = (rng: Rng): Ask => {
  const a = 10 * rng.int(12, 70), b = 10 * rng.int(3, Math.min(30, 99 - a / 10));
  return sum(rng, `${a} + ${b}`, a + b, [a + b + 10, a + b - 10, a + b + 100, a + b - 100, a - b]);
};
const bigMinus = (rng: Rng): Ask => {
  const a = 10 * rng.int(25, 99), b = 10 * rng.int(3, Math.min(30, a / 10 - 11));
  return sum(rng, `${a} − ${b}`, a - b, [a - b + 10, a - b - 10, a - b + 100, a - b - 100, ...(a + b < 1000 ? [a + b] : [])]);
};
/** "La mitad de 48", "Un cuarto de 80", "10 % de 300". */
function part(rng: Rng, of: 2 | 4 | 10): Ask {
  const n = of === 2 ? 2 * rng.int(11, 50) : of === 4 ? 4 * rng.pick([3, 4, 5, 6, 10, 15, 20, 25]) : 10 * rng.pick([2, 4, 5, 7, 8, 12, 15, 20, 30, 45, 60, 90]);
  const v = n / of, name = of === 2 ? `La mitad de ${n}` : of === 4 ? `Un cuarto de ${n}` : `10 % de ${n}`;
  const slips = of === 2 ? [v + 1, v - 1, v + 10, v - 10, v + 2, n * 2] : of === 4 ? [n / 2, v + 1, v - 1, v + 5, v + 10] : [n / 2, v + 10, v + 1, v * 10 - 10, v + 5];
  return sum(rng, name, v, slips, { say: of === 10 ? `El diez por ciento de ${n}` : name, answer: `${name}: ${num(v)}` });
}
const table = (rng: Rng, of: readonly number[], to: number, from = 2): Ask => {
  const a = rng.pick(of), b = rng.int(from, to);
  return rng.chance(0.5) ? times(rng, a, b) : times(rng, b, a);
};
/** Within 100: units with or without carrying, or whole tens. */
function hundred(rng: Rng): Ask {
  if (rng.chance(0.5)) return rng.chance(0.4) ? ((a: number) => plus(rng, a, 10 * rng.int(1, Math.floor((99 - a) / 10))))(rng.int(21, 78)) : ((a: number) => plus(rng, a, rng.int(4, Math.min(14, 100 - a))))(rng.int(34, 88));
  const a = rng.int(42, 99);
  return rng.chance(0.4) ? minus(rng, a, 10 * rng.int(1, Math.floor(a / 10) - 1)) : minus(rng, a, rng.int(4, 12));
}

const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
type Maker = (rng: Rng) => Ask;
const SUMS: Record<'peque' | 'grande', Record<RacePlanetId, Maker[]>> = {
  peque: {
    pradera: [r => { const a = r.int(3, 14); return plus(r, a, r.int(2, Math.min(9, 20 - a))); }, r => { const a = r.int(7, 20); return minus(r, a, r.int(2, Math.min(9, a - 2))); }],
    playa: [r => { const a = r.int(12, 41); return plus(r, a, r.int(3, 9)); }, r => { const a = r.int(18, 50); return minus(r, a, r.int(3, 9)); }, r => { const a = r.int(11, 38); return plus(r, a, 10); }],
    dulce: [hundred],
    nieve: [r => table(r, [2, 5, 10], 10)],
    luna: [r => table(r, [3, 4, 6], 10), r => table(r, [3, 4, 6], 10), hundred],
  },
  grande: {
    pradera: [r => table(r, range(3, 9), 10, 3), r => table(r, range(6, 9), 9, 4)],
    playa: [r => table(r, range(4, 12), 12, 3), r => over(r, r.int(3, 9), r.int(3, 10))],
    dulce: [bigPlus, bigMinus, r => over(r, r.int(3, 12), r.int(3, 12))],
    nieve: [r => part(r, 2), r => part(r, 4), r => table(r, range(6, 12), 12, 3), bigMinus],
    luna: [r => part(r, 10), r => part(r, r.chance(0.5) ? 2 : 4), r => over(r, r.int(6, 12), r.int(4, 12)), r => table(r, range(7, 12), 12, 4), bigPlus],
  },
};

const fits = (s: string): boolean => s.length > 0 && s.length <= C.optionMax;

/** English: a word to one of the two languages, or a little picture and its word. */
function wordAsk(rng: Rng, words: readonly RaceWord[]): Ask | null {
  const w = words.length ? rng.pick(words) : null;
  if (!w) return null;
  const others = rng.shuffle(words.filter(o => o.group === w.group && o.en !== w.en && o.es !== w.es)).slice(0, 2);
  if (others.length < 2) return null;
  const toEn = rng.chance(0.6), of = (o: RaceWord): string => (toEn ? o.en : o.es);
  return {
    prompt: toEn ? w.es : w.en, cap: toEn ? 'En inglés' : 'En español', subject: 'ingles',
    good: of(w), bad: [of(others[0]!), of(others[1]!)],
    say: toEn ? { text: w.es, lang: 'es' } : { text: w.en, lang: 'en' }, after: { text: w.en, lang: 'en' },
    answer: `${w.es} = ${w.en}`, key: `en:${w.en}`,
  };
}

/** Words one little picture could be called by: a bluebell is a bellflower, a ladybug is a beetle. Never both in a question. */
const ALIKE: readonly (readonly string[])[] = [['bluebell', 'bellflower'], ['gem', 'crystal', 'quartz', 'moonstone', 'star'], ['beetle', 'ladybug', 'firefly'], ['daisy', 'sunflower']];
/** Shells look alike, and so do fish to who does not know them: their wrong answers come from somewhere else. */
const APART: readonly string[] = ['concha', 'pez'];

const share = (a: string, b: string): boolean => {
  if (ALIKE.some(g => g.some(w => a.includes(w)) && g.some(w => b.includes(w)))) return true;
  const x = a.toLowerCase().split(/[\s-]+/), y = b.toLowerCase().split(/[\s-]+/);
  return x.some(q => y.some(z => z.includes(q) || q.includes(z)));
};

/** A little picture and its word (one whose key is not in `not`). */
function pictureAsk(p: Profile, rng: Rng, data: Ctx['data'], not: ReadonlySet<string>): Ask | null {
  const finds = Object.values(data.items).filter(i => i.find?.english && i.find.tag !== 'constelacion' && fits(i.find.english));
  const known = finds.filter(i => (p.album.finds[i.id] ?? 0) > 0), common = finds.filter(i => i.rarity === 1);
  // the words the player has already met in the album come first
  const from = [...rng.shuffle(known), ...rng.shuffle(common.filter(i => !known.includes(i)))];
  for (const i of from) {
    const en = i.find?.english ?? '', tag = i.find!.tag, key = `en:${en}`;
    if (not.has(key)) continue;
    const pool = rng.shuffle(finds.filter(o => (APART.includes(tag) ? !APART.includes(o.find!.tag) : o.find!.tag === tag)).map(o => o.find?.english ?? '')).filter(w => !share(en, w));
    const a = pool[0], b = pool.find(w => a && !share(a, w));
    if (!a || !b) continue;
    return {
      prompt: '¿Qué es?', cap: 'En inglés', pic: { item: i.id }, subject: 'ingles', good: en, bad: [a, b],
      after: { text: en, lang: 'en' }, answer: `${i.name} = ${en}`, key,
    };
  }
  return null;
}

const wordsIn = (...t: string[]): number => t.join(' ').trim().split(/\s+/).length;
const textOf = (o: McqQuestion['options'][number]): string => (typeof o === 'string' ? o : o.visual ? '' : o.text ?? '').trim();
/** Said or shown elsewhere, or about the other answers: it cannot be asked with three bubbles. */
const ODD = /^(escucha|listen|lee |read |observa|mira )|imagen|todas|ninguna|all of|none of/i;

/** The questions of the child's own active packs that can be read and answered while driving. */
function studyAsks(p: Profile, rng: Rng, packs: readonly ContentPack[]): Ask[] {
  const seen: Ask[] = [], fresh: Ask[] = [], most = C.wordsMax[stageOf(p)];
  for (const pack of packs) {
    const on = Object.prototype.hasOwnProperty.call(p.study.packs, pack.id) ? p.study.packs[pack.id] : undefined;
    if (!on || !on.length) continue;
    for (const unit of pack.units) {
      if (on !== 'all' && !on.includes(unit.id)) continue;
      for (const q of unit.skills.flatMap(s => s.items ?? [])) {
        if (q.type !== 'mcq' || q.passage || q.autoSay || q.prompt.length > C.promptMax || ODD.test(q.prompt)) continue;
        if (q.visual && (q.visual.kind !== 'emoji' || [...q.visual.value].length > 2)) continue;
        const all = q.options.map(textOf), good = all[q.answer] ?? '';
        // (answers that differ only in their capitals cannot be told apart at speed, nor by ear)
        const low = all.map(t => t.toLowerCase());
        const bad = all.filter((t, i) => i !== q.answer && fits(t) && low[i] !== good.toLowerCase() && low.indexOf(low[i]!) === i);
        if (!fits(good) || bad.length < 2 || all.some(t => ODD.test(t))) continue;
        const key = `${pack.id}/${q.id}`, lang = q.lang ?? pack.promptLang;
        const [a, b] = rng.shuffle(bad);
        if (wordsIn(q.prompt, good, a!, b!) > most) continue;
        ((p.learning.items[key]?.seen ?? 0) > 0 ? seen : fresh).push({
          prompt: q.prompt, subject: pack.subject, good, bad: [a!, b!], key,
          ...(q.visual?.kind === 'emoji' ? { pic: { emoji: q.visual.value } } : {}),
          say: { text: q.prompt, lang },
          ...(pack.subject === 'ingles' && pack.targetLang === 'en' && /^[a-z' !?.-]+$/i.test(good) ? { after: { text: good, lang: 'en' as Lang } } : {}),
          answer: `${q.prompt} ${good}`,
        });
      }
    }
  }
  return [...rng.shuffle(seen), ...rng.shuffle(fresh)];
}

/** Which lane is right in each of `n` questions: every lane at least once, none three times in a row. */
export function raceLanes(n: number, rng: Rng): Lane[] {
  for (;;) {
    const out = rng.shuffle([0, 1, 2, ...Array.from({ length: Math.max(0, n - 3) }, () => rng.int(0, 2))]) as Lane[];
    if (!out.some((l, i) => i > 1 && l === out[i - 1] && l === out[i - 2])) return out.slice(0, n);
  }
}

/**
 * The seven questions of a race. `last`: the keys of the races before (they do not come back at once).
 * A kind with nothing suitable leaves its place to sums, so there are always seven.
 */
export function raceGates(p: Profile, content: RaceContent, ctx: Pick<Ctx, 'rng' | 'data'>, planet: RacePlanetId, last: readonly string[] = []): RaceGate[] {
  const { rng } = ctx, stage = stageOf(p);
  let used = new Set(last);
  const asks: Ask[] = [], told = new Set<string>();
  const take = (a: Ask | null | undefined): boolean => {
    if (!a || used.has(a.key) || !fits(a.good) || !a.bad.every(fits)) return false;
    // the same word never twice in a race, however it is asked
    const word = a.subject === 'mate' ? '' : (a.after?.text ?? a.good).toLowerCase();
    if (word && told.has(word)) return false;
    used.add(a.key); told.add(word); asks.push(a);
    return true;
  };
  const until = (n: number, from: readonly Ask[]): void => { for (const a of from) { if (asks.length >= n) return; take(a); } };

  // English: one little picture and one word (two words when there is no picture to show)
  const { mix } = C;
  take(pictureAsk(p, rng, ctx.data, used));
  for (let i = 0; i < 40 && asks.length < mix.english; i++) take(wordAsk(rng, content.words[stage]));
  until(asks.length + mix.study, studyAsks(p, rng, content.packs));

  const makers = SUMS[stage][planet], sums: Ask[] = [], rest = asks.splice(0);
  let turn = rng.shuffle(makers);
  for (let i = 0; sums.length < C.questions - rest.length && i < 400; i++) {
    if (!turn.length) turn = rng.shuffle(makers);
    if (i === 300) used = new Set([...rest, ...sums].map(a => a.key)); // (a small table, all of it asked lately)
    if (take(turn.pop()!(rng))) sums.push(asks.pop()!);
  }
  // the first one is a sum: short, to find out how the bubbles work
  const order = [sums[0]!, ...rng.shuffle([...sums.slice(1), ...rest])];
  const lanes = raceLanes(order.length, rng);
  return order.map(({ good, bad, ...ask }, i) => {
    const right = lanes[i]!, options = [bad[0], bad[1]];
    options.splice(right, 0, good);
    return { ...ask, options: options as Three, right };
  });
}

// ───────────────────────────── who races ─────────────────────────────

/**
 * Three friends and what they drive: Castor always, and two of the friends already met (neighbours
 * fill in while few are known). Never the same three as `last`. Nobody drives another's cart, and
 * `mine` only when it is their favourite and nothing else is left.
 */
export function raceRivals(
  p: Profile, rng: Rng, by: { host: NpcId; favourites: Record<NpcId, readonly [RaceCartId, RaceCartId]>; neighbours: readonly NpcId[] }, mine: RaceCartId, last: readonly NpcId[] = [],
): { npc: NpcId; cart: RaceCartId }[] {
  const met = Object.keys(by.favourites).filter(id => id !== by.host && p.friends[id]?.met);
  for (const id of by.neighbours) if (met.length < 3 && !met.includes(id)) met.push(id);
  let two = rng.shuffle(met).slice(0, 2);
  if (two.every(id => last.includes(id))) two = [two[0]!, rng.pick(met.filter(id => !two.includes(id)))];
  const taken = new Set<RaceCartId>([mine]);
  return rng.shuffle([by.host, ...two]).map(npc => {
    const likes = by.favourites[npc] ?? [];
    const cart = [...likes, ...rng.shuffle(RACE_CART_IDS)].find(c => !taken.has(c)) ?? RACE_CART_IDS[0]!;
    taken.add(cart);
    return { npc, cart };
  });
}

// ───────────────────────────── stars, planets, prizes ─────────────────────────────

const whole = (v: unknown, max = Infinity): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

export const raceStarsFor = (right: number): 1 | 2 | 3 => (right >= C.starsAt[1] ? 3 : right >= C.starsAt[0] ? 2 : 1);
export const raceBest = (p: Profile, planet: RacePlanetId): number => whole(p.stats[raceStarKey(planet)], 3);
export const raceStars = (p: Profile): number => RACE_PLANET_IDS.reduce((n, id) => n + raceBest(p, id), 0);

export interface RacePlanetInfo { id: RacePlanetId; /** Best so far, 0-3. */ stars: number; open: boolean; /** Stars in all that open it. */ need: number }
export function racePlanets(p: Profile): RacePlanetInfo[] {
  const total = raceStars(p);
  return C.planets.map(d => ({ id: d.id, stars: raceBest(p, d.id), open: total >= d.stars, need: d.stars }));
}

export interface RacePay {
  /** Pearls and XP for finishing (0 after the first race of the day). */
  daily: { pearls: number; xp: number };
  perRight: number;
  /** Most pearls the right answers can still pay today; null: no limit (the first race of the day). */
  left: number | null;
  /** On top for the 1st place (0 once it was paid today). */
  win: number;
}
/** What a race finished now pays: told before, and paid exactly so. */
export function racePay(p: Profile, day: DayKey): RacePay {
  const first = p.world.collected[RACE_STAT] !== day;
  return {
    daily: first ? { ...C.daily } : { pearls: 0, xp: 0 }, perRight: C.perRight,
    left: first ? null : Math.max(0, C.extraMax - dailyCount(p, EXTRA, day)),
    win: dailyCount(p, WIN, day) > 0 ? 0 : C.winBonus,
  };
}

export interface RaceEnd { planet: RacePlanetId; /** 1st to 4th. */ place: 1 | 2 | 3 | 4; /** Right answers of the seven. */ right: number }
export interface RaceResult extends RaceEnd {
  /** Stars of this race, and the best of the planet before it. */
  stars: 1 | 2 | 3;
  before: number;
  /** Planets that opened now. */
  opened: RacePlanetId[];
  /** Exactly what was paid, and which pearls came from where. */
  reward: Reward;
  pay: { daily: number; right: number; win: number; box: boolean };
}

/** A race was finished. `locked`: that planet is not open yet; `invalid`: not a possible result. */
export function finishRace(save: SaveFile, ctx: Ctx, profileId: ProfileId, end: RaceEnd): Result<RaceResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const { planet, place, right } = end;
  const info = racePlanets(p).find(d => d.id === planet);
  if (!info || ![1, 2, 3, 4].includes(place) || !Number.isInteger(right) || right < 0 || right > C.questions) return fail('invalid');
  if (!info.open) return fail('locked');

  const was = new Set(racePlanets(p).filter(d => d.open).map(d => d.id));
  const pay = racePay(p, ctx.day), stars = raceStarsFor(right);
  const byRight = Math.min(right * pay.perRight, pay.left ?? Infinity);
  const win = place === 1 ? pay.win : 0, box = stars === 3 && info.stars < 3;
  const reward: Reward = {};
  const pearls = pay.daily.pearls + byRight + win;
  if (pearls) reward.pearls = pearls;
  if (pay.daily.xp) reward.xp = pay.daily.xp;
  if (box) reward.boxes = [C.fullBox];

  if (stars > info.stars) p.stats[raceStarKey(planet)] = stars;
  if (pay.left === null) p.world.collected[RACE_STAT] = ctx.day;
  else if (byRight) bumpDaily(p, EXTRA, ctx.day, byRight);
  if (win) bumpDaily(p, WIN, ctx.day);
  bumpStat(p, RACE_STAT);
  const paid = Object.keys(reward).length ? grantReward(save, ctx, p.id, reward, 'other', 'Carreras') : null;
  islandEvent(save, ctx, p.id, { type: 'race', right });
  return ok({
    planet, place, right, stars, before: info.stars,
    opened: racePlanets(p).filter(d => d.open && !was.has(d.id)).map(d => d.id),
    reward: paid?.ok ? paid.value : reward,
    pay: { daily: pay.daily.pearls, right: byRight, win, box },
  });
}

// ───────────────────────────── carts ─────────────────────────────

export const hasRaceCart = (p: Profile, cart: RaceCartId): boolean =>
  C.carts.some(c => c.id === cart && (c.price === 0 || whole(p.stats[raceCartKey(cart)]) > 0));
/** The cart the player drives (the first one if the saved choice is unknown or not theirs). */
export function raceCart(p: Profile): RaceCartId {
  const id = C.carts[whole(p.stats[RACE_ON_STAT])]?.id;
  return id && hasRaceCart(p, id) ? id : C.carts[0]!.id;
}

/** Buy a cart; it is the chosen one from now on. */
export function buyRaceCart(save: SaveFile, _ctx: Ctx, profileId: ProfileId, cart: RaceCartId): Result<{ cart: RaceCartId; cost: number }> {
  const p = getProfile(save, profileId);
  const at = C.carts.findIndex(c => c.id === cart), def = C.carts[at];
  if (!p || !def) return fail('not_found');
  if (hasRaceCart(p, cart)) return fail('already_done');
  if (!spendPearls(p, def.price)) return fail('not_enough_pearls');
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + def.price;
  p.stats[raceCartKey(cart)] = 1;
  p.stats[RACE_ON_STAT] = at;
  return ok({ cart, cost: def.price });
}

export function chooseRaceCart(save: SaveFile, _ctx: Ctx, profileId: ProfileId, cart: RaceCartId): Result<{ cart: RaceCartId }> {
  const p = getProfile(save, profileId);
  const at = C.carts.findIndex(c => c.id === cart);
  if (!p || at < 0) return fail('not_found');
  if (!hasRaceCart(p, cart)) return fail('not_owned');
  p.stats[RACE_ON_STAT] = at;
  return ok({ cart });
}
