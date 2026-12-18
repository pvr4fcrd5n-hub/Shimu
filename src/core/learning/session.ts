/**
 * Session building (buildSession) and the daily study plan (planStudyTargets).
 * Rules: docs/LEARNING.md §2-3. Deterministic for the same (profile, day, rng seed).
 */
import type {
  ContentPack, DayKey, ItemMastery, LearningState, Passage, Profile, Question, SessionItem, SessionPlan, StudyMode, TeachCard,
} from '../types';
import type { Rng } from '../ctx';
import type { ItemKey, SkillRef, StudyTarget } from './api';
import type { Library } from './library';
import { LEARNING_CONFIG } from './config';
import { isDue, isNew, masteryLevel } from './srs';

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
  /** A passage group cut to fit the session (only groups larger than the session are cut). */
  cut?: boolean;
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
        g = { keys: [], skill: ref, passage, order: e.order, status: 'new', day: '9999-12-31', newCount: 0 };
        groups.push(g);
        if (passage) byPassage.set(passage, g);
      }
      g.keys.push(key);
    }
  }
  for (const g of groups) {
    g.keys.sort((a, b) => (lib.item(a)?.order ?? 0) - (lib.item(b)?.order ?? 0));
    let anyDue = false, allNew = true, dueDay = '9999-12-31', nextDay = '9999-12-31';
    for (const k of g.keys) {
      const m = items[k];
      if (isNew(m)) { g.newCount++; continue; }
      allNew = false;
      if (isDue(m, day)) { anyDue = true; if (m!.due < dueDay) dueDay = m!.due; }
      else if (m!.due < nextDay) nextDay = m!.due;
    }
    g.status = anyDue ? 'due' : allNew ? 'new' : 'progress';
    g.day = anyDue ? dueDay : nextDay;
  }
  return groups;
}

