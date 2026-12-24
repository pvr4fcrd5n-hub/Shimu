/**
 * Zona de papás → Estudio: the plain words of the page (pure, no DOM, unit-tested in
 * tests/ui/parent_study.test.ts). Subjects and levels in words a parent reads at a glance, the
 * switches' rules (at least one subject while there are lessons) and the report per subject:
 * what was practised, how it is going, what comes next. Never a word that judges the child.
 */
import type { ParentReport, SkillProgress } from '../../../core/learning/api';
import type { ChatsInfo, LibraryInfo } from '../../../core/selectors';
import type { PackId, ProfileStage, SubjectId } from '../../../core/types';

export const SUBJECT_NAME: Record<SubjectId, string> = {
  mate: 'Matemáticas',
  espanol: 'Español',
  ingles: 'Inglés',
  ciencias: 'Ciencias',
  otros: 'Otros temas',
};
export const subjectName = (s: SubjectId | string | undefined): string =>
  (s && Object.prototype.hasOwnProperty.call(SUBJECT_NAME, s) ? SUBJECT_NAME[s as SubjectId] : 'Otros temas');

/** "Para peques (7 a 9)" / "Para grandes (10 o más)" / "Para todos". */
export function audienceText(a: ProfileStage | 'all' | undefined): string {
  if (a === 'peque') return 'Para peques (7 a 9)';
  if (a === 'grande') return 'Para grandes (10 o más)';
  return 'Para todos';
}

/** Does the pack fit a player of this play style? */
export const fitsStage = (a: ProfileStage | 'all' | undefined, stage: ProfileStage): boolean => !a || a === 'all' || a === stage;

/**
 * The subjects list: packs that fit the player's play style first (no label), then the others grouped
 * under "Para grandes (10 o más)" and the like, in the index order.
 */
export function groupPacks<P extends { audience?: ProfileStage | 'all' }>(packs: P[], stage: ProfileStage): { label: string; packs: P[] }[] {
  const out: { label: string; packs: P[] }[] = [];
  const fit = packs.filter(p => fitsStage(p.audience, stage));
  if (fit.length) out.push({ label: '', packs: fit });
  const other = new Map<string, P[]>();
  for (const p of packs) {
    if (fitsStage(p.audience, stage)) continue;
    const label = audienceText(p.audience);
    other.set(label, [...(other.get(label) ?? []), p]);
  }
  for (const [label, list] of other) out.push({ label, packs: list });
  return out;
}

/** One plan entry is on: every unit, or at least one. */
export const packOn = (sel: 'all' | string[] | undefined): boolean => sel === 'all' || (Array.isArray(sel) && sel.length > 0);

/** How many packs the plan has on (only packs that exist, when `known` is given). */
export function packsOnCount(plan: Record<PackId, 'all' | string[]>, known?: PackId[]): number {
  const ids = known ?? Object.keys(plan);
  return ids.filter(id => packOn(plan[id])).length;
}

/**
 * May this pack be switched off? Not when it is the last one on while the player still has lessons
 * every day (there would be lessons with nothing to study). With 0 lessons a day, anything goes.
 */
export function canSwitchOff(plan: Record<PackId, 'all' | string[]>, known: PackId[], id: PackId, sessionsPerDay: number): boolean {
  if (!packOn(plan[id])) return true;
  return sessionsPerDay <= 0 || packsOnCount(plan, known) > 1;
}

export const lessonsText = (n: number): string => (n <= 0 ? 'Ninguna' : n === 1 ? '1 lección' : `${n} lecciones`);
export const questionsText = (n: number): string => (n === 1 ? '1 pregunta' : `${n} preguntas`);

/** A short line under "Lecciones por día". */
export function perDayHint(n: number): string {
  if (n <= 0) return 'Con 0 no salen lecciones en «Mi día».';
  return 'Salen en «Mi día» como misiones de estudio.';
}

/**
 * "Hoy: 2 lecciones en «Mi día»." When the planner found fewer than the plan asks, say so kindly but
 * without claiming a reason the page cannot know (new topics open little by little; with a single
 * subject on there may simply be less to plan). `extra`: the subject of each "Refuerzo" of today ("3 lecciones + 2 de inglés").
 */
export function todayLine(today: number, perDay: number, subjectsOn = 2, extra: readonly SubjectId[] = []): string {
  const base = `Hoy: ${today <= 0 ? 'ninguna lección' : lessonsText(today).toLowerCase()}${extraText(extra)} en «Mi día».`;
  if (today >= perDay) return base;
  const more = subjectsOn <= 1 ? ' Con otra materia encendida puede haber más.' : '';
  return `${base} Al principio puede haber menos: los temas nuevos se abren poco a poco.${more}`;
}

