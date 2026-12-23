/**
 * Session building (buildSession) and the daily study plan (planStudyTargets).
 * Rules: docs/LEARNING.md §2-3. Deterministic for the same (profile, day, rng seed).
 */
import type {
  ContentPack, DayKey, ItemMastery, LearningState, Passage, Profile, Question, SessionItem, SessionPlan, SessionResult, StudyMode, TeachCard,
} from '../types';
import type { Rng } from '../ctx';
import type { ItemKey, SkillRef, StudyTarget } from './api';
import type { Library } from './library';
import { LEARNING_CONFIG } from './config';
import { daysSince, isDue, isMissed, isNew, masteryLevel } from './srs';
import { isPractice } from './results';
import { gapWord, gapsOf } from './sheet';
import { chosenUnits, isRepaso, isSchool, openAfterOf, packWaitsFor } from './wait';
import { diffDays, isDayKey } from '../util/time';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const clampInt = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.max(min, Math.min(max, n));
};
const MODES: readonly StudyMode[] = ['learn', 'review', 'exam'];

function itemsOf(learning: LearningState | undefined): Record<string, ItemMastery> {
  return learning && learning.items && typeof learning.items === 'object' ? learning.items : {};
}

/** Skill refs of `refs` that belong to `pack`, without repeats, in pack order. */
function packRefs(lib: Library, pack: ContentPack, refs: readonly unknown[]): SkillRef[] {
  const wanted = new Set(refs.filter((r): r is string => typeof r === 'string'));
  return lib.skillRefs(pack.id).filter(r => wanted.has(r));
}

// ───────────── buildSession ─────────────

type Status = 'due' | 'progress' | 'new';

/** A selection unit: one question, or all the questions about one passage. */
interface Group {
  keys: ItemKey[];
  skill: SkillRef;
  passage?: string;
  order: number;
  status: Status;
  /** due groups: oldest due day; progress groups: next due day. */
  day: DayKey;
  newCount: number;
  /** One of its questions was missed last time and is due. */
  missed: boolean;
  /** A passage group cut to fit the session (only groups larger than the session are cut). */
  cut?: boolean;
}

/**
 * The order the questions of one text are asked in: pack order; on a sheet with gaps, its gaps as they are
 * numbered and then whatever else is asked about it.
 */
function byAsking(lib: Library): (a: ItemKey, b: ItemKey) => number {
  const at = (k: ItemKey): [number, number] => {
    const e = lib.item(k);
    return [e?.kind === 'item' && e.question.passage ? e.question.gap ?? Infinity : Infinity, e?.order ?? 0];
  };
  return (a, b) => {
    const [ga, oa] = at(a), [gb, ob] = at(b);
    return ga === gb ? oa - ob : ga - gb;
  };
}

function buildGroups(lib: Library, refs: SkillRef[], items: Record<string, ItemMastery>, day: DayKey): Group[] {
  const byPassage = new Map<string, Group>();
  const groups: Group[] = [];
  for (const ref of refs) {
    for (const key of lib.itemKeys(ref)) {
      const e = lib.item(key);
      if (!e) continue;
      const passage = e.kind === 'item' ? e.question.passage : undefined;
      let g = passage ? byPassage.get(passage) : undefined;
      if (!g) {
        g = { keys: [], skill: ref, passage, order: e.order, status: 'new', day: '9999-12-31', newCount: 0, missed: false };
        groups.push(g);
        if (passage) byPassage.set(passage, g);
      }
      g.keys.push(key);
    }
  }
  return groups.map(g => { g.keys.sort(byAsking(lib)); return statusOf(g, items, day); });
}

/** Shuffle (for fair tie-breaks), then stable-sort. */
function sortWithTies<T>(arr: T[], rng: Rng, cmp: (a: T, b: T) => number): T[] {
  return rng.shuffle(arr).map((v, i) => [v, i] as const).sort((a, b) => cmp(a[0], b[0]) || a[1] - b[1]).map(x => x[0]);
}

/**
 * What it takes to open a skill: how many questions of its next new groups (a text comes whole) until
 * `openAfter` of its items were seen. Infinity: it has nothing new to open it with.
 */
export function costToOpen(lib: Library, ref: SkillRef, items: Record<string, ItemMastery>, openAfter: number, day: DayKey): number {
  const keys = lib.itemKeys(ref);
  const need = Math.min(keys.length, openAfter);
  let seen = keys.filter(k => !isNew(items[k])).length, cost = 0;
  for (const g of buildGroups(lib, [ref], items, day)) {
    if (seen >= need) break;
    if (!g.newCount) continue;
    cost += g.keys.length; seen += g.newCount;
  }
  return seen >= need ? cost : Infinity;
}

/**
 * How long a skill has waited for a review: the days since it was last practised, and `plan.missedWaitDays`
 * more for every item missed last time that is due. The one that has waited the longest leads. 0: nothing seen.
 */
function waitOf(keys: readonly ItemKey[], items: Record<string, ItemMastery>, day: DayKey): number {
  if (!isDayKey(day)) return 0;
  let since = Infinity, missed = 0;
  for (const k of keys) {
    const m = items[k];
    if (isNew(m)) continue;
    if (isDayKey(m!.due)) since = Math.min(since, daysSince(m!, day)); // (a damaged save cannot stop the plan)
    if (isMissed(m, day)) missed++;
  }
  return since < Infinity ? since + missed * LEARNING_CONFIG.plan.missedWaitDays : 0;
}

/**
 * Reviews dealt one skill at a time, each skill's own order kept: first the skill with the fewest questions
 * so far in this lesson, and of those the one that has waited the longest.
 */
function inTurns(groups: Group[], wait: (ref: SkillRef) => number): Group[] {
  const had = new Map<SkillRef, number>(), left = groups.slice(), out: Group[] = [];
  const waits = new Map(groups.map(g => [g.skill, 0]));
  for (const ref of waits.keys()) waits.set(ref, wait(ref));
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) {
      const a = left[i]!.skill, b = left[best]!.skill;
      const less = (had.get(a) ?? 0) - (had.get(b) ?? 0);
      if (less < 0 || (less === 0 && waits.get(a)! > waits.get(b)!)) best = i;
    }
    const [g] = left.splice(best, 1);
    had.set(g!.skill, (had.get(g!.skill) ?? 0) + g!.keys.length);
    out.push(g!);
  }
  return out;
}

