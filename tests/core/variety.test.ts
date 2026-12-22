/**
 * Variety rules (docs/GAME_DESIGN.md §10): friends never repeat a line until every line was heard
 * (fiesta lines mix with daily lines in season), Aventuras offer the least recently offered quest
 * first, and the save v4 step that adds the fields for both.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import type { Catalogs, IslandQuestTemplate, NpcDialogue } from '../../src/data/schema';
import type { Ctx } from '../../src/core/ctx';
import { CONFIG } from '../../src/core/config';
import { pickTalkLine, talk } from '../../src/core/friends';
import { ensureDay, goalsOverlap, pickIslandQuests, recordQuestSeen, replanStudyQuests } from '../../src/core/quests';
import { migrate } from '../../src/core/save/migrations';
import { blankProfile } from '../../src/core/save/defaults';
import { createNullLearning } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { lineKey } from '../../src/core/util/hash';
import { addDays, inSeason } from '../../src/core/util/time';
import { SAVE_VERSION, type DayKey, type FriendState, type IslandQuest, type Profile } from '../../src/core/types';
import { AVATAR, createHarness, localMs, prof } from './fixtures';

// ───────────── helpers ─────────────

const friend = (): FriendState => ({ points: 30, level: 3, met: true, lastTalkDay: null, lastGiftDay: null, seen: [], heard: [], heardDay: null });
const lines = (prefix: string, n: number, from = 0): string[][] =>
  Array.from({ length: n }, (_, i) => [`${prefix} ${from + i}`, `(${prefix})`]);
const dialogue = (daily: string[][], fiesta: string[][] = []): NpcDialogue =>
  ({ first: ['Hola'], daily, ...(fiesta.length ? { fiesta } : {}) }) as NpcDialogue;
const seasonOn = (day: DayKey) => inSeason(day, CONFIG.fiesta.season);

/** Split a sequence of keys into rounds as the rule defines them: a round ends when the pool is used up. */
function expectNoRepeatWithinRounds(keys: string[], poolSize: number): void {
  for (let start = 0; start < keys.length; start += poolSize) {
    const round = keys.slice(start, start + poolSize);
    expect(new Set(round).size).toBe(round.length);
    // a new round never starts with the line heard last
    if (start > 0) expect(round[0]).not.toBe(keys[start - 1]);
  }
}

// ───────────── friends: lines ─────────────