/** The chips of "Refuerzo": none, or a subject. */
export const boostChip = (s: SubjectId | 'none'): string => (s === 'none' ? 'Ninguna' : subjectName(s));
const inText = (s: SubjectId): string => (s === 'otros' ? 'otros temas' : subjectName(s).toLowerCase());
const extraText = (list: readonly SubjectId[]): string => [...new Set(list)].map(s => ` + ${list.filter(x => x === s).length} de ${inText(s)}`).join('');
/** What the lessons more a day are for, under their number. */
export const boostMeaning = (n: 1 | 2): string => (n === 2 ? 'Una enseña algo nuevo y la otra repasa lo que ya vio.' : 'Repasa lo que ya vio. Si queda poco por repasar, avanza.');
/** What the plan gives a day, for a player who has not opened today yet: "Cada día: 3 lecciones + 2 de inglés." */
export const everyDayLine = (perDay: number, extra: readonly SubjectId[]): string => `Cada día: ${lessonsText(perDay).toLowerCase()}${extraText(extra)}.`;
/** The toast after choosing (`n` lessons more a day). `today`: a lesson of it is already in Mi día (not when today's was done, or that subject has nothing more for today). */
export function boostToast(name: string, s: SubjectId | 'none', n: number, today: boolean): string {
  if (s === 'none' || n < 1) return `${name}: sin refuerzo`;
  return `${name}: ${n === 1 ? '1 lección más' : `${n} lecciones más`} de ${inText(s)} ${today ? 'al día' : 'desde mañana'}`;
}

/** The family cap note: the number asked for and the cap, never a third number (today has its own line). */
export function capNote(asked: number, cap: number): string {
  return `Pediste ${lessonsText(asked).toLowerCase()}, pero la familia tiene un tope de ${lessonsText(cap).toLowerCase()} al día para todos.`;
}

/** The toast after changing lessons per day (says the cap when it applies, so it never contradicts the stepper). */
export function perDayToast(name: string, n: number, cap: number): string {
  if (n <= 0) return `${name} no tendrá lecciones por ahora`;
  if (n > cap) return `${name}: pediste ${n}; con el tope de la familia serán ${cap}`;
  return `${name}: ${lessonsText(n).toLowerCase()} al día`;
}

/** About one lesson's length: a question takes some 20 to 40 seconds for a young reader. */
export function minutesText(questions: number): string {
  const lo = Math.max(1, Math.round(questions / 3));
  const hi = Math.max(lo + 1, Math.round(questions / 1.5));
  return `Más o menos ${lo} a ${hi} minutos por lección.`;
}

/** A subject that waits for another one (`before` = its title): when its lessons begin, or go on. */
export const waitLine = (before: string, started = false): string => `${started ? 'Sigue' : 'Empieza'} al terminar «${before}»`;
/** The toast after "Empezar ya" (`today`: a lesson of it is already in Mi día) and after "Que espere". */
export const startNowToast = (title: string, today: boolean): string => `${title}: ${today ? 'ya está en «Mi día»' : 'sale en las próximas lecciones'}`;
export const waitToast = (title: string, before: string): string => `${title}: espera a que termine «${before}»`;

/** How a topic is going, in words (pct = mastery 0..1, seen = items met at least once). */
export interface Level { words: string; tone: 'sky' | 'honey' | 'leaf' | 'lilac' }
export function levelOf(pct: number, seen: number): Level {
  if (seen <= 0) return { words: 'Aún no empieza', tone: 'sky' };
  if (pct < 0.25) return { words: 'Recién empieza', tone: 'lilac' };
  if (pct < 0.55) return { words: 'Va aprendiendo', tone: 'honey' };
  if (pct < 0.85) return { words: 'Ya casi lo sabe', tone: 'leaf' };
  return { words: 'Lo sabe muy bien', tone: 'leaf' };
}

type PackReport = ParentReport['packs'][number];

/** What the report says about one subject (a pack). */
export interface SubjectSummary {
  packId: PackId;
  title: string;
  subject: SubjectId;
  /** Any item of the pack met at least once. */
  started: boolean;
  level: Level;
  /** Mastery 0..1 over the skills practised so far (the bar). */
  pct: number;
  /** Titles of the skills practised, most known first (at most `max`). */
  practised: string[];
  /** How many skills were practised in all (practised may be cut). */
  practisedCount: number;
  skillCount: number;
  /** The skill to practise next: one with reviews due today, else the least known started one, else the next new one. */
  next: string | null;
  /** Why it is next: reviews due today, keep practising a started one, or a new one. */
  nextKind: 'due' | 'more' | 'new' | null;
  /** Items with a review due today. */
  due: number;
  /** Title of the subject it waits for: no lesson of this one until that one ends. */
  waits?: string;
}

const skillsOf = (p: PackReport): SkillProgress[] => p.units.flatMap(u => u.skills);