/**
 * Fresh groups of school work, in the order they are taken: what is not opened yet first, and always
 * the skill that has had the fewest exercises so far (this lesson's included), so two skills opened in one
 * lesson share it and no subtraction is left behind the sums.
 */
function evenly(groups: Group[], opened: Map<SkillRef, number>, seenOf: Map<SkillRef, number>): Group[] {
  const had = new Map(seenOf), left = groups.slice().sort((a, b) => a.order - b.order), out: Group[] = [];
  const rank = (g: Group): [number, number] => [opened.get(g.skill) ?? 0, had.get(g.skill) ?? 0];
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) {
      const [ao, ah] = rank(left[i]!), [bo, bh] = rank(left[best]!);
      if (ao < bo || (ao === bo && ah < bh)) best = i;
    }
    const [g] = left.splice(best, 1);
    had.set(g!.skill, (had.get(g!.skill) ?? 0) + g!.newCount);
    out.push(g!);
  }
  return out;
}

interface Unit { keys: ItemKey[]; skill: SkillRef; questions: Question[]; type: string }

/** Interleave: avoid the same skill and the same question type twice in a row when possible. */
function interleave(units: Unit[]): Unit[] {
  const pool = units.slice();
  const out: Unit[] = [];
  let lastSkill: string | null = null, lastType: string | null = null, lastKey: string | null = null;
  while (pool.length) {
    const okKey = (u: Unit) => u.keys[0] !== lastKey;
    let i = pool.findIndex(u => okKey(u) && u.skill !== lastSkill && u.type !== lastType);
    if (i < 0) i = pool.findIndex(u => okKey(u) && u.skill !== lastSkill);
    if (i < 0) i = pool.findIndex(u => okKey(u) && u.type !== lastType);
    if (i < 0) i = pool.findIndex(okKey);
    if (i < 0) i = 0;
    const [u] = pool.splice(i, 1);
    out.push(u);
    lastSkill = u.skill;
    lastType = u.questions.length > 1 ? 'passage' : u.type;
    lastKey = u.keys[u.keys.length - 1];
  }
  return out;
}

/**
 * A lesson that teaches several skills, one part for each: the part begins with that skill (its cards come
 * right before) and the reviews are dealt out among the parts, the oldest first.
 */
function inHalves(units: Unit[], taught: SkillRef[]): Unit[][] {
  const others = units.filter(u => !taught.includes(u.skill));
  return taught.map((ref, h) => interleave([...units.filter(u => u.skill === ref), ...others.filter((_, i) => i % taught.length === h)]));
}

/** Exam: proportional quota per skill (largest remainder), at least one per skill when possible. */
export function examQuotas(sizes: number[], n: number): number[] {
  const total = sizes.reduce((a, b) => a + b, 0);
  if (total <= 0 || n <= 0) return sizes.map(() => 0);
  const target = Math.min(n, total);
  const raw = sizes.map(s => (target * s) / total);
  const q = raw.map((r, i) => Math.min(sizes[i], Math.floor(r)));
  const nonEmpty = sizes.filter(s => s > 0).length;
  if (target >= nonEmpty) sizes.forEach((s, i) => { if (s > 0 && q[i] === 0) q[i] = 1; });
  let sum = q.reduce((a, b) => a + b, 0);
  // give back while over (from the largest quotas), fill while under (largest remainder first)
  while (sum > target) {
    let bi = -1;
    q.forEach((v, i) => { if (v > 1 && (bi < 0 || v > q[bi])) bi = i; });
    if (bi < 0) break;
    q[bi]--; sum--;
  }
  // fill: one at a time to the skill furthest below its fair share
  while (sum < target) {
    let bi = -1;
    q.forEach((v, i) => { if (v < sizes[i] && (bi < 0 || raw[i] - v > raw[bi] - q[bi])) bi = i; });
    if (bi < 0) break;
    q[bi]++; sum++;
  }
  return q;
}

/** Status, day, newCount and missed of a group, from its keys. */
function statusOf(g: Group, items: Record<string, ItemMastery>, day: DayKey): Group {
  let anyDue = false, allNew = true, dueDay = '9999-12-31', nextDay = '9999-12-31', newCount = 0;
  for (const k of g.keys) {
    const m = items[k];
    if (isNew(m)) { newCount++; continue; }
    allNew = false;
    if (isDue(m, day)) { anyDue = true; if (m!.due < dueDay) dueDay = m!.due; }
    else if (m!.due < nextDay) nextDay = m!.due;
  }
  return { ...g, newCount, missed: g.keys.some(k => isMissed(items[k], day)), status: anyDue ? 'due' : allNew ? 'new' : 'progress', day: anyDue ? dueDay : nextDay };
}

/**
 * Cut a group that is larger than the session to `n` questions. Learn/review: the most needed
 * first (due, oldest first; then new, in the order they are asked; then the rest, soonest due first), so the
 * questions left out today come first another day. Exam (`rng` given): a random sample.
 */
function cutGroup(lib: Library, g: Group, n: number, items: Record<string, ItemMastery>, day: DayKey, rng: Rng | null): Group {
  const asked = g.keys.slice().sort(byAsking(lib));
  const order = (k: ItemKey) => asked.indexOf(k);
  let keys: ItemKey[];
  if (rng) keys = rng.shuffle(g.keys).slice(0, n);
  else {
    const rank = (k: ItemKey): [number, string, number] => {
      const m = items[k];
      if (isNew(m)) return [1, '', order(k)];
      return isDue(m, day) ? [0, m!.due, order(k)] : [2, m!.due, order(k)];
    };
    keys = g.keys.slice().sort((a, b) => {
      const ra = rank(a), rb = rank(b);
      return ra[0] - rb[0] || (ra[1] < rb[1] ? -1 : ra[1] > rb[1] ? 1 : 0) || ra[2] - rb[2];
    }).slice(0, n);
  }
  keys.sort((a, b) => order(a) - order(b));
  return { ...statusOf({ ...g, keys }, items, day), cut: true };
}

