/**
 * Turns the raw runs of pacing.ts into the numbers of the report: medians and ranges over seeds,
 * weekly tables, milestone days, supply against demand and the "nothing left to want" day.
 * Pure functions over RunResult; `markdown()` renders the tables written to tables.md.
 */
import { CONFIG } from '../../src/core/config';
import { BOX_POOL_IDS, DATA, OBTAINABLE, SOLD_IDS, supplyTables, type DayRec, type RunResult } from './pacing';
import shippedIndex from '../../public/content/index.json';

/** Pack id → subject, from the shipped content index. */
const SUBJECT: Record<string, string> = Object.fromEntries(
  (shippedIndex as { packs: { id: string; subject: string }[] }).packs.map(p => [p.id, p.subject]));

// ───────────── small statistics ─────────────

export const median = (xs: number[]): number => {
  const v = xs.filter(x => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
/** "median (min–max)" over seeds; null values (never happened) print as "—" and are counted. */
export function mr(xs: (number | null)[], digits = 0): string {
  const hit = xs.filter((x): x is number => x !== null && Number.isFinite(x));
  if (!hit.length) return '—';
  const f = (n: number) => n.toFixed(digits);
  const lo = Math.min(...hit), hi = Math.max(...hit);
  const miss = xs.length - hit.length;
  const range = lo === hi ? '' : ` (${f(lo)}–${f(hi)})`;
  return `${f(median(hit))}${range}${miss ? ` [${miss}/${xs.length} never]` : ''}`;
}
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const firstDay = (days: DayRec[], f: (r: DayRec) => boolean): number | null => days.find(f)?.d ?? null;

// ───────────── what counts as an "unlock" (see the report for the definition) ─────────────

/** Levels that change what the player can do or own (shop tiers, Aventura templates, room, big rewards, the cap). */
export const MEANINGFUL_LEVELS = new Set<number>([
  ...CONFIG.levels.shopTiers.filter(l => l > 1),
  ...CONFIG.levels.bigLevels,
  ...CONFIG.room.expansions.map(e => e.level),
  CONFIG.islandQuest.boostLevel,
  ...DATA.questTemplates.map(t => t.minLevel ?? 1).filter(l => l > 1),
  ...DATA.itemList.map(d => d.minLevel ?? 1).filter(l => l > 1),
]);

export type UnlockMode = 'strict' | 'meaningful' | 'goals';

/** Did this day bring something new to want or own, under a definition? */
export function unlockOn(r: DayRec, mode: UnlockMode): string[] {
  const out: string[] = [];
  for (const e of r.events) {
    const [k, a, b] = e.split(':');
    if (k === 'island' || k === 'collection' || k === 'room' || k === 'team') out.push(e);
    else if (k === 'friend') out.push(e);
    else if (k === 'level' && (mode === 'strict' || MEANINGFUL_LEVELS.has(Number(a)))) out.push(e);
    else if (k === 'streak' && (mode === 'strict' || Number(a) <= 30)) out.push(e);
    else if (k === 'learn' && mode !== 'goals') out.push(e);
    void b;
  }
  if (mode !== 'goals' && r.shop.bought) out.push('bought');
  if (mode !== 'goals' && r.shop.newAffordable > 0) out.push('affordable');
  if (mode === 'strict' && r.boxes.pieces > 0) out.push('boxpiece');
  return out;
}

/** First day D (1-based) such that days D..D+6 bring no unlock; null if every 7-day window has one. */
export function dryDay(days: DayRec[], mode: UnlockMode): number | null {
  const has = days.map(r => unlockOn(r, mode).length > 0);
  for (let i = 0; i + 7 <= days.length; i++) if (!has.slice(i, i + 7).some(Boolean)) return i + 1;
  return null;
}

// ───────────── per scenario summaries ─────────────

export interface PlayerSummary {
  name: string;
  weekly: { week: number; earned: Record<string, string>; earnedTotal: string; spent: Record<string, string>; spentTotal: string; wallet: string; stars: string; level: string; xp: string }[];
  milestones: Record<string, string>;
  rates: Record<string, string>;
  supply: Record<string, string>;
  study: Record<string, string>;
  dry: Record<string, string>;
  dialogue: Record<string, string>;
  templates: Record<string, string>;
  pacing: Record<string, string>;
  incomePerDay: Record<string, string>;
}

export function summarizePlayer(runs: RunResult[], name: string): PlayerSummary {
  const all = runs.map(r => r.players[name].days);
  const n = all[0].length;
  const weeks = Math.ceil(n / 7);
  const weekly: PlayerSummary['weekly'] = [];
  const sources = new Set<string>(), sinks = new Set<string>();
  for (const days of all) for (const r of days) { Object.keys(r.earned).forEach(k => sources.add(k)); Object.keys(r.spent).forEach(k => sinks.add(k)); }
  for (let w = 0; w < weeks; w++) {
    const slice = all.map(days => days.slice(w * 7, w * 7 + 7));
    const earned: Record<string, string> = {}, spent: Record<string, string> = {};
    for (const s of sources) earned[s] = mr(slice.map(ds => ds.reduce((a, r) => a + (r.earned[s] ?? 0), 0)));
    for (const s of sinks) spent[s] = mr(slice.map(ds => ds.reduce((a, r) => a + (r.spent[s] ?? 0), 0)));
    const last = slice.map(ds => ds[ds.length - 1]);
    weekly.push({
      week: w + 1, earned, spent,
      earnedTotal: mr(slice.map(ds => ds.reduce((a, r) => a + sum(r.earned), 0))),
      spentTotal: mr(slice.map(ds => ds.reduce((a, r) => a + sum(r.spent), 0))),
      wallet: mr(last.map(r => r.wallet)), stars: mr(last.map(r => r.stars)), level: mr(last.map(r => r.level)),
      xp: mr(slice.map(ds => ds.reduce((a, r) => a + r.dayXp, 0))),
    });
  }
  const incomePerDay: Record<string, string> = {};
  for (const s of sources) incomePerDay[s] = mr(all.map(ds => ds.reduce((a, r) => a + (r.earned[s] ?? 0), 0) / n), 1);
  incomePerDay.TOTAL = mr(all.map(ds => ds.reduce((a, r) => a + sum(r.earned), 0) / n), 1);
  incomePerDay['TOTAL days 1-21'] = mr(all.map(ds => ds.slice(0, 21).reduce((a, r) => a + sum(r.earned), 0) / 21), 1);
  incomePerDay['spent/day'] = mr(all.map(ds => ds.reduce((a, r) => a + sum(r.spent), 0) / n), 1);

  // ── milestones ──
  const ms: Record<string, string> = {};
  const ev = (days: DayRec[], prefix: string) => firstDay(days, r => r.events.some(e => e === prefix || e.startsWith(prefix + ':')));
  ms['Cayo Coral unlocked'] = mr(all.map(ds => ev(ds, 'island:coral')));
  ms['Bosque Susurro unlocked'] = mr(all.map(ds => ev(ds, 'island:bosque')));
  for (const L of [5, 9, 10, 15, 20, 25, 30]) ms[`level ${L}`] = mr(all.map(ds => firstDay(ds, r => r.level >= L)));
  for (const s of [3, 7, 14, 21, 30, 40]) ms[`streak ${s}`] = mr(all.map(ds => firstDay(ds, r => r.events.includes(`streak:${s}`))));
  ms['room 10×10 bought'] = mr(all.map(ds => ev(ds, 'room:10')));
  ms['room 12×12 bought'] = mr(all.map(ds => ev(ds, 'room:12')));
  const npcs = DATA.npcList.map(x => x.id);
  for (let k = 1; k <= 5; k++) {
    const firstK = all.map(ds => firstDay(ds, r => npcs.some(id => r.hearts[id] >= k)));
    const lastK = all.map(ds => firstDay(ds, r => npcs.every(id => r.hearts[id] >= k)));
    const countK = all.map(ds => npcs.filter(id => ds[ds.length - 1].hearts[id] >= k).length);
    ms[`hearts ${k}: first friend`] = mr(firstK);
    ms[`hearts ${k}: last of ${npcs.length} friends`] = mr(lastK);
    ms[`hearts ${k}: friends there by day ${n}`] = mr(countK);
  }
  for (const d of [7, 14, 21, 28, 42]) if (d <= n) ms[`collections completed by day ${d}`] = mr(all.map(ds => ds.slice(0, d).reduce((a, r) => a + r.events.filter(e => e.startsWith('collection:')).length, 0)));
  ms['first collection'] = mr(all.map(ds => ev(ds, 'collection')));

  // ── rates ──
  const played = (ds: DayRec[]) => ds.filter(r => r.played);
  const rates: Record<string, string> = {
    'days played': mr(all.map(ds => played(ds).length)),
    'Día completo days': mr(all.map(ds => ds.filter(r => r.dayComplete).length)),
    'streak at day 42': mr(all.map(ds => ds[ds.length - 1].streak)),
    'stars/day (1-42)': mr(all.map(ds => ds[ds.length - 1].stars / n), 2),
    'XP/day (1-42)': mr(all.map(ds => ds[ds.length - 1].xp / n), 1),
    'level at day 42': mr(all.map(ds => ds[ds.length - 1].level)),
    'wallet at day 42': mr(all.map(ds => ds[ds.length - 1].wallet)),
    'max wallet': mr(all.map(ds => Math.max(...ds.map(r => r.wallet)))),
    'Aventuras done': mr(all.map(ds => ds.reduce((a, r) => a + r.island.done, 0))),
    'Aventuras offered': mr(all.map(ds => ds.reduce((a, r) => a + r.island.total, 0))),
    'box pieces (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.boxes.pieces, 0))),
    'box pieces (21 d)': mr(all.map(ds => ds.slice(0, 21).reduce((a, r) => a + r.boxes.pieces, 0))),
    'boxes opened (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.boxes.opened, 0))),
    'box pieces that were furniture (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.boxes.furniture, 0))),
    '"already owned" pearls instead of a piece (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.boxes.converted, 0))),
    'shop purchases (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + (r.shop.bought ? r.shop.bought.split(',').length : 0), 0))),
  };
  const refusalKeys = new Set<string>();
  for (const ds of all) for (const r of ds) Object.keys(r.refusals).forEach(k => refusalKeys.add(k));
  for (const k of refusalKeys) rates[`refused/unfinished: ${k}`] = mr(all.map(ds => ds.reduce((a, r) => a + (r.refusals[k] ?? 0), 0)));
  const boxSrc = new Set<string>();
  for (const ds of all) for (const r of ds) Object.keys(r.boxes.bySource).forEach(k => boxSrc.add(k));
  for (const k of boxSrc) rates[`box pieces from ${k} (42 d)`] = mr(all.map(ds => ds.reduce((a, r) => a + (r.boxes.bySource[k] ?? 0), 0)));

  // ── supply against demand ──
  const total = OBTAINABLE.length;
  const supply: Record<string, string> = {};
  for (const pct of [25, 50, 80, 100]) supply[`owns ${pct}% of the ${total} obtainable pieces`] = mr(all.map(ds => firstDay(ds, r => r.owned.obtainable >= Math.ceil(total * pct / 100))));
  supply['owned at day 21 (of obtainable)'] = mr(all.map(ds => ds[Math.min(20, n - 1)].owned.obtainable));
  supply['owned at day 42 (of obtainable)'] = mr(all.map(ds => ds[n - 1].owned.obtainable));
  supply[`box pool pieces owned at day 21 (pool ${BOX_POOL_IDS.size})`] = mr(all.map(ds => ds[Math.min(20, n - 1)].owned.boxPool));
  supply[`box pool pieces owned at day 42 (pool ${BOX_POOL_IDS.size})`] = mr(all.map(ds => ds[n - 1].owned.boxPool));
  supply[`shop catalog pieces owned at day 42 (catalog ${SOLD_IDS.size})`] = mr(all.map(ds => ds[n - 1].owned.sold));
  supply['outfit pieces owned at day 42'] = mr(all.map(ds => ds[n - 1].owned.outfit));
  supply['furniture kinds owned at day 42'] = mr(all.map(ds => ds[n - 1].owned.furniture));
  supply['wallpapers/floors owned at day 42'] = mr(all.map(ds => ds[n - 1].owned.style));
  supply['boxes: first day most pieces were "already owned" (7-day window)'] = mr(all.map(ds => {
    for (let i = 0; i + 7 <= ds.length; i++) {
      const w = ds.slice(i, i + 7);
      const conv = w.reduce((a, r) => a + r.boxes.converted, 0), got = w.reduce((a, r) => a + r.boxes.pieces, 0);
      if (conv > got) return i + 1;
    }
    return null;
  }));
  const newOffers = (r: DayRec) => r.shop.boutiqueNew + r.shop.furnitureNew + r.shop.styleNew;
  supply['shops: new (unowned) offers per day, week 1'] = mr(all.map(ds => median(ds.slice(0, 7).map(newOffers))), 1);
  supply['shops: new offers per day, week 3'] = mr(all.map(ds => median(ds.slice(14, 21).map(newOffers))), 1);
  supply['shops: new offers per day, week 6'] = mr(all.map(ds => median(ds.slice(35, 42).map(newOffers))), 1);
  supply['shops: boutique new per day, week 6'] = mr(all.map(ds => median(ds.slice(35, 42).map(r => r.shop.boutiqueNew))), 1);
  supply['shops: Tito furniture new per day, week 6'] = mr(all.map(ds => median(ds.slice(35, 42).map(r => r.shop.furnitureNew))), 1);
  supply['shops: Castor walls/floors new per day, week 6'] = mr(all.map(ds => median(ds.slice(35, 42).map(r => r.shop.styleNew))), 1);
  supply['shops: first day from which most days (4 of 7) offer nothing new'] = mr(all.map(ds => {
    for (let i = 0; i + 7 <= ds.length; i++) if (ds.slice(i, i + 7).filter(r => newOffers(r) === 0).length >= 4) return i + 1;
    return null;
  }));
  supply['shops: first day from which most days offer nothing new she can afford'] = mr(all.map(ds => {
    for (let i = 0; i + 7 <= ds.length; i++) if (ds.slice(i, i + 7).filter(r => r.shop.newAffordable === 0).length >= 4) return i + 1;
    return null;
  }));
  supply['days with nothing new in any shop (42 d)'] = mr(all.map(ds => ds.filter(r => newOffers(r) === 0).length));

  // ── study ──
  const study: Record<string, string> = {
    'day the planner has nothing new (every item seen once)': mr(runs.map(r => r.studyNothingNew[name])),
    'items in her packs': mr(all.map(ds => ds[0].study.freshTotal)),
    'never-seen items left at day 7': mr(all.map(ds => ds[6].study.freshLeft)),
    'never-seen items left at day 21': mr(all.map(ds => ds[Math.min(20, n - 1)].study.freshLeft)),
    'never-seen items left at day 42': mr(all.map(ds => ds[n - 1].study.freshLeft)),
    'study quests planned per day, week 1': mr(all.map(ds => median(ds.slice(0, 7).map(r => r.study.planned))), 1),
    'study quests planned per day, week 6': mr(all.map(ds => median(ds.slice(35, 42).map(r => r.study.planned))), 1),
    '"Aprende" (learn) quests, week 1': mr(all.map(ds => ds.slice(0, 7).reduce((a, r) => a + r.study.learn, 0))),
    '"Aprende" quests, week 3': mr(all.map(ds => ds.slice(14, 21).reduce((a, r) => a + r.study.learn, 0))),
    '"Aprende" quests, week 6': mr(all.map(ds => ds.slice(35, 42).reduce((a, r) => a + r.study.learn, 0))),
    '"Repasa" (review) quests, week 6': mr(all.map(ds => ds.slice(35, 42).reduce((a, r) => a + r.study.review, 0))),
    'study quests done (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.study.done, 0))),
    'extra practices paid (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.study.extraPaid, 0))),
    'lessons with no questions (42 d)': mr(all.map(ds => ds.reduce((a, r) => a + r.study.empty, 0))),
  };
  // lessons done per subject and "Aprende" per week (titles are "+packId:title" when done)
  const subjects = [...new Set(all.flatMap(ds => ds.flatMap(r => r.study.titles.map(t => SUBJECT[t.slice(1).split(':')[0]] ?? t.slice(1).split(':')[0]))))].sort();
  for (let w = 0; w < weeks; w++) {
    const wk = (ds: DayRec[]) => ds.slice(w * 7, w * 7 + 7);
    study[`"Aprende" quests by week: w${w + 1}`] = mr(all.map(ds => wk(ds).reduce((a, r) => a + r.study.learn, 0)));
    for (const sub of subjects) {
      study[`lessons done in ${sub} by week: w${w + 1}`] = mr(all.map(ds => wk(ds).reduce((a, r) =>
        a + r.study.titles.filter(t => t[0] === '+' && (SUBJECT[t.slice(1).split(':')[0]] ?? t.slice(1).split(':')[0]) === sub).length, 0)));
    }
  }

  // ── nothing left to want ──
  for (let w = 0; w < weeks; w++) {
    study[`different lesson titles in week ${w + 1}`] = mr(all.map(ds => new Set(ds.slice(w * 7, w * 7 + 7).flatMap(r => r.study.titles.map(t => t.slice(1)))).size));
  }
  const dry: Record<string, string> = {
    strict: mr(all.map(ds => dryDay(ds, 'strict'))),
    meaningful: mr(all.map(ds => dryDay(ds, 'meaningful'))),
    goals: mr(all.map(ds => dryDay(ds, 'goals'))),
  };
  for (let w = 0; w < weeks; w++) {
    dry[`goal unlocks in week ${w + 1} (levels that unlock, hearts, islands, collections, team, streak<=30, room)`] =
      mr(all.map(ds => ds.slice(w * 7, w * 7 + 7).reduce((a, r) => a + unlockOn(r, 'goals').length, 0)));
  }
  dry['collections one piece away at day 42'] = mr(all.map(ds => ds[n - 1].collectionsClose));

  // ── dialogue ──
  const dialogue: Record<string, string> = {};
  for (const npc of DATA.npcList.map(x => x.id)) {
    const d = runs.map(r => r.dialogue[name][npc]);
    dialogue[`${npc}: daily lines seen / ${DATA.dialogue[npc]?.daily?.length ?? 0}`] = mr(d.map(x => x?.daily ?? 0));
    dialogue[`${npc}: first repeated daily line (day)`] = mr(d.map(x => x?.dailyRepeatDay ?? null));
    dialogue[`${npc}: first daily line heard again on a later day (day)`] = mr(d.map(x => x?.dailyRepeatDayX ?? null));
    dialogue[`${npc}: fiesta lines seen / ${DATA.dialogue[npc]?.fiesta?.length ?? 0}`] = mr(d.map(x => x?.fiesta ?? 0));
    dialogue[`${npc}: first repeated fiesta line (day)`] = mr(d.map(x => x?.fiestaRepeatDay ?? null));
    dialogue[`${npc}: first fiesta line heard again on a later day (day)`] = mr(d.map(x => x?.fiestaRepeatDayX ?? null));
  }
  dialogue['talks that repeated a line already heard (42 d)'] = mr(all.map(ds => ds.reduce((a, r) => a + r.dialogue.repeat, 0)));
  dialogue['of those, a second talk the same day (the day\'s line again)'] = mr(all.map(ds => ds.reduce((a, r) => a + (r.dialogue.sameDay ?? 0), 0)));
  dialogue['talks with a new line (42 d)'] = mr(all.map(ds => ds.reduce((a, r) => a + r.dialogue.fresh, 0)));

  // ── Aventura templates ──
  const templates: Record<string, string> = {};
  const counts = runs.map(r => r.templates[name]);
  templates['Aventuras offered (42 d)'] = mr(counts.map(c => Object.values(c).reduce((a, b) => a + b, 0)));
  templates['different templates seen'] = mr(counts.map(c => Object.keys(c).length));
  templates['offers that repeat a template seen before'] = mr(counts.map(c => Object.values(c).reduce((a, b) => a + Math.max(0, b - 1), 0)));
  templates['most offers of one template'] = mr(counts.map(c => Math.max(...Object.values(c))));
  templates['first day a template repeats'] = mr(all.map(ds => {
    const seen = new Set<string>();
    for (const r of ds) { for (const t of r.island.templates) { if (seen.has(t)) return r.d; seen.add(t); } }
    return null;
  }));
  for (const isl of ['shimu', 'coral', 'bosque']) {
    templates[`offers on ${isl}`] = mr(counts.map(c => Object.entries(c).filter(([t]) => DATA.questTemplates.find(x => x.id === t)?.island === isl).reduce((a, [, v]) => a + v, 0)));
  }

  // ── the design's pacing paragraph ──
  const pacing: Record<string, string> = {
    'stars/day, days 1-21': mr(all.map(ds => ds[20].stars / 21), 2),
    'pearls earned/day, days 1-21': mr(all.map(ds => ds.slice(0, 21).reduce((a, r) => a + sum(r.earned), 0) / 21), 1),
    'XP/day, days 1-21': mr(all.map(ds => ds[20].xp / 21), 1),
    'Cayo Coral day': ms['Cayo Coral unlocked'],
    'Bosque Susurro day': ms['Bosque Susurro unlocked'],
    'level on day 7': mr(all.map(ds => ds[6].level)),
    'level on day 21': mr(all.map(ds => ds[20].level)),
    'box pieces in 21 days': rates['box pieces (21 d)'],
  };

  return { name, weekly, milestones: ms, rates, supply, study, dry, dialogue, templates, pacing, incomePerDay };
}

export function teamMilestones(runs: RunResult[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of CONFIG.team.milestones) out[`${m.id} (${m.stars} family stars)`] = mr(runs.map(r => r.family.find(f => f.stars >= m.stars)?.d ?? null));
  out['family stars at day 21'] = mr(runs.map(r => r.family[20]?.stars ?? NaN));
  out['family stars at day 42'] = mr(runs.map(r => r.family[r.family.length - 1].stars));
  return out;
}

// ───────────── static supply ─────────────

export function staticSupply() {
  const t = supplyTables();
  const templates: Record<string, number> = {};
  for (const q of DATA.questTemplates) {
    const k = `${q.island} · from level ${q.minLevel ?? 1}${q.season ? ' · fiesta only' : ''}`;
    templates[k] = (templates[k] ?? 0) + 1;
  }
  const dialogue: Record<string, string> = {};
  for (const n of DATA.npcList) {
    const dl = DATA.dialogue[n.id];
    dialogue[n.id] = `daily ${dl?.daily?.length ?? 0}, fiesta ${dl?.fiesta?.length ?? 0}, heart beats ${Object.keys(dl?.levels ?? {}).length}, first ${dl?.first?.length ?? 0} lines`;
  }
  const collections = { outfit: DATA.collections.filter(c => c.pieces.every(p => DATA.items[p]?.kind === 'outfit')).length, furniture: DATA.collections.filter(c => c.pieces.every(p => DATA.items[p]?.kind === 'furniture')).length };
  return { items: t.rows, soldValue: t.soldValue, soldCount: t.soldCount, templates, dialogue, collections, obtainable: OBTAINABLE.length };
}

// ───────────── markdown ─────────────

function kv(title: string, rec: Record<string, string>): string {
  return `**${title}**\n\n| | |\n|---|---|\n${Object.entries(rec).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`;
}

export function markdown(byScenario: Record<string, { label: string; runs: RunResult[] }>): string {
  const out: string[] = [];
  const st = staticSupply();
  out.push('# Pacing simulation tables (generated by tools/sim/pacing.sim.test.ts)\n');
  out.push('Values are "median (min–max)" over the seeds; "[k/n never]" = did not happen within 42 days in k of n seeds.\n');
  out.push('## Static supply\n');
  out.push('```\n' + JSON.stringify(st, null, 1) + '\n```\n');
  for (const [id, { label, runs }] of Object.entries(byScenario)) {
    out.push(`## Scenario \`${id}\`: ${label} (${runs.length} seeds)\n`);
    out.push(kv('Team milestones (day reached)', teamMilestones(runs)));
    for (const name of Object.keys(runs[0].players)) {
      const s = summarizePlayer(runs, name);
      out.push(`### ${name} (${runs[0].players[name].stage})\n`);
      out.push(kv('Rates', s.rates));
      out.push(kv('Pearls per day by source (average over 42 days)', s.incomePerDay));
      const srcs = Object.keys(s.weekly[0].earned).concat(...s.weekly.map(w => Object.keys(w.earned))).filter((v, i, a) => a.indexOf(v) === i);
      const sinks = [...new Set(s.weekly.flatMap(w => Object.keys(w.spent)))];
      out.push(`**By week** (sums over the week; wallet/stars/level at the week's end)\n`);
      out.push(`| | ${s.weekly.map(w => `w${w.week}`).join(' | ')} |\n|---|${s.weekly.map(() => '---').join('|')}|`);
      for (const k of srcs) out.push(`| earned: ${k} | ${s.weekly.map(w => w.earned[k] ?? '0').join(' | ')} |`);
      out.push(`| **earned total** | ${s.weekly.map(w => w.earnedTotal).join(' | ')} |`);
      for (const k of sinks) out.push(`| spent: ${k} | ${s.weekly.map(w => w.spent[k] ?? '0').join(' | ')} |`);
      out.push(`| **spent total** | ${s.weekly.map(w => w.spentTotal).join(' | ')} |`);
      out.push(`| wallet | ${s.weekly.map(w => w.wallet).join(' | ')} |`);
      out.push(`| stars | ${s.weekly.map(w => w.stars).join(' | ')} |`);
      out.push(`| XP in week | ${s.weekly.map(w => w.xp).join(' | ')} |`);
      out.push(`| level | ${s.weekly.map(w => w.level).join(' | ')} |\n`);
      out.push(kv('Milestone days', s.milestones));
      out.push(kv('Supply against demand', s.supply));
      out.push(kv('Study', s.study));
      out.push(kv('"Nothing left to want" day', s.dry));
      out.push(kv('Aventuras', s.templates));
      out.push(kv('Dialogue', s.dialogue));
      out.push(kv('Design pacing paragraph (§10) measured', s.pacing));
    }
  }
  return out.join('\n');
}