describe('friend lines: no repeat until every line was heard', () => {
  it('lineKey depends only on the text', () => {
    expect(lineKey(['¡Hola!', 'Qué día'])).toBe(lineKey(['¡Hola!', 'Qué día']));
    expect(lineKey(['¡Hola!', 'Qué día'])).not.toBe(lineKey(['¡Hola!', 'Qué noche']));
    expect(lineKey(['a', 'b'])).not.toBe(lineKey(['ab']));
    expect(lineKey(['x']).length).toBeLessThanOrEqual(7);
  });

  it('40 days of daily talks never repeat a line before the round is complete', () => {
    const daily = lines('Día', 12);
    for (const pid of ['p_luna', 'p_sol', 'p_mar']) {
      const f = friend();
      const keys: string[] = [];
      for (let d = 0; d < 40; d++) {
        const day = addDays('2027-02-01', d);
        const got = pickTalkLine(f, dialogue(daily), day, pid, 'tula', false)!;
        expect(got.kind).toBe('daily');
        keys.push(got.key);
        expect(f.heardDay).toBe(day);
        expect(f.heard[f.heard.length - 1]).toBe(got.key);
        expect(f.heard.length).toBeLessThanOrEqual(daily.length);
      }
      expectNoRepeatWithinRounds(keys, daily.length);
      expect(new Set(keys).size).toBe(daily.length);
    }
  });

  it('is deterministic for (day, profile, friend)', () => {
    const run = (pid: string) => {
      const f = friend();
      return Array.from({ length: 10 }, (_, d) => pickTalkLine(f, dialogue(lines('Día', 12)), addDays('2027-02-01', d), pid, 'tula', false)!.key);
    };
    expect(run('p_luna')).toEqual(run('p_luna'));
    expect(run('p_luna')).not.toEqual(run('p_sol'));
  });

  it('later talks the same day give the same line as the first one', () => {
    const f = friend();
    const dlg = dialogue(lines('Día', 12));
    for (let d = 0; d < 15; d++) {
      const day = addDays('2027-02-01', d);
      const first = pickTalkLine(f, dlg, day, 'p_luna', 'tula', false)!;
      const heard = f.heard.slice();
      for (let k = 0; k < 3; k++) expect(pickTalkLine(f, dlg, day, 'p_luna', 'tula', false)!.key).toBe(first.key);
      expect(f.heard).toEqual(heard);
    }
  });

  it('in season both kinds appear, a round holds every line once, and fiesta lines are not all used up first', () => {
    const daily = lines('Día', 12);
    const fiesta = lines('Fiesta', 6);
    let fiestaEarly = 0;
    let friends = 0;
    for (const pid of ['p_luna', 'p_sol', 'p_mar']) {
      for (const npc of ['tula', 'robin', 'castor', 'coco']) {
        const f = friend();
        const got: { key: string; kind: string }[] = [];
        for (let d = 0; d < 18; d++) {
          const day = addDays('2026-12-16', d);
          expect(seasonOn(day)).toBe(true);
          got.push(pickTalkLine(f, dialogue(daily, fiesta), day, pid, npc, true)!);
        }
        // 18 days, 18 lines: the whole round, nothing twice
        expect(new Set(got.map(g => g.key)).size).toBe(18);
        expect(got.filter(g => g.kind === 'fiesta')).toHaveLength(6);
        const firstWeek = got.slice(0, 6);
        // weight 2, not exclusive: the first days are never all fiesta lines
        expect(firstWeek.some(g => g.kind === 'daily')).toBe(true);
        fiestaEarly += firstWeek.filter(g => g.kind === 'fiesta').length;
        friends++;
      }
    }
    const mean = fiestaEarly / friends;
    // expected about 2.6 of 6 with weight 2 (12 daily vs 6 fiesta); all 6 would mean exclusive
    expect(mean).toBeGreaterThan(1.5);
    expect(mean).toBeLessThan(4.5);
  });

  it('leaving the season mid-round never repeats a line just heard', () => {
    const daily = lines('Día', 12);
    const fiesta = lines('Fiesta', 6);
    for (const pid of ['p_luna', 'p_sol', 'p_mar']) {
      const f = friend();
      const keys: string[] = [];
      // Jan 1..6 in season, then Jan 7.. out of season
      for (let d = 0; d < 20; d++) {
        const day = addDays('2027-01-01', d);
        const got = pickTalkLine(f, dialogue(daily, fiesta), day, pid, 'tula', seasonOn(day))!;
        if (!seasonOn(day)) expect(got.kind).toBe('daily');
        keys.push(got.key);
      }
      const dailyKeys = new Set(daily.map(lineKey));
      // the daily lines of the round that began in season are not repeated after it ends
      const dailyHeard = keys.filter(k => dailyKeys.has(k));
      const firstRepeat = dailyHeard.findIndex((k, i) => dailyHeard.indexOf(k) !== i);
      expect(firstRepeat === -1 || firstRepeat >= daily.length).toBe(true);
      for (let i = 1; i < keys.length; i++) expect(keys[i]).not.toBe(keys[i - 1]);
    }
  });

  it('lines added later are picked before any repeat; keys of removed lines are dropped', () => {
    const f = friend();
    const keys: string[] = [];
    let day: DayKey = '2027-02-01';
    for (let d = 0; d < 5; d++, day = addDays(day, 1)) keys.push(pickTalkLine(f, dialogue(lines('Día', 8)), day, 'p_luna', 'tula', false)!.key);
    // a content update: four more lines, the old ones reordered
    const longer = [...lines('Día', 8).reverse(), ...lines('Día', 4, 8)];
    for (let d = 0; d < 7; d++, day = addDays(day, 1)) keys.push(pickTalkLine(f, dialogue(longer), day, 'p_luna', 'tula', false)!.key);
    expect(new Set(keys).size).toBe(12);
    for (const k of lines('Día', 4, 8).map(lineKey)) expect(keys).toContain(k);
    // a content update that removes lines: their keys leave `heard`
    const shorter = lines('Día', 3);
    pickTalkLine(f, dialogue(shorter), day, 'p_luna', 'tula', false);
    const allowed = new Set(shorter.map(lineKey));
    for (const k of f.heard) expect(allowed.has(k)).toBe(true);
  });

  it('a removed line leaves `heard` mid-round too, and the same-day repeat still works', () => {
    const pool = lines('Día', 5);
    const keys = pool.map(lineKey);
    const f = friend();
    // heard a line that a content update removed, then today's line (round not complete)
    f.heard = ['gone_line', keys[2]!];
    f.heardDay = '2027-02-01';
    const same = pickTalkLine(f, dialogue(pool), '2027-02-01', 'p_luna', 'tula', false)!;
    expect(same.key).toBe(keys[2]);
    expect(f.heard).toEqual([keys[2]]);
    const next = pickTalkLine(f, dialogue(pool), '2027-02-02', 'p_luna', 'tula', false)!;
    expect(next.key).not.toBe(keys[2]);
    expect(f.heard).toEqual([keys[2], next.key]);
  });

  it('through talk(): kind follows where the line came from; level beats and first meeting unchanged', () => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 18, 10) });
    const first = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(first.ok && first.value.kind).toBe('first');
    expect(prof(h).friends.tula.heard).toEqual([]);
    const dlg = h.data.dialogue.tula;
    const daily = new Set(dlg.daily.map(lineKey));
    const fiesta = new Set((dlg.fiesta ?? []).map(lineKey));
    for (let d = 0; d < 8; d++) {
      let r = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
      while (r.ok && r.value.kind === 'level') r = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
      if (!r.ok) throw new Error(r.error);
      const key = lineKey(r.value.lines);
      expect(r.value.kind === 'fiesta' ? fiesta.has(key) : daily.has(key)).toBe(true);
      const again = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
      expect(again.ok && again.value.lines).toEqual(r.value.lines);
      h.advanceDays(1);
    }
  });
});