/**
 * Exam sample: a fair share per skill (proportional to its material, `examQuotas`), at least one
 * group per skill when whole groups allow it. 1) one group for every skill, smallest groups
 * first so the most skills fit (a cut passage, the only kind that may be shortened, takes what
 * room is left, keeping one place for each skill still waiting); 2) fill each skill toward its
 * quota without passing it; 3) fill what room is left with any group that fits.
 */
function pickExam(
  refs: SkillRef[], groups: Group[], pool: Group[], n: number, rng: Rng,
  take: (g: Group) => void, count: () => number,
  lib: Library, items: Record<string, ItemMastery>, day: DayKey,
): void {
  const bySkill = refs.map(ref => rng.shuffle(pool.filter(g => g.skill === ref)));
  const sizes = refs.map(ref => groups.filter(g => g.skill === ref).reduce((a, g) => a + g.keys.length, 0));
  const quotas = examQuotas(sizes, n);
  const taken = refs.map(() => 0);
  const room = () => n - count();
  const grab = (si: number, gi: number, g?: Group) => {
    const group = g ?? bySkill[si][gi];
    bySkill[si].splice(gi, 1);
    take(group);
    taken[si] += group.keys.length;
  };
  const minSize = (si: number) => Math.min(...bySkill[si].map(g => g.keys.length));
  // 1) one group per skill
  const firstPick = refs.map((_, i) => i).filter(i => bySkill[i].length)
    .sort((a, b) => minSize(a) - minSize(b) || a - b);
  firstPick.forEach((si, pos) => {
    const gs = bySkill[si];
    const gi = gs.findIndex(g => g.keys.length === minSize(si));
    const g = gs[gi];
    if (g.keys.length <= room()) { grab(si, gi); return; }
    if (g.cut) {
      const left = room() - (firstPick.length - pos - 1);
      if (left >= 1) grab(si, gi, cutGroup(lib, g, left, items, day, rng));
    }
  });
  // 2) toward each skill's quota
  for (let guard = 0; guard < 1000 && room() > 0; guard++) {
    let best = -1, bestGi = -1;
    refs.forEach((_, si) => {
      const deficit = quotas[si] - taken[si];
      if (deficit <= 0) return;
      const gi = bySkill[si].findIndex(g => g.keys.length <= Math.min(deficit, room()));
      if (gi < 0) return;
      if (best < 0 || deficit > quotas[best] - taken[best]) { best = si; bestGi = gi; }
    });
    if (best < 0) break;
    grab(best, bestGi);
  }
  // 3) any room left
  const rest = rng.shuffle(bySkill.flatMap((gs, si) => gs.map(g => ({ g, si }))));
  for (const { g, si } of rest) {
    if (g.keys.length <= room()) { take(g); taken[si] += g.keys.length; }
  }
}

/** `extra`: the "Refuerzo" of the day (boost.ts). Its "Repasa" is all review: no places are kept for fresh exercises. */
export interface SessionTargetInput { packId: string; skills: SkillRef[]; mode: StudyMode; questions: number; extra?: boolean }

function emptyPlan(target: SessionTargetInput, mode: StudyMode, pack?: ContentPack): SessionPlan {
  return {
    id: `session_${target.packId}`,
    packId: target.packId,
    packTitle: pack?.title ?? '',
    subject: pack?.subject ?? 'otros',
    mode,
    skills: [],
    teach: [],
    items: [],
    promptLang: pack?.promptLang ?? 'es',
    targetLang: pack?.targetLang ?? 'es',
  };
}