/** Shuffle (for fair tie-breaks), then stable-sort. */
function sortWithTies<T>(arr: T[], rng: Rng, cmp: (a: T, b: T) => number): T[] {
  return rng.shuffle(arr).map((v, i) => [v, i] as const).sort((a, b) => cmp(a[0], b[0]) || a[1] - b[1]).map(x => x[0]);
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

/** Status, day and newCount of a group, from its keys. */
function statusOf(g: Group, items: Record<string, ItemMastery>, day: DayKey): Group {
  let anyDue = false, allNew = true, dueDay = '9999-12-31', nextDay = '9999-12-31', newCount = 0;
  for (const k of g.keys) {
    const m = items[k];
    if (isNew(m)) { newCount++; continue; }
    allNew = false;
    if (isDue(m, day)) { anyDue = true; if (m!.due < dueDay) dueDay = m!.due; }
    else if (m!.due < nextDay) nextDay = m!.due;
  }
  return { ...g, newCount, status: anyDue ? 'due' : allNew ? 'new' : 'progress', day: anyDue ? dueDay : nextDay };
}

/**
 * Cut a group that is larger than the session to `n` questions. Learn/review: the most needed
 * first (due, oldest first; then new, in pack order; then the rest, soonest due first), so the
 * questions left out today come first another day. Exam (`rng` given): a random sample.
 */
function cutGroup(lib: Library, g: Group, n: number, items: Record<string, ItemMastery>, day: DayKey, rng: Rng | null): Group {
  const order = (k: ItemKey) => lib.item(k)?.order ?? 0;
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

export interface SessionTargetInput { packId: string; skills: SkillRef[]; mode: StudyMode; questions: number }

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
    const due = sortWithTies(pool.filter(g => g.status === 'due'), rng, (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    // groups that bring new questions, in pack order: brand-new ones and passages already begun
    // (a cut passage keeps its left-out questions here, so they come first another day)
    const bringsNew = (g: Group) => g.status === 'new' || (g.status === 'progress' && g.newCount > 0);
    // a skill that is not opened yet (plan.openAfter) comes before the left-over new items of the
    // long skills before it, so the skill being learned is never crowded out by them
    const openAfter = LEARNING_CONFIG.plan.openAfter;
    const opened = new Map<SkillRef, number>();
    for (const ref of refs) {
      const keys = lib.itemKeys(ref);
      let seen = 0;
      for (const k of keys) if (!isNew(items[k])) seen++;
      opened.set(ref, seen >= Math.min(keys.length, openAfter) ? 1 : 0);
    }
    const fresh = pool.filter(bringsNew).sort((a, b) => ((opened.get(a.skill) ?? 0) - (opened.get(b.skill) ?? 0)) || a.order - b.order);
    const progress = sortWithTies(pool.filter(g => g.status === 'progress' && !bringsNew(g)), rng, (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    const cap = profile?.stage === 'grande' ? LEARNING_CONFIG.session.maxNewPerSessionGrande : LEARNING_CONFIG.session.maxNewPerSession;
    // 'learn': keep room for the new skill so due reviews cannot crowd it out
    let reserve = 0;
    if (mode === 'learn' && fresh.length) {
      const share = Math.min(cap, Math.ceil(n * LEARNING_CONFIG.session.learnNewShare));
      reserve = Math.min(n, Math.max(share, fresh[0].keys.length));
    } else if (fresh.length && !opened.get(fresh[0].skill)) {
      // 'review' with a skill still being opened: a few places stay free for its new items
      reserve = Math.min(n, cap, Math.ceil(n * LEARNING_CONFIG.session.reviewNewShare));
    }
    const dueLeft: Group[] = [];
    for (const g of due) { if (count + g.keys.length <= n - reserve) take(g); else dueLeft.push(g); }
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
    // questions about one passage are asked in pack order
    for (const k of g.keys.slice().sort((a, b) => (lib.item(a)?.order ?? 0) - (lib.item(b)?.order ?? 0))) {
      const qn = lib.question(k, rng);
      if (!qn) continue;
      if (mode === 'exam') delete qn.hint;
      questions.push(qn);
      keys.push(k);
    }
    if (questions.length) units.push({ keys, skill: lib.item(keys[0])?.ref ?? g.skill, questions, type: questions[0].type });
  }
  const ordered = interleave(mode === 'exam' ? rng.shuffle(units) : units);
  const planItems: SessionItem[] = [];
  for (const u of ordered) {
    u.questions.forEach((question, i) => {
      const key = u.keys[i];
      planItems.push({ key, skill: lib.item(key)?.ref ?? u.skill, question, review: !isNew(items[key]) });
    });
  }

  // teach cards: skills never taught that bring new items in this session
  const teach: TeachCard[] = [];
  if (mode !== 'exam') {
    for (const ref of teachSkillsFor(lib, learning, refs, planItems)) teach.push(...clone(lib.skill(ref)!.skill.teach ?? []));
  }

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
    items: planItems,
    promptLang: pack.promptLang,
    targetLang: pack.targetLang,
    ...(passages.length ? { passages } : {}),
  };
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

interface SkillStat {
  ref: SkillRef;
  unitId: string;
  unitTitle: string;
  title: string;
  index: number;
  total: number;
  seen: number;
  fresh: number;
  due: number;
  oldestDue: DayKey;
  nextDue: DayKey;
  /** Sum of mastery levels (for "least mastered first"). */
  level: number;
  /** 0 due (enough to lead), 1 in progress, 2 next new skill, 3 a few due, 4 resting (all seen, none due), -1 not offered. */
  tier: number;
}

function skillStats(lib: Library, pack: ContentPack, units: 'all' | string[], items: Record<string, ItemMastery>, day: DayKey): SkillStat[] {
  const stats: SkillStat[] = [];
  let index = 0;
  for (const unit of pack.units) {
    if (units !== 'all' && !units.includes(unit.id)) continue;
    for (const skill of unit.skills) {
      const ref = `${pack.id}/${unit.id}/${skill.id}`;
      const s: SkillStat = {
        ref, unitId: unit.id, unitTitle: unit.title, title: skill.title, index: index++, total: 0, seen: 0, fresh: 0, due: 0,
        oldestDue: '9999-12-31', nextDue: '9999-12-31', level: 0, tier: -1,
      };
      for (const k of lib.itemKeys(ref)) {
        const m = items[k];
        s.total++;
        if (isNew(m)) { s.fresh++; continue; }
        s.seen++;
        s.level += masteryLevel(m);
        if (isDue(m, day)) { s.due++; if (m!.due < s.oldestDue) s.oldestDue = m!.due; }
        else if (m!.due < s.nextDue) s.nextDue = m!.due;
      }
      stats.push(s);
    }
  }
  // the frontier: the first skill, in pack order, that is not opened yet (see plan.openAfter)
  const openAfter = LEARNING_CONFIG.plan.openAfter;
  const nextNew = stats.find(s => s.fresh > 0 && s.seen < Math.min(s.total, openAfter));
  const lead = LEARNING_CONFIG.plan.minDueToLead;
  for (const s of stats) {
    if (s.due >= lead || (s.due > 0 && !nextNew)) s.tier = 0;
    else if (s === nextNew) s.tier = s.seen > 0 ? 1 : 2;
    else if (s.due > 0) s.tier = 3;
    else if (s.seen > 0 && s.fresh > 0) s.tier = 3.5; // opened, nothing due today, more of it to discover
    else if (s.seen > 0) s.tier = 4;
  }
  return stats;
}

function rankStats(stats: SkillStat[]): SkillStat[] {
  return stats.filter(s => s.tier >= 0).sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.tier === 0 || a.tier === 3) return b.due - a.due || (a.oldestDue < b.oldestDue ? -1 : a.oldestDue > b.oldestDue ? 1 : 0) || a.index - b.index;
    if (a.tier === 4) return (a.nextDue < b.nextDue ? -1 : a.nextDue > b.nextDue ? 1 : 0) || a.index - b.index;
    return a.index - b.index;
  });
}

interface PackPlan { pack: ContentPack; ranked: SkillStat[]; used: Set<SkillRef> }

function nextTarget(pp: PackPlan, questions: number): StudyTarget | null {
  const cands = pp.ranked.filter(s => !pp.used.has(s.ref));
  if (!cands.length) return null;
  const top = cands[0];
  const skills: SkillStat[] = [top];
  for (const s of cands.slice(1)) {
    if (skills.length >= LEARNING_CONFIG.plan.maxSkillsPerTarget) break;
    if (s.unitId !== top.unitId) continue;
    if ((top.tier === 4) !== (s.tier === 4)) continue;
    skills.push(s);
  }
  skills.sort((a, b) => a.index - b.index);
  for (const s of skills) pp.used.add(s.ref);
  const brandNew = skills.find(s => s.tier === 2 && s.seen === 0);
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

export function planStudyTargets(lib: Library, profile: Profile, day: DayKey, rng: Rng, count: number): StudyTarget[] {
  const want = clampInt(count, 0, 50, 0);
  if (want <= 0) return [];
  const sel = profile?.study?.packs;
  if (!sel || typeof sel !== 'object') return [];
  const questions = clampInt(profile.study.questionsPerSession, LEARNING_CONFIG.plan.minQuestions, LEARNING_CONFIG.plan.maxQuestions, LEARNING_CONFIG.plan.defaultQuestions);
  const items = itemsOf(profile.learning);

  const plans: PackPlan[] = [];
  for (const pack of lib.packs()) {
    if (!Object.prototype.hasOwnProperty.call(sel, pack.id)) continue;
    const raw = sel[pack.id];
    let units: 'all' | string[];
    if (raw === 'all') units = 'all';
    else if (Array.isArray(raw)) {
      units = raw.filter(u => pack.units.some(x => x.id === u));
      if (!units.length) continue; // [] = turned off; unknown units only = nothing to do
    } else continue;
    const ranked = rankStats(skillStats(lib, pack, units, items, day));
    if (ranked.length) plans.push({ pack, ranked, used: new Set() });
  }
  if (!plans.length) return [];

  // packs with due reviews first (ties in random order), then spread subjects within each cycle
  const sorted = sortWithTies(plans, rng, (a, b) => a.ranked[0].tier - b.ranked[0].tier);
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

  const out: StudyTarget[] = [];
  for (let round = 0; out.length < want; round++) {
    let any = false;
    for (const pp of order) {
      if (out.length >= want) break;
      const t = nextTarget(pp, questions);
      if (t) { out.push(t); any = true; }
    }
    if (!any) break;
  }
  return out;
}