// ───────────── Aventuras ─────────────

function ctxAt(day: DayKey, data: Catalogs = CATALOGS): Ctx {
  return { now: 0, day, rng: createRng(day), data, learning: createNullLearning(), emit: () => {} };
}

function player(id: string, level: number, islands: string[]): Profile {
  const p = blankProfile(id, id, AVATAR, 0);
  p.level = level;
  p.islands.unlocked = islands.slice();
  return p;
}

interface DayPick { day: DayKey; picks: IslandQuest[]; seenBefore: Record<string, DayKey>; avoid: string[] }

/** Play `days` days of Aventuras the way ensureDay does (yesterday avoided, offers recorded). */
function simulate(p: Profile, start: DayKey, days: number, onDay?: (d: number, p: Profile) => void): DayPick[] {
  const out: DayPick[] = [];
  let avoid: string[] = [];
  for (let d = 0; d < days; d++) {
    onDay?.(d, p);
    const day = addDays(start, d);
    const ctx = ctxAt(day);
    const seenBefore = { ...p.questSeen };
    const picks = pickIslandQuests(ctx, p, day, avoid);
    recordQuestSeen(ctx, p, day, picks);
    out.push({ day, picks, seenBefore, avoid });
    avoid = picks.map(q => q.template);
  }
  return out;
}

const tpl = (id: string): IslandQuestTemplate => CATALOGS.questTemplates.find(t => t.id === id)!;