export function buildSession(lib: Library, profile: Profile, target: SessionTargetInput, day: DayKey, rng: Rng): SessionPlan {
  const mode: StudyMode = MODES.includes(target?.mode) ? target.mode : 'review';
  const pack = target ? lib.pack(target.packId) : undefined;
  if (!pack) return emptyPlan(target ?? { packId: '', skills: [], mode, questions: 0 }, mode);
  const refs = packRefs(lib, pack, Array.isArray(target.skills) ? target.skills : []);
  if (!refs.length) return emptyPlan(target, mode, pack);
  const n = clampInt(target.questions, LEARNING_CONFIG.session.minQuestions, LEARNING_CONFIG.session.maxQuestions, LEARNING_CONFIG.plan.defaultQuestions);
  const learning = profile?.learning;
  const items = itemsOf(learning);
  const groups = buildGroups(lib, refs, items, day);
  const id = `s_${day}_${pack.id}_${rng.int(0, 2 ** 31 - 1).toString(36)}`;

  // a passage group larger than the whole session is the one group that may be cut: it keeps its
  // most needed questions (due, then new, then the rest), so every question gets its turn over the days
  const pool = groups.map(g => (g.keys.length > n ? cutGroup(lib, g, n, items, day, mode === 'exam' ? rng : null) : g));

  const chosen: Group[] = [];
  let count = 0;
  const fits = (g: Group) => count + g.keys.length <= n;
  const take = (g: Group) => { chosen.push(g); count += g.keys.length; };

  if (mode === 'exam') {
    pickExam(refs, groups, pool, n, rng, take, () => count, lib, items, day);
  } else {
    // every skill of the lesson gets its reviews: what was missed last time first, then what has been due for longest
    const due = inTurns(
      sortWithTies(pool.filter(g => g.status === 'due'), rng, (a, b) => Number(b.missed) - Number(a.missed) || (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)),
      ref => waitOf(lib.itemKeys(ref), items, day),
    );
    // groups that bring new questions, in pack order: brand-new ones and passages already begun
    // (a cut passage keeps its left-out questions here, so they come first another day)
    const bringsNew = (g: Group) => g.status === 'new' || (g.status === 'progress' && g.newCount > 0);
    // a skill that is not opened yet (plan.openAfter) comes before the left-over new items of the
    // long skills before it, so the skill being learned is never crowded out by them
    const openAfter = openAfterOf(pack);
    const school = isSchool(pack);
    const opened = new Map<SkillRef, number>();
    const seenOf = new Map<SkillRef, number>();
    for (const ref of refs) {
      const keys = lib.itemKeys(ref);
      let seen = 0;
      for (const k of keys) if (!isNew(items[k])) seen++;
      opened.set(ref, seen >= Math.min(keys.length, openAfter) ? 1 : 0);
      seenOf.set(ref, seen);
    }
    // school work: among the skills of the lesson, the least practised one gets the fresh
    // exercises first (as many subtractions as sums), instead of the first one in pack order
    const fresh = school ? evenly(pool.filter(bringsNew), opened, seenOf)
      : pool.filter(bringsNew).sort((a, b) => ((opened.get(a.skill) ?? 0) - (opened.get(b.skill) ?? 0)) || a.order - b.order);
    const progress = sortWithTies(pool.filter(g => g.status === 'progress' && !bringsNew(g)), rng, (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    const cap = school ? LEARNING_CONFIG.session.maxNewPerSessionSchool
      : profile?.stage === 'grande' ? LEARNING_CONFIG.session.maxNewPerSessionGrande : LEARNING_CONFIG.session.maxNewPerSession;
    // 'learn': keep room for the new skill so due reviews cannot crowd it out
    const S = LEARNING_CONFIG.session;
    let reserve = 0;
    if (mode === 'review' && target.extra) {
      // the "Refuerzo": every place is for what waits, new exercises only fill what is left
    } else if (mode === 'learn' && fresh.length) {
      const share = Math.min(cap, Math.ceil(n * (school ? S.learnNewShareSchool : S.learnNewShare)));
      // (two skills to open, a review going well: room for what opens both of them)
      const opening = school ? refs.filter(r => !opened.get(r)).map(r => costToOpen(lib, r, items, openAfter, day)).filter(c => Number.isFinite(c)) : [];
      const both = opening.length > 1 ? opening.reduce((a, c) => a + c, 0) : 0;
      reserve = Math.min(n, Math.max(share, fresh[0].keys.length, both));
    } else if (fresh.length && school) {
      // 'review' of school work: half of it is fresh exercises while the skills have some left,
      // and a new passage (never split) always has room
      const share = Math.min(cap, Math.ceil(n * S.reviewNewShareSchool));
      reserve = Math.min(n, Math.max(share, fresh[0].keys.length));
    } else if (fresh.length && !opened.get(fresh[0].skill)) {
      // 'review' with a skill still being opened: a few places stay free for its new items
      reserve = Math.min(n, cap, Math.ceil(n * S.reviewNewShare));
    }
    // (in a review the first one is always taken, however long: a text that is due would never fit beside the
    // places kept for new items, and its skill would lead every day without being asked)
    const dueLeft: Group[] = [];
    for (const g of due) { if (count + g.keys.length <= n - reserve || (mode === 'review' && !count)) take(g); else dueLeft.push(g); }
    let newCount = chosen.reduce((a, g) => a + g.newCount, 0);
    const extraNew: Group[] = [];
    for (const g of fresh) {
      // a passage group is never split, so one new group may pass the cap on its own
      if (fits(g) && (newCount + g.newCount <= cap || newCount === 0)) { take(g); newCount += g.newCount; }
      else extraNew.push(g);
    }
    for (const g of dueLeft) if (fits(g)) take(g);
    for (const g of progress) if (fits(g)) take(g);
    // more new items only when nothing else is left
    for (const g of extraNew) if (fits(g)) take(g);
  }
  if (!chosen.length && pool.length) take(pool[0]);

  // concrete questions (generator facts get their look from the session rng)
  const units: Unit[] = [];
  for (const g of chosen) {
    const questions: Question[] = [];
    const keys: ItemKey[] = [];
    // questions about one passage are asked in pack order (a sheet's, in the order of its gaps)
    for (const k of g.keys.slice().sort(byAsking(lib))) {
      const qn = lib.question(k, rng);
      if (!qn) continue;
      if (mode === 'exam') delete qn.hint;
      questions.push(qn);
      keys.push(k);
    }
    if (questions.length) units.push({ keys, skill: lib.item(keys[0])?.ref ?? g.skill, questions, type: questions[0].type });
  }
  const itemsIn = (u: Unit): SessionItem[] => u.questions.map((question, i) => {
    const key = u.keys[i];
    return { key, skill: lib.item(key)?.ref ?? u.skill, question, review: !isNew(items[key]) };
  });
  // teach cards: skills never taught that bring new items in this session. The first one's open the lesson;
  // with a second one, the lesson is two halves: learn it, practise it, and then the other
  const taught = mode === 'exam' ? [] : teachSkillsFor(lib, learning, refs, units.flatMap(itemsIn));
  const halves = taught.length > 1 ? inHalves(units, taught) : [interleave(mode === 'exam' ? rng.shuffle(units) : units)];
  const planItems: SessionItem[] = [];
  const teach: TeachCard[] = [], teachAt: number[] = [];
  halves.forEach((half, h) => {
    const cards = taught[h] ? clone(lib.skill(taught[h])!.skill.teach ?? []) : [];
    for (const card of cards) { teach.push(card); teachAt.push(planItems.length); }
    for (const u of half) planItems.push(...itemsIn(u));
  });

  const passageIds = [...new Set(planItems.map(it => it.question.passage).filter((p): p is string => !!p))];
  const passages = passageIds.map(p => lib.passage(pack.id, p)).filter((p): p is Passage => !!p).map(clone);
  return {
    id,
    packId: pack.id,
    packTitle: pack.title,
    subject: pack.subject,
    mode,
    skills: refs,
    teach,
    ...(teachAt.some(at => at > 0) ? { teachAt } : {}),
    items: planItems,
    promptLang: pack.promptLang,
    targetLang: pack.targetLang,
    ...(passages.length ? { passages } : {}),
    ...gapWords(lib, pack, passages),
  };
}

/** The right word of every gap of the lesson's sheets: the ones it does not ask are shown filled (`sheetOf`). */
function gapWords(lib: Library, pack: ContentPack, passages: Passage[]): Pick<SessionPlan, 'gaps'> {
  const sheets = passages.filter(p => gapsOf(p.text).length);
  if (!sheets.length) return {};
  const gaps: NonNullable<SessionPlan['gaps']> = Object.fromEntries(sheets.map(p => [p.id, {}]));
  for (const unit of pack.units) for (const skill of unit.skills) for (const q of skill.items ?? []) {
    if (q.passage && q.gap !== undefined && Object.prototype.hasOwnProperty.call(gaps, q.passage)) gaps[q.passage]![q.gap] = gapWord(q);
  }
  return { gaps };
}

function teachSkillsFor(lib: Library, learning: LearningState | undefined, refs: SkillRef[], items: SessionItem[]): SkillRef[] {
  const taught = learning?.taught ?? {};
  return refs.filter(ref => {
    const s = lib.skill(ref)?.skill;
    return !!s?.teach?.length && !taught[ref] && items.some(it => it.skill === ref && !it.review);
  });
}

/**
 * Which skills the plan's teach cards belong to, in order (recomputed from the content, so it also
 * works for a plan restored from storage). The screen calls `markTaught` for each of them.
 */
export function teachSkillsOf(lib: Library, plan: SessionPlan): { ref: SkillRef; from: number; count: number }[] {
  const out: { ref: SkillRef; from: number; count: number }[] = [];
  let i = 0;
  for (const ref of plan.skills ?? []) {
    const cards = lib.skill(ref)?.skill.teach ?? [];
    if (!cards.length || i >= plan.teach.length) continue;
    const slice = plan.teach.slice(i, i + cards.length);
    if (slice.length === cards.length && JSON.stringify(slice) === JSON.stringify(cards)) {
      out.push({ ref, from: i, count: cards.length });
      i += cards.length;
    }
  }
  return out;
}

// ───────────── planStudyTargets ─────────────

export interface SkillStat {
  ref: SkillRef;
  unitId: string;
  unitTitle: string;
  title: string;
  index: number;
  total: number;
  seen: number;
  fresh: number;
  due: number;
  /** Items that were due when today began: `due` plus the ones already reviewed today. */
  dueStart: number;
  /** Items seen before today (an item first answered today is still new for this count). */
  seenMorning: number;
  oldestDue: DayKey;
  nextDue: DayKey;
  /** How long it has waited for a review (`waitOf`). */
  wait: number;
  /** Items due or new that are not about a text: they fit in any lesson (a text is asked whole). */
  loose: number;
  /** Sum of mastery levels (for "least mastered first"). */
  level: number;
  /** 0 due (enough to lead), 1 in progress, 2 next new skill, 3 a few due, 4 resting (all seen, none due), -1 not offered. */
  tier: number;
}

export function skillStats(
  lib: Library, pack: ContentPack, units: 'all' | string[], items: Record<string, ItemMastery>, day: DayKey, answeredToday: Map<string, number>,
): SkillStat[] {
  const stats: SkillStat[] = [];
  let index = 0;
  for (const unit of pack.units) {
    if (units !== 'all' && !units.includes(unit.id)) continue;
    for (const skill of unit.skills) {
      const ref = `${pack.id}/${unit.id}/${skill.id}`;
      const s: SkillStat = {
        ref, unitId: unit.id, unitTitle: unit.title, title: skill.title, index: index++, total: 0, seen: 0, fresh: 0, due: 0, dueStart: 0, seenMorning: 0,
        oldestDue: '9999-12-31', nextDue: '9999-12-31', wait: waitOf(lib.itemKeys(ref), items, day), loose: 0, level: 0, tier: -1,
      };
      for (const k of lib.itemKeys(ref)) {
        const m = items[k], e = lib.item(k);
        s.total++;
        if ((isNew(m) || isDue(m, day)) && !(e?.kind === 'item' && e.question.passage)) s.loose++;
        if (isNew(m)) { s.fresh++; continue; }
        s.seen++;
        if (m!.seen > (answeredToday.get(k) ?? 0)) s.seenMorning++;
        s.level += masteryLevel(m);
        if (isDue(m, day)) { s.due++; s.dueStart++; if (m!.due < s.oldestDue) s.oldestDue = m!.due; }
        else {
          if (m!.due < s.nextDue) s.nextDue = m!.due;
          // answered today and already known before today: it was (almost always) due this morning
          const today = answeredToday.get(k) ?? 0;
          if (today > 0 && m!.seen > today) s.dueStart++;
        }
      }
      stats.push(s);
    }
  }
  // the frontier: the first skill, in pack order, that is not opened yet (see plan.openAfter)
  const openAfter = openAfterOf(pack);
  const nextNew = stats.find(s => s.fresh > 0 && s.seen < Math.min(s.total, openAfter));
  const lead = LEARNING_CONFIG.plan.minDueToLead;
  for (const s of stats) {
    if (s.due >= lead || (s.due > 0 && !nextNew)) s.tier = 0;
    else if (s === nextNew) s.tier = s.seen > 0 ? 1 : 2;
    else if (s.due > 0) s.tier = 3;
    else if (s.seen > 0 && s.fresh > 0) s.tier = 3.5; // opened, nothing due today, more of it to discover
    else if (s.seen > 0) s.tier = 4;
  }
  // a lesson finished today (an "Aprende", a review with a few new items, a practice) may have
  // opened the skill that was being opened this morning: the next one was not on offer this
  // morning, so it waits for tomorrow instead of replacing a lesson still open today
  const morningNext = stats.find(s => s.total > s.seenMorning && s.seenMorning < Math.min(s.total, openAfter));
  if (nextNew && morningNext && nextNew !== morningNext) nextNew.tier = -1;
  return stats;
}

export function rankStats(stats: SkillStat[]): SkillStat[] {
  return stats.filter(s => s.tier >= 0).sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.tier === 0 || a.tier === 3) return b.wait - a.wait || b.due - a.due || (a.oldestDue < b.oldestDue ? -1 : a.oldestDue > b.oldestDue ? 1 : 0) || a.index - b.index;
    if (a.tier === 4) return (a.nextDue < b.nextDue ? -1 : a.nextDue > b.nextDue ? 1 : 0) || a.index - b.index;
    return a.index - b.index;
  });
}