export function summarizePack(p: PackReport, max = 4): SubjectSummary {
  const skills = skillsOf(p);
  const seen = skills.filter(s => s.seen > 0);
  const seenItems = seen.reduce((n, s) => n + s.total, 0);
  const pct = seenItems > 0 ? seen.reduce((n, s) => n + s.pct * s.total, 0) / seenItems : 0;
  const practised = seen.slice().sort((a, b) => b.pct - a.pct || (a.title < b.title ? -1 : 1));
  const due = skills.reduce((n, s) => n + s.due, 0);
  const dueSkill = seen.filter(s => s.due > 0).sort((a, b) => b.due - a.due || a.pct - b.pct)[0];
  const weakest = seen.filter(s => s.pct < 0.85).sort((a, b) => a.pct - b.pct)[0];
  const fresh = skills.find(s => s.seen === 0);
  const pick = dueSkill ?? weakest ?? fresh;
  const next = pick?.title ?? null;
  const nextKind = !pick ? null : pick === dueSkill ? 'due' : pick === weakest ? 'more' : 'new';
  return {
    packId: p.packId, title: p.title, subject: p.subject,
    started: seen.length > 0,
    level: levelOf(pct, seen.length),
    pct,
    practised: practised.slice(0, max).map(s => s.title),
    practisedCount: seen.length,
    skillCount: skills.length,
    next,
    nextKind,
    due,
    ...(p.waits ? { waits: p.waits.title } : {}),
  };
}

/** The label before the next skill ("Hoy toca repasar:", "Seguir practicando:", "Lo nuevo que sigue:"). */
export function nextLabel(kind: SubjectSummary['nextKind']): string {
  if (kind === 'due') return 'Hoy toca repasar:';
  if (kind === 'more') return 'Seguir practicando:';
  return 'Lo nuevo que sigue:';
}

/**
 * The "what comes next" line of a subject card: label and topic, or one short sentence when the
 * topic is the only one practised so far (no repeating "Practicó: X" right above it). null: none.
 */
export function nextLine(s: Pick<SubjectSummary, 'next' | 'nextKind' | 'practised' | 'practisedCount' | 'waits'>): { label: string; text: string } | null {
  if (s.waits) return { label: `${waitLine(s.waits, true)}.`, text: '' };
  if (!s.next) return null;
  const same = s.practisedCount === 1 && s.practised[0] === s.next;
  if (same && s.nextKind === 'more') return { label: 'Sigue practicando ese tema.', text: '' };
  if (same && s.nextKind === 'due') return { label: 'Hoy toca repasar ese tema.', text: '' };
  return { label: nextLabel(s.nextKind), text: `${s.next}.` };
}

/** The whole report in the page's words: started subjects first, then the ones not started yet. */
export interface StudyReportView {
  /** Nothing studied yet at all: the page shows the friendly empty state. */
  empty: boolean;
  subjects: SubjectSummary[];
  /** Titles of subjects in the plan that were not started yet. */
  notStarted: string[];
  /** The ones of these that wait for another subject, a sentence each (they are not in `notStarted`). */
  waiting: string[];
  /** "En los últimos 7 días: 3 lecciones, 12 minutos." (null when none). */
  week: string | null;
  /** Questions to look at together (at most 3 prompts). */
  together: string[];
}

export function reportView(r: ParentReport): StudyReportView {
  const all = r.packs.map(p => summarizePack(p));
  const subjects = all.filter(s => s.started);
  const notStarted = all.filter(s => !s.started && !s.waits).map(s => s.title);
  const waiting = all.filter(s => !s.started && s.waits).map(s => `«${s.title}» empieza al terminar «${s.waits}».`);
  const n = r.sessionsLast7Days, m = r.minutesLast7Days;
  const week = n > 0
    ? `En los últimos 7 días: ${n === 1 ? '1 lección' : `${n} lecciones`}${m > 0 ? `, ${m === 1 ? '1 minuto' : `${m} minutos`}` : ''}.`
    : null;
  const together = r.trouble.map(t => t.prompt).filter(t => typeof t === 'string' && t.trim()).slice(0, 3);
  return { empty: subjects.length === 0 && r.recent.length === 0, subjects, notStarted, waiting, week, together };
}

/** The stories of the Biblioteca Mágica in one line: how many, how the questions went, the last one read. */
export function booksLine(b: LibraryInfo): string {
  const read = b.shelves.flatMap(s => s.stories).filter(s => s.times > 0);
  const times = read.reduce((n, s) => n + s.times, 0), right = read.reduce((n, s) => n + s.right, 0), of = read.reduce((n, s) => n + s.of, 0);
  const last = [...read].sort((x, y) => (y.last ?? '').localeCompare(x.last ?? ''))[0];
  return [
    `Biblioteca: ${b.read} de ${b.total} cuentos leídos${times > b.read ? ` (${times} lecturas)` : ''}.`,
    of ? `En las preguntas, ${right} de ${of} bien.` : '',
    last ? `El más reciente: «${last.title}».` : '',
  ].filter(Boolean).join(' ');
}

/** The chats in English in one line: the stamps of the passport. */
export const chatsLine = (c: Pick<ChatsInfo, 'stamps' | 'list'>): string => `Pláticas en inglés: ${c.stamps} de ${c.list.length} ${c.list.length === 1 ? 'sello' : 'sellos'}.`;