describe('Aventuras: the least recently offered quest comes first', () => {
  it('no template comes back before the others had their turn (except to avoid two that one action finishes)', () => {
    const p = player('p_luna', 10, ['shimu', 'coral', 'bosque']);
    const days = simulate(p, '2027-02-01', 60);
    const offered = new Set(days.flatMap(d => d.picks.map(q => q.template)));
    const perDay = days[0]!.picks.length;
    expect(perDay).toBe(CONFIG.islandQuest.perDayBoosted);
    expect(offered.size).toBeGreaterThan(perDay * 4);
    let repeats = 0;
    for (const { picks, seenBefore, avoid } of days) {
      const chosen = picks.map(q => tpl(q.template));
      for (const t of chosen) {
        const prev = seenBefore[t.id];
        if (!prev) continue;
        repeats++;
        // every template offered less recently than this one (or never) that was not chosen today
        // must have been skipped because it overlaps one chosen today (or was offered yesterday)
        for (const id of offered) {
          if (picks.some(q => q.template === id)) continue;
          const last = seenBefore[id];
          if (last !== undefined && last >= prev) continue;
          const u = tpl(id);
          const explained = avoid.includes(id) || chosen.some(c => goalsOverlap(c.goal, u.goal));
          expect(explained, `${t.id} came back while ${id} waited`).toBe(true);
        }
      }
    }
    expect(repeats).toBeGreaterThan(0);
    // the first repeat comes only once (almost) every eligible quest was offered
    const firstRepeatDay = days.findIndex(d => d.picks.some(q => d.seenBefore[q.template]));
    expect(firstRepeatDay).toBeGreaterThanOrEqual(Math.floor(offered.size / perDay) - 2);
  });

  it('is deterministic for (day, profile) and different players get different orders', () => {
    const a = simulate(player('p_luna', 10, ['shimu', 'coral']), '2027-02-01', 10).map(d => d.picks.map(q => q.template));
    const b = simulate(player('p_luna', 10, ['shimu', 'coral']), '2027-02-01', 10).map(d => d.picks.map(q => q.template));
    const c = simulate(player('p_sol', 10, ['shimu', 'coral']), '2027-02-01', 10).map(d => d.picks.map(q => q.template));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('a newly opened island: its quests are offered within a couple of days', () => {
    const p = player('p_sol', 10, ['shimu', 'coral']);
    const bosque = CATALOGS.questTemplates.filter(t => t.island === 'bosque' && !t.season && (t.minLevel ?? 1) <= 10).map(t => t.id);
    expect(bosque.length).toBeGreaterThan(0);
    // long enough that the quests of the other islands were offered once
    const days = simulate(p, '2027-02-01', 40, (d, x) => { if (d === 30) x.islands.unlocked.push('bosque'); });
    const after = days.slice(30);
    // never offered before, so they come first (two goals one action finishes may wait a day)
    expect(after[0]!.picks.some(q => bosque.includes(q.template))).toBe(true);
    // they share those days with whatever the other islands had not offered yet
    const before = new Set(days.slice(0, 30).flatMap(d => d.picks.map(q => q.template)));
    const unseen = new Set([...bosque, ...after.flatMap(d => d.picks.map(q => q.template)).filter(id => !before.has(id))]);
    const within = Math.ceil(unseen.size / CONFIG.islandQuest.perDayBoosted) + 2;
    for (const id of bosque) {
      const at = after.findIndex(d => d.picks.some(q => q.template === id));
      expect(at, id).toBeGreaterThanOrEqual(0);
      expect(at, id).toBeLessThan(within);
    }
  });

  it('a level reached: the quest it opens is offered within a couple of days', () => {
    const t = CATALOGS.questTemplates.find(x => x.island === 'shimu' && !x.season && (x.minLevel ?? 1) >= 3 &&
      x.goal.type !== 'wear' && x.goal.type !== 'decorate' && x.goal.type !== 'visit_home');
    expect(t).toBeDefined();
    const need = t!.minLevel!;
    const p = player('p_mar', need - 1, ['shimu']);
    // long enough that every quest of the lower levels was offered once
    const days = simulate(p, '2027-02-01', 50, (d, x) => { if (d === 40) x.level = need; });
    expect(days.slice(0, 40).some(d => d.picks.some(q => q.template === t!.id))).toBe(false);
    const at = days.slice(40).findIndex(d => d.picks.some(q => q.template === t!.id));
    expect(at).toBeGreaterThanOrEqual(0);
    // every template opened by that level is new: they share the first days
    const opened = CATALOGS.questTemplates.filter(x => (x.minLevel ?? 1) === need && x.island === 'shimu' && !x.season).length;
    expect(at).toBeLessThan(Math.ceil(opened / CONFIG.islandQuest.perDay) + 2);
  });

  it('the season starting: its quests are offered within a couple of days', () => {
    const p = player('p_luna', 10, ['shimu']);
    const days = simulate(p, '2026-11-20', 40);
    const start = days.findIndex(d => seasonOn(d.day));
    expect(start).toBeGreaterThan(0);
    const seasonal = CATALOGS.questTemplates.filter(t => t.island === 'shimu' && t.season && inSeason(days[start]!.day, t.season) &&
      t.goal.type !== 'wear' && (t.minLevel ?? 1) <= 10).map(t => t.id);
    expect(seasonal.length).toBeGreaterThan(0);
    const within = Math.ceil(seasonal.length / CONFIG.islandQuest.perDayBoosted) + 2;
    for (const id of seasonal) {
      const at = days.slice(start).findIndex(d => d.picks.some(q => q.template === id));
      expect(at, id).toBeGreaterThanOrEqual(0);
      expect(at, id).toBeLessThan(within);
    }
  });

  it('recordQuestSeen keeps the latest day and forgets templates that no longer exist', () => {
    const p = player('p_luna', 10, ['shimu']);
    p.questSeen = { gone_forever: '2027-01-01', [CATALOGS.questTemplates[0]!.id]: '2027-01-02' };
    const day: DayKey = '2027-02-01';
    const picks = pickIslandQuests(ctxAt(day), p, day, []);
    recordQuestSeen(ctxAt(day), p, day, picks);
    expect(p.questSeen.gone_forever).toBeUndefined();
    for (const q of picks) expect(p.questSeen[q.template]).toBe(day);
    // the one offered before stays remembered (with its old day unless offered again today)
    const first = CATALOGS.questTemplates[0]!.id;
    expect(p.questSeen[first]).toBe(picks.some(q => q.template === first) ? day : '2027-01-02');
  });

  it('a day from the future (clock trouble) does not keep a quest waiting forever', () => {
    const p = player('p_luna', 10, ['shimu']);
    const start: DayKey = '2027-02-01';
    const first = pickIslandQuests(ctxAt(start), p, start, []);
    const eligible = CATALOGS.questTemplates.filter(t => t.island === 'shimu' && !t.season && (t.minLevel ?? 1) <= 10 &&
      t.goal.type !== 'wear' && t.goal.type !== 'decorate' && t.goal.type !== 'visit_home');
    // a plain quest that is not among the first day's picks, last offered "in 2099"
    const late = eligible.find(t => !first.some(q => q.template === t.id))!;
    expect(late).toBeDefined();
    p.questSeen = { [late.id]: '2099-01-01' };
    const days = simulate(p, start, Math.ceil(eligible.length / CONFIG.islandQuest.perDay) * 2 + 4);
    // stored as today after the first build, so it ages like any other
    expect(days[1]!.seenBefore[late.id]).toBe(start);
    expect(days.some(d => d.picks.some(q => q.template === late.id))).toBe(true);
  });

  it('ensureDay records the day once: calling it again or replanning the same day changes nothing', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 2, 1, 9) });
    const p0 = prof(h);
    const islandIds = p0.day.quests.filter((q): q is IslandQuest => q.kind === 'island').map(q => q.template);
    expect(islandIds.length).toBeGreaterThan(0);
    for (const id of islandIds) expect(p0.questSeen[id]).toBe(p0.day.day);
    const before = JSON.stringify(prof(h).questSeen);
    const quests = JSON.stringify(prof(h).day.quests);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    h.run((s, ctx) => replanStudyQuests(s, ctx, h.pid()));
    expect(JSON.stringify(prof(h).questSeen)).toBe(before);
    expect(JSON.stringify(prof(h).day.quests)).toBe(quests);
    // the next day adds the new offers and keeps the old ones
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    const p1 = prof(h);
    for (const q of p1.day.quests.filter((x): x is IslandQuest => x.kind === 'island')) expect(p1.questSeen[q.template]).toBe(p1.day.day);
    for (const id of islandIds) expect(p1.questSeen[id]).toBeDefined();
  });
});