export interface PackPlan {
  pack: ContentPack;
  stats: SkillStat[];
  ranked: SkillStat[];
  used: Set<SkillRef>;
  /** Questions it takes to open a skill (`costToOpen`). */
  toOpen: (ref: SkillRef) => number;
  /** A skill moved to the front so the pack brings new material today (it leads in 'learn' mode). */
  promoted?: SkillRef;
  /** School review going well: the skill opened in the same lesson as the promoted one. */
  second?: SkillStat;
}

/** What the saved session history (earlier days only) says about one pack. */
interface Served {
  /** Finished sessions of the pack in the last `plan.fairDays` days (today not counted). */
  count: number;
  /** The newest day with a finished session of the pack, if the history shows one. */
  lastDay: DayKey | null;
  /** Mode of the pack's newest finished session. */
  mode: StudyMode;
  /** Share right at the first try in the pack's newest planned lesson (0: none kept). */
  score: number;
}

export function sessionsOf(learning: LearningState | undefined): SessionResult[] {
  const list = learning && Array.isArray(learning.sessions) ? learning.sessions : [];
  return list.filter(s => !!s && typeof s === 'object' && typeof s.packId === 'string');
}

/** The day a finished session was built for: its id is the plan id `s_<day>_<packId>_<n>` (`x_…` once kept as extra practice). */
export function sessionDay(s: SessionResult): DayKey | null {
  const m = typeof s.id === 'string' ? /^[sx]_(\d{4}-\d{2}-\d{2})_/.exec(s.id) : null;
  return m && isDayKey(m[1]) ? m[1] : null;
}

