/**
 * Zona de papás → Estudio: the page's pure words and rules (src/ui/screens/parent/studyText.ts),
 * with hand-made reports and one real report from the learning engine and the shipped packs.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import { createLearning, type ParentReport, type SkillProgress } from '../../src/core/learning';
import * as sel from '../../src/core/selectors';
import {
  audienceText, booksLine, canSwitchOff, chatsLine, fitsStage, lessonsText, levelOf, minutesText, packOn, packsOnCount, perDayHint, questionsText,
  reportView, subjectName, summarizePack, todayLine, groupPacks, nextLabel, nextLine, capNote, perDayToast,
} from '../../src/ui/screens/parent/studyText';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks } from '../learning/fixtures';

const skill = (title: string, o: Partial<SkillProgress> = {}): SkillProgress =>
  ({ ref: `p/u/${title}`, title, total: 10, byLevel: [10, 0, 0, 0], pct: 0, due: 0, seen: 0, ...o });
const pack = (skills: SkillProgress[], o: Partial<ParentReport['packs'][number]> = {}): ParentReport['packs'][number] =>
  ({ packId: 'mate-tablas', title: 'Las tablas de multiplicar', subject: 'mate', pct: 0, units: [{ id: 'u', title: 'U', pct: 0, skills }], ...o });
const report = (o: Partial<ParentReport> = {}): ParentReport => ({ packs: [], trouble: [], recent: [], minutesLast7Days: 0, sessionsLast7Days: 0, ...o });

describe('labels', () => {
  it('subjects and audiences in plain Spanish, never an id', () => {
    expect(subjectName('mate')).toBe('Matemáticas');
    expect(subjectName('espanol')).toBe('Español');
    expect(subjectName('ingles')).toBe('Inglés');
    expect(subjectName('ciencias')).toBe('Ciencias');
    expect(subjectName('otros')).toBe('Otros temas');
    expect(subjectName('constructor')).toBe('Otros temas');
    expect(subjectName(undefined)).toBe('Otros temas');
    expect(audienceText('peque')).toBe('Para peques (7 a 9)');
    expect(audienceText('grande')).toBe('Para grandes (10 o más)');
    expect(audienceText('all')).toBe('Para todos');
    expect(audienceText(undefined)).toBe('Para todos');
  });
  it('counts in words', () => {
    expect(lessonsText(0)).toBe('Ninguna');
    expect(lessonsText(1)).toBe('1 lección');
    expect(lessonsText(3)).toBe('3 lecciones');
    expect(questionsText(1)).toBe('1 pregunta');
    expect(questionsText(8)).toBe('8 preguntas');
    expect(perDayHint(0)).toMatch(/Con 0 no salen lecciones/);
    expect(perDayHint(2)).toMatch(/Mi día/);
    expect(todayLine(2, 2)).toBe('Hoy: 2 lecciones en «Mi día».');
    expect(todayLine(1, 3)).toMatch(/^Hoy: 1 lección en «Mi día»\. Al principio puede haber menos/);
    expect(todayLine(1, 3)).not.toMatch(/otra materia/);
    expect(todayLine(1, 2, 1)).toMatch(/Con otra materia encendida puede haber más\.$/);
    expect(todayLine(2, 2, 1)).toBe('Hoy: 2 lecciones en «Mi día».');
    // over the family cap: the note says asked and cap only; the toast never contradicts the stepper
    expect(capNote(5, 3)).toBe('Pediste 5 lecciones, pero la familia tiene un tope de 3 lecciones al día para todos.');
    expect(perDayToast('Luna', 5, 3)).toBe('Luna: pediste 5; con el tope de la familia serán 3');
    expect(perDayToast('Luna', 2, 3)).toBe('Luna: 2 lecciones al día');
    expect(perDayToast('Luna', 0, 3)).toBe('Luna no tendrá lecciones por ahora');
    expect(todayLine(0, 2)).toMatch(/^Hoy: ninguna lección/);
    expect(minutesText(8)).toBe('Más o menos 3 a 5 minutos por lección.');
    expect(minutesText(4)).toMatch(/^Más o menos 1 a \d minutos/);
  });
  it('the subjects list: the ones for the player first, the others under a label', () => {
    const packs = [{ id: 'g1', audience: 'grande' as const }, { id: 'p1', audience: 'peque' as const }, { id: 'a1' }, { id: 'g2', audience: 'grande' as const }];
    expect(groupPacks(packs, 'peque').map(g => [g.label, g.packs.map(p => p.id)])).toEqual([
      ['', ['p1', 'a1']],
      ['Para grandes (10 o más)', ['g1', 'g2']],
    ]);
    expect(groupPacks(packs, 'grande').map(g => g.packs.map(p => p.id))).toEqual([['g1', 'a1', 'g2'], ['p1']]);
    expect(groupPacks([], 'peque')).toEqual([]);
  });
  it('audience fit', () => {
    expect(fitsStage(undefined, 'peque')).toBe(true);
    expect(fitsStage('all', 'grande')).toBe(true);
    expect(fitsStage('peque', 'peque')).toBe(true);
    expect(fitsStage('grande', 'peque')).toBe(false);
  });
});

describe('switches: at least one subject while there are lessons', () => {
  const known = ['a', 'b', 'c'];
  it('on = all or some units', () => {
    expect(packOn('all')).toBe(true);
    expect(packOn(['u1'])).toBe(true);
    expect(packOn([])).toBe(false);
    expect(packOn(undefined)).toBe(false);
  });
  it('counts only packs that exist', () => {
    expect(packsOnCount({ a: 'all', b: [], gone: 'all' }, known)).toBe(1);
    expect(packsOnCount({ a: 'all', b: [], gone: 'all' })).toBe(2);
  });
  it('the last one on stays on while lessons per day > 0', () => {
    expect(canSwitchOff({ a: 'all', b: 'all' }, known, 'a', 3)).toBe(true);
    expect(canSwitchOff({ a: 'all', b: [] }, known, 'a', 3)).toBe(false);
    expect(canSwitchOff({ a: 'all', gone: 'all' }, known, 'a', 1)).toBe(false);
    expect(canSwitchOff({ a: 'all', b: [] }, known, 'a', 0)).toBe(true);
    expect(canSwitchOff({ a: 'all', b: [] }, known, 'b', 3)).toBe(true); // already off
  });
});

describe('how it is going', () => {
  it('levels in words, not percentages', () => {
    expect(levelOf(0, 0).words).toBe('Aún no empieza');
    expect(levelOf(0.1, 2).words).toBe('Recién empieza');
    expect(levelOf(0.4, 2).words).toBe('Va aprendiendo');
    expect(levelOf(0.7, 2).words).toBe('Ya casi lo sabe');
    expect(levelOf(0.9, 2).words).toBe('Lo sabe muy bien');
    for (const p of [0, 0.1, 0.4, 0.7, 0.9, 1]) expect(levelOf(p, 1).words).not.toMatch(/%|mal|flojo|lento|perezos/i);
  });
  it('a subject: practised skills (best known first), the bar over practised skills only, what comes next', () => {
    const s = summarizePack(pack([
      skill('Tabla del 2', { seen: 10, pct: 0.9 }),
      skill('Tabla del 3', { seen: 6, pct: 0.3 }),
      skill('Tabla del 4'),
    ]));
    expect(s.started).toBe(true);
    expect(s.practised).toEqual(['Tabla del 2', 'Tabla del 3']);
    expect(s.practisedCount).toBe(2);
    expect(s.pct).toBeCloseTo(0.6);
    expect(s.level.words).toBe('Ya casi lo sabe');
    expect(s.next).toBe('Tabla del 3'); // least known started one
    expect(s.nextKind).toBe('more');
    expect(nextLabel(s.nextKind)).toBe('Seguir practicando:');
    expect(nextLine(s)).toEqual({ label: 'Seguir practicando:', text: 'Tabla del 3.' });
  });
  it('next line: no repeating the only topic practised', () => {
    const one = summarizePack(pack([skill('La tabla del 2', { seen: 6, pct: 0 }), skill('La tabla del 3')]));
    expect(one.practised).toEqual(['La tabla del 2']);
    expect(one.next).toBe('La tabla del 2');
    expect(nextLine(one)).toEqual({ label: 'Sigue practicando ese tema.', text: '' });
    const due = summarizePack(pack([skill('A', { seen: 10, pct: 0.9, due: 3 })]));
    expect(nextLine(due)).toEqual({ label: 'Hoy toca repasar ese tema.', text: '' });
    expect(nextLine(summarizePack(pack([skill('A', { seen: 10, pct: 0.95 }), skill('B')])))).toEqual({ label: 'Lo nuevo que sigue:', text: 'B.' });
    expect(nextLine(summarizePack(pack([skill('A', { seen: 10, pct: 1 })])))).toBeNull();
  });
  it('next: reviews due today first, then a new skill when all started ones are known', () => {
    expect(summarizePack(pack([skill('A', { seen: 10, pct: 0.3 }), skill('B', { seen: 10, pct: 0.9, due: 4 })]))).toMatchObject({ next: 'B', nextKind: 'due' });
    expect(summarizePack(pack([skill('A', { seen: 10, pct: 0.95 }), skill('B')]))).toMatchObject({ next: 'B', nextKind: 'new' });
    expect(nextLabel('due')).toBe('Hoy toca repasar:');
    expect(nextLabel('new')).toBe('Lo nuevo que sigue:');
    expect(summarizePack(pack([skill('A', { seen: 10, pct: 1 })])).next).toBeNull();
  });
  it('practised list is cut and says how many more', () => {
    const s = summarizePack(pack(['a', 'b', 'c', 'd', 'e', 'f'].map(t => skill(t, { seen: 1, pct: 0.5 }))), 4);
    expect(s.practised).toHaveLength(4);
    expect(s.practisedCount).toBe(6);
  });
  it('the whole report: empty, week line, not started, questions to look at together', () => {
    expect(reportView(report()).empty).toBe(true);
    expect(reportView(report({ packs: [pack([skill('A')])] }))).toMatchObject({ empty: true, notStarted: ['Las tablas de multiplicar'] });
    const v = reportView(report({
      packs: [pack([skill('A', { seen: 3, pct: 0.2 })]), pack([skill('Colores')], { packId: 'ingles-inicio', title: 'Inglés para empezar', subject: 'ingles' })],
      trouble: [1, 2, 3, 4].map(i => ({ key: `k${i}`, prompt: `¿Pregunta ${i}?`, wrong: 3, right: 0 })),
      sessionsLast7Days: 3, minutesLast7Days: 12,
    }));
    expect(v.empty).toBe(false);
    expect(v.subjects.map(s => s.packId)).toEqual(['mate-tablas']);
    expect(v.notStarted).toEqual(['Inglés para empezar']);
    expect(v.week).toBe('En los últimos 7 días: 3 lecciones, 12 minutos.');
    expect(v.together).toEqual(['¿Pregunta 1?', '¿Pregunta 2?', '¿Pregunta 3?']);
    expect(reportView(report({ sessionsLast7Days: 1, minutesLast7Days: 0 })).week).toBe('En los últimos 7 días: 1 lección.');
  });
});

describe('with the real engine and the shipped packs', () => {
  it('a new player: plan from studyPlanInfo, report empty, every planned pack listed as not started', () => {
    const learning = createLearning(shippedPacks());
    const clock = createManualClock(localMs(2026, 12, 21, 9, 0));
    const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
    const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' }, stage: 'peque' }), 'createProfile');
    const save = game.store.get();
    const info = sel.studyPlanInfo(save, game.env(), pid)!;
    const known = learning.lib.packs().map(p => p.id);
    expect(packsOnCount(info.packs, known)).toBeGreaterThan(0);
    const v = reportView(learning.parentReport(save.profiles[pid]!, game.env().day, save.family.options.dayStartHour));
    expect(v.empty).toBe(true);
    // (the ones that wait for another subject have a line of their own)
    expect(v.notStarted.length + v.waiting.length).toBe(packsOnCount(info.packs, known));
    expect(v.waiting.length).toBeGreaterThan(0);
    // turning every pack off is refused for the last one while there are lessons
    const on = known.filter(id => packOn(info.packs[id]));
    expect(canSwitchOff(info.packs, known, on[0]!, info.sessionsPerDay)).toBe(on.length > 1);
  });
});

describe('the stories read, in one line', () => {
  const st = (title: string, times: number, last: string | null, right = 0, of = 0): sel.StoryInfo =>
    ({ id: title, title, english: '', level: 1, cover: { color: '#fff', trim: '#fff', emblem: 'star' }, open: true, wild: false, times, last, right, of, pays: { pearls: 0, stars: 0, xp: 0 } }) as unknown as sel.StoryInfo;
  const lib = (stories: sel.StoryInfo[]): sel.LibraryInfo =>
    ({ shelves: [{ id: 'isla', name: 'Isla', prize: 'x', prizeName: 'X', prizeWon: false, read: 0, total: stories.length, stories }], read: stories.filter(s => s.times > 0).length, total: stories.length, wild: null }) as unknown as sel.LibraryInfo;

  it('how many, how the questions went and the last one', () => {
    expect(booksLine(lib([st('El faro', 1, '2026-12-20', 2, 3), st('La luna', 2, '2026-12-21', 3, 3), st('El mar', 0, null)])))
      .toBe('Biblioteca: 2 de 3 cuentos leídos (3 lecturas). En las preguntas, 5 de 6 bien. El más reciente: «La luna».');
    expect(booksLine(lib([st('El faro', 1, '2026-12-20', 2, 2), st('El mar', 0, null)])))
      .toBe('Biblioteca: 1 de 2 cuentos leídos. En las preguntas, 2 de 2 bien. El más reciente: «El faro».');
  });

  it('and the stamps of the chats in English', () => {
    expect(chatsLine({ stamps: 5, list: Array(39).fill(null) as never })).toBe('Pláticas en inglés: 5 de 39 sellos.');
  });
});