// ───────────── save v4 ─────────────

describe('save v4: heard, heardDay, questSeen', () => {
  it('a v3 save gets empty fields and keeps everything else; bad values are repaired', () => {
    const v3 = {
      v: 3,
      profiles: {
        p1: {
          name: 'Luna', wallet: { pearls: 50, stars: 7 }, xp: 120, level: 3,
          friends: { tula: { points: 14, level: 2, met: true, lastTalkDay: '2026-12-20', lastGiftDay: null, seen: ['first', 'level:1'] } },
        },
        p2: { name: 'Sol', questSeen: { t1: '2026-12-20', t2: 'yesterday', t3: 5 }, friends: { tito: { points: 3, heard: ['a', 7, 'b'], heardDay: 'nope' } } },
      },
    };
    const m = migrate(JSON.parse(JSON.stringify(v3)), localMs(2026, 12, 21, 9))!;
    expect(m.v).toBe(SAVE_VERSION);
    const luna = m.profiles.p1!;
    expect(luna.questSeen).toEqual({});
    expect(luna.friends.tula).toEqual({ ...v3.profiles.p1.friends.tula, heard: [], heardDay: null });
    expect(luna.wallet).toEqual({ pearls: 50, stars: 7 });
    expect(luna.xp).toBe(120);
    const sol = m.profiles.p2!;
    expect(sol.questSeen).toEqual({ t1: '2026-12-20' });
    expect(sol.friends.tito!.heard).toEqual(['a', 'b']);
    expect(sol.friends.tito!.heardDay).toBeNull();
  });

  it('a current save keeps the fields as they are', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 2, 1, 9) });
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    const s = JSON.parse(JSON.stringify(h.save));
    const m = migrate(s, localMs(2027, 2, 2, 12))!;
    expect(m.profiles[h.pid()]!.friends.tula).toEqual(prof(h).friends.tula);
    expect(m.profiles[h.pid()]!.questSeen).toEqual(prof(h).questSeen);
    expect(Object.keys(prof(h).questSeen).length).toBeGreaterThan(0);
  });
});