/**
 * Per pack: how many planned lessons it had lately, when the last one was, and what kind its newest
 * session was. Only whole days count, never the order in which the child happened to finish the
 * lessons of one day, and extra practice is not a turn: doing English first every day, or practising
 * one subject more, cannot tilt the turns.
 */
function servedOf(sessions: SessionResult[], day: DayKey): Map<string, Served> {
  const out = new Map<string, Served>();
  const window = LEARNING_CONFIG.plan.fairDays;
  for (const s of sessions) {
    const prev = out.get(s.packId);
    const d = isPractice(s) ? null : sessionDay(s);
    const recent = !!d && isDayKey(day) && diffDays(d, day) <= window;
    out.set(s.packId, {
      count: (prev?.count ?? 0) + (recent ? 1 : 0),
      lastDay: d && (!prev?.lastDay || d > prev.lastDay) ? d : prev?.lastDay ?? null,
      mode: s.mode,
      score: isPractice(s) ? prev?.score ?? 0 : s.total > 0 ? s.firstTry / s.total : 0,
    });
  }
  return out;
}

/**
 * True when the kept history shows no "Aprende" (a 'learn' session, any pack) for `within` days or
 * more. A history too short to tell (or without days) says false.
 */
function learnOverdue(sessions: SessionResult[], day: DayKey, within: number): boolean {
  if (!isDayKey(day)) return false;
  let lastLearn: DayKey | null = null, oldest: DayKey | null = null;
  for (const s of sessions) {
    const d = sessionDay(s);
    if (!d) continue;
    if (!oldest || d < oldest) oldest = d;
    if (s.mode === 'learn' && (!lastLearn || d > lastLearn)) lastLearn = d;
  }
  const from = lastLearn ?? oldest;
  return !!from && diffDays(from, day) >= within;
}

/** A day count that grows by one each calendar day (for the fallback rotation between packs). */
function dayNumber(day: DayKey): number {
  return isDayKey(day) ? diffDays('2000-01-01', day) : 0;
}

/**
 * New material keeps coming. While the pack still has unseen items, the skill with new items (the
 * one being opened, else the first opened skill with unseen items, in pack order) is moved to the
 * front so it leads the pack's first target today, in 'learn' mode, when the pack's last finished
 * lesson was not a 'learn' one (a review, a practice, or none kept) and at most
 * `plan.newLeadMaxDueLessons` lessons' worth of its items are due. `force` skips both conditions
 * (the child had no "Aprende" for `plan.learnWithinDays` days, or `plan.learnWithinDaysBusy` with a
 * big pile of reviews).
 */
function promoteNew(pp: PackPlan, served: Served | undefined, questions: number, force: boolean): boolean {
  if (!force) {
    // school review (`pace: 'repaso'`): a new skill every lesson while one is left to open,
    // whatever the last lesson was and whatever is due (its reviews lead once all are open)
    // the book the class is on (`pace: 'clase'`): one lesson to learn, one to practise, whatever is due
    const opening = pp.ranked.some(s => s.tier === 1 || s.tier === 2);
    const quick = isRepaso(pp.pack) && opening;
    if (!quick) {
      if (served?.mode === 'learn') return false;
      // the backlog as it was this morning, so a lesson finished today cannot turn the pack's next one into an "Aprende"
      const due = pp.stats.reduce((a, s) => a + s.dueStart, 0);
      if (due > LEARNING_CONFIG.plan.newLeadMaxDueLessons * questions && !(pp.pack.pace === 'clase' && opening)) return false;
    }
  }
  // (school work: of the opened skills with exercises left, the least practised this morning)
  const least = (s: SkillStat) => (isSchool(pp.pack) ? s.seenMorning : 0);
  const lead = pp.ranked.find(s => s.tier === 1 || s.tier === 2)
    ?? pp.ranked.filter(s => s.fresh > 0).sort((a, b) => least(a) - least(b) || a.index - b.index)[0];
  if (!lead) return false;
  pp.ranked.splice(pp.ranked.indexOf(lead), 1);
  pp.ranked.unshift(lead);
  pp.promoted = lead.ref;
  if (isRepaso(pp.pack) && (served?.score ?? 0) >= LEARNING_CONFIG.plan.twoSkillsFrom) pp.second = secondToOpen(pp, lead, questions);
  return true;
}

/** The next skill of the unit that is not opened either, when one lesson has room to open both. */
function secondToOpen(pp: PackPlan, lead: SkillStat, questions: number): SkillStat | undefined {
  const closed = (s: SkillStat) => s.fresh > 0 && s.seen < Math.min(s.total, openAfterOf(pp.pack));
  if (!closed(lead)) return undefined;
  const next = pp.stats.find(s => s.index > lead.index && s.unitId === lead.unitId && closed(s));
  return next && pp.toOpen(lead.ref) + pp.toOpen(next.ref) <= questions ? next : undefined;
}

export function nextTarget(pp: PackPlan, questions: number): StudyTarget | null {
  const cands = pp.ranked.filter(s => !pp.used.has(s.ref));
  if (!cands.length) return null;
  const top = cands[0];
  const leads = pp.promoted === top.ref;
  const skills: SkillStat[] = leads && pp.second ? [top, pp.second] : [top];
  // the reviews of an "Aprende" come from any unit, whatever has waited the longest; a "Repasa" is one unit.
  // First the ones with questions that fit in what the leading skill leaves (a text is asked whole)
  // (the book the class is on: the lesson after an "Aprende" practises it, the next skill waits for its own)
  const alone = pp.pack.pace === 'clase' && !leads && top.seen > 0;
  const others = cands.slice(1).filter(s => s.unitId === top.unitId && (top.tier === 4) === (s.tier === 4) && !(alone && s.tier === 2));
  const waiting = leads ? cands.slice(1).filter(s => s.due > 0 && s.loose > 0) : [];
  for (const s of new Set([...waiting, ...others.filter(x => x.loose > 0), ...others])) {
    if (skills.length >= LEARNING_CONFIG.plan.maxSkillsPerTarget) break;
    skills.push(s);
  }
  skills.sort((a, b) => a.index - b.index);
  for (const s of skills) pp.used.add(s.ref);
  const brandNew = leads ? top : skills.find(s => s.tier === 2 && s.seen === 0);
  const mode: StudyMode = brandNew ? 'learn' : 'review';
  const name = brandNew ? brandNew.title : skills.length === 1 ? top.title : top.unitTitle;
  return {
    subject: pp.pack.subject,
    packId: pp.pack.id,
    skills: skills.map(s => s.ref),
    mode,
    questions,
    title: `${mode === 'learn' ? 'Aprende' : 'Repasa'}: ${name}`,
    subtitle: pp.pack.title,
  };
}

/**
 * A lesson already planned today that the caller keeps as it is (see `planStudyTargets`). `extra`: a "Refuerzo" of
 * today (boost.ts), which is on top of the plan: it takes no turn, only its skills count as used.
 */
export type TakenTarget = Pick<StudyTarget, 'packId' | 'skills' | 'mode'> & { extra?: boolean };

/** How often each item was answered in the finished sessions of `day`, practice included (for the pile of reviews as it was that morning). */
export function answeredOn(learning: LearningState | undefined, day: DayKey): Map<ItemKey, number> {
  const out = new Map<ItemKey, number>();
  for (const t of sessionsOf(learning)) {
    if (sessionDay(t) !== day) continue;
    const keys = new Set((Array.isArray(t.answers) ? t.answers : []).map(a => a?.key).filter((k): k is string => typeof k === 'string'));
    for (const k of keys) out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

/**
 * `count` NEW targets for `day`. `taken`: lessons of today that already exist and stay as they are
 * (the open study quests, and finished ones the history does not show, e.g. passed by a parent).
 * Like today's finished sessions they take back their pack's turns (after those sessions, in the
 * order given) and their skills count as used; a taken "Aprende" is today's "Aprende" for its pack.
 */
export function planStudyTargets(
  lib: Library, profile: Profile, day: DayKey, rng: Rng, count: number, taken: readonly TakenTarget[] = [],
): StudyTarget[] {
  const want = clampInt(count, 0, 50, 0);
  if (want <= 0) return [];
  const valid = (Array.isArray(taken) ? taken : []).filter(t => !!t && typeof t === 'object' && typeof t.packId === 'string');
  const kept = valid.filter(t => !t.extra);
  const extras = valid.filter(t => t.extra);
  const keptLearn = new Set(kept.filter(t => t.mode === 'learn').map(t => t.packId));
  const opening = new Set([...keptLearn, ...extras.filter(t => t.mode === 'learn').map(t => t.packId)]);
  const sel = profile?.study?.packs;
  if (!sel || typeof sel !== 'object') return [];
  const questions = clampInt(profile.study.questionsPerSession, LEARNING_CONFIG.plan.minQuestions, LEARNING_CONFIG.plan.maxQuestions, LEARNING_CONFIG.plan.defaultQuestions);
  const items = itemsOf(profile.learning);
  // Turns and the "Aprende" rules read only lessons of earlier days, so the morning plan and a
  // re-plan later the same day (a parent adds a lesson after one is finished) see the same history.
  // Today's finished lessons instead take back the turns they were planned in (see `deal`).
  const all = sessionsOf(profile.learning);
  const sessions = all.filter(s => { const d = sessionDay(s); return !d || d < day; });
  const allToday = all.filter(s => sessionDay(s) === day);
  // only planned lessons take turns back; extra practice is on top of the plan
  const todays = allToday.filter(s => !isPractice(s));
  const learnedPacks = new Set(todays.filter(s => s.mode === 'learn').map(s => s.packId));
  const served = servedOf(sessions, day);
  const answeredToday = answeredOn(profile.learning, day);

  const plans: PackPlan[] = [];
  for (const pack of lib.packs()) {
    const units = chosenUnits(pack, sel);
    if (!units) continue;
    // it waits for the pack before it (as that one was this morning: finished today, this one begins tomorrow)
    if (packWaitsFor(lib, profile, pack.id, { answeredToday, opening })) continue;
    const stats = skillStats(lib, pack, units, items, day, answeredToday);
    // A taken "Aprende" is today's "Aprende" for its pack. Answers given in it before it is finished
    // are in no stored session, so the frontier above may already point at the skill after it: that
    // one was not on offer this morning and waits for tomorrow.
    if (keptLearn.has(pack.id)) {
      const mine = new Set(kept.filter(t => t.packId === pack.id).flatMap(t => (Array.isArray(t.skills) ? t.skills : [])));
      for (const s of stats) if (s.tier === 2 && !mine.has(s.ref)) s.tier = -1;
    }
    // a "Refuerzo" of today (extra) opens a skill too: the brand-new one after it also waits for tomorrow. Only after
    // the skill it opens: the ones it brings along for review come from anywhere and hold nothing back
    const opens = extras.filter(t => t.packId === pack.id && t.mode === 'learn').flatMap(t => t.skills);
    const ahead = stats.filter(s => opens.includes(s.ref) && s.seenMorning < Math.min(s.total, openAfterOf(pack))).map(s => s.ref);
    if (ahead.length) for (const s of stats) if (s.tier === 2 && !ahead.includes(s.ref) && stats.some(x => x.index < s.index && ahead.includes(x.ref))) s.tier = -1;
    const ranked = rankStats(stats);
    if (!ranked.length) continue;
    const pp: PackPlan = { pack, stats, ranked, used: new Set(), toOpen: ref => costToOpen(lib, ref, items, openAfterOf(pack), day) };
    // a pack whose "Aprende" was finished today is not promoted again; otherwise the promotion is
    // decided again from the same history and this morning's backlog, so it is the morning's one
    // even when the child finished the pack's later lesson first
    if (!learnedPacks.has(pack.id) && !keptLearn.has(pack.id)) promoteNew(pp, served.get(pack.id), questions, false);
    plans.push(pp);
  }
  if (!plans.length) return [];

  // fair turns: the pack with the fewest lessons in the last `plan.fairDays` days goes first (a pack
  // with none comes before all), then the one whose last lesson is the oldest; a resting pack (all
  // seen, nothing due) after the packs with work; ties rotate with the day number. Then subjects are
  // spread within each cycle. The lessons of a pack that another one of the plan waited for (`after`)
  // count `plan.nextPackTurns` times: the book that comes next leads, the one before it stays alive.
  const turn = dayNumber(day);
  const n = plans.length;
  const rot = new Map(plans.map((p, i) => [p, (((i - turn) % n) + n) % n]));
  const resting = (p: PackPlan) => (p.ranked[0].tier === 4 ? 1 : 0);
  const lastDay = (p: PackPlan) => served.get(p.pack.id)?.lastDay ?? '';
  const followed = new Set(plans.map(p => p.pack.after).filter((x): x is string => !!x));
  const count7 = (p: PackPlan) => (served.get(p.pack.id)?.count ?? 0) * (followed.has(p.pack.id) ? LEARNING_CONFIG.plan.nextPackTurns : 1);
  const sorted = plans.slice().sort((a, b) =>
    resting(a) - resting(b)
    || count7(a) - count7(b)
    || (lastDay(a) < lastDay(b) ? -1 : lastDay(a) > lastDay(b) ? 1 : 0)
    || rot.get(a)! - rot.get(b)!);
  const order: PackPlan[] = [];
  const rest = sorted.slice();
  let cycle = new Set<string>();
  while (rest.length) {
    let i = rest.findIndex(p => !cycle.has(p.pack.subject));
    if (i < 0) { cycle = new Set(); i = 0; }
    const [p] = rest.splice(i, 1);
    cycle.add(p.pack.subject);
    order.push(p);
  }

  // A lesson finished today takes back its pack's next turn (the one it filled in the morning
  // plan): its skills count as used today and nothing is dealt in that turn. The lessons the caller
  // keeps (`taken`: the ones still open) do the same, after the finished ones. So a re-plan later
  // the same day deals only added lessons, in the turns that come after the lessons of this
  // morning. Extra practice takes no turn.
  const deal = (): StudyTarget[] => {
    const out: StudyTarget[] = [];
    const finished = new Map<string, { skills: unknown }[]>();
    for (const s of [...todays, ...kept]) finished.set(s.packId, [...(finished.get(s.packId) ?? []), s]);
    for (const pp of order) pp.used = new Set(extras.flatMap(t => (Array.isArray(t.skills) ? t.skills : [])));
    for (let round = 0; out.length < want; round++) {
      let any = false;
      for (const pp of order) {
        if (out.length >= want) break;
        const f = finished.get(pp.pack.id)?.shift();
        if (f) {
          for (const ref of Array.isArray(f.skills) ? f.skills : []) pp.used.add(ref);
          any = true;
          continue;
        }
        const t = nextTarget(pp, questions);
        if (t) { out.push(t); any = true; }
      }
      if (!any) break;
    }
    return out;
  };
  const out = deal();
  // never a stretch of days with reviews only while something is new: no "Aprende" for
  // plan.learnWithinDays days and none planned today → the first pack (in today's order) that has
  // unseen items leads with them, whatever its backlog. With a big pile of reviews waiting (more
  // than plan.busyDueLessons lessons' worth this morning, all packs together) the child is still
  // catching up, so the wait is plan.learnWithinDaysBusy days: one new thing a week, not two.
  const P = LEARNING_CONFIG.plan;
  const pile = plans.reduce((a, p) => a + p.stats.reduce((b, st) => b + st.dueStart, 0), 0);
  const within = pile > P.busyDueLessons * questions ? P.learnWithinDaysBusy : P.learnWithinDays;
  // (an "Aprende" finished today, in any pack, already kept the rule: nothing is forced again)
  if (!out.some(t => t.mode === 'learn') && !learnedPacks.size && !keptLearn.size && learnOverdue(sessions, day, within)) {
    const dealt = new Set(out.map(t => t.packId));
    const pp = order.find(p => dealt.has(p.pack.id) && p.promoted === undefined && promoteNew(p, served.get(p.pack.id), questions, true));
    if (pp) return deal();
  }
  return out;
}
