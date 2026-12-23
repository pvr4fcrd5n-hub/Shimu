/** Sheets with gaps through a lesson (whole, short, resumed, exam, shuffled), and what is read aloud of the new pieces. */
import { describe, expect, it } from 'vitest';
import type { SessionPlan, StudyMode } from '../../src/core/types';
import {
  correctAnswer, createLearning, gapsOf, mcqAnswer, sheetOf, speakOf, type RunStep, type SessionRun, type SheetGap,
} from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { makeProfile } from './fixtures';
import { lessonsPack, WORDS } from './lessons_en';

const DAY = '2026-12-28';
const SHEET = 'en-new/u/sheet', SOUNDS = 'en-new/u/sounds';
const L = createLearning([lessonsPack()]);
const learner = () => makeProfile({ packs: { 'en-new': 'all' } });
const lesson = (mode: StudyMode, questions: number, skills = [SHEET], p = learner(), seed = 5): SessionPlan =>
  L.buildSession(p, { packId: 'en-new', skills, mode, questions }, DAY, createRng(seed));
const show = (g: readonly SheetGap[] | undefined) => (g ?? []).map(x => `${x.state}:${x.word}`).join(' ');
type Q = Extract<RunStep, { kind: 'question' }>;
/** The next question of the run (teach cards passed). */
const ask = (run: SessionRun): Q => {
  let s = run.current();
  while (s.kind === 'teach') s = run.next(0);
  if (s.kind !== 'question') throw new Error('the lesson is over');
  return s;
};
const right = (run: SessionRun) => { run.answer(correctAnswer(ask(run).item.question), 0); };
const gapsAsked = (plan: SessionPlan) => plan.items.map(it => it.question.gap ?? 0);
const together = (ids: (string | undefined)[], id: string) => ids.lastIndexOf(id) - ids.indexOf(id) + 1 === ids.filter(x => x === id).length;

describe('the questions of a sheet', () => {
  it('are asked in the order of the gaps, the rest of the text after them, all together', () => {
    expect(gapsAsked(lesson('learn', 8))).toEqual([1, 2, 3, 4, 5, 6, 0]);
    for (const mode of ['learn', 'review', 'exam'] as const) for (let seed = 0; seed < 30; seed++) {
      const plan = lesson(mode, 12, [SOUNDS, SHEET], learner(), seed), ids = plan.items.map(it => it.question.passage);
      expect(gapsAsked(plan).filter(Boolean)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(together(ids, 'park-day')).toBe(true);
    }
  });
  it('a lesson shorter than the sheet asks the first gaps, and the others the next time', () => {
    const p = learner(), plan = lesson('learn', 4, [SHEET], p);
    expect(gapsAsked(plan)).toEqual([1, 2, 3, 4]);
    for (const it of plan.items) L.recordAnswer(p.learning, it.key, true, true, DAY, 1);
    expect(gapsAsked(lesson('learn', 4, [SHEET], p))).toEqual(expect.arrayContaining([5, 6]));
  });
  it('a missed question never comes back in the middle of the sheet', () => {
    // the first two answers are wrong: one before the sheet or in it, whatever the order of the lesson
    for (let seed = 0; seed < 40; seed++) {
      const plan = lesson('review', 12, [SOUNDS, SHEET], learner(), seed), run = L.startRun(plan, { now: 0, seed: `r${seed}` });
      const first: (string | undefined)[] = [];
      for (let i = 0; !run.isDone() && i < 60; i++) {
        const s = ask(run);
        first.push(s.item.question.passage && !s.comeback ? 'sheet' : 'other');
        if (i % 3 !== 2) run.answer('no', 0); else right(run);
        run.next(0);
      }
      expect(run.isDone()).toBe(true);
      expect(together(first, 'sheet'), `seed ${seed}: ${first.join()}`).toBe(true);
    }
  });
});

describe('what every gap shows (step.sheet)', () => {
  it('a whole lesson: now, done with the right word (also after a miss), open without a word; answered, the gap shows its word', () => {
    const run = L.startRun(lesson('learn', 7), { now: 0 });
    expect(show(ask(run).sheet)).toBe('now: open: open: open: open: open:');
    right(run);
    expect(show(ask(run).sheet)).toBe('now:am open: open: open: open: open:');
    run.next(0);
    const q = ask(run).item.question;
    run.answer(q.type === 'mcq' ? (q.answer + 1) % 3 : null, 0); // wrong: it comes back after the sheet
    expect(show(ask(run).sheet)).toBe('done:am now:have open: open: open: open:');
    run.next(0);
    expect(show(ask(run).sheet)).toBe('done:am done:have now: open: open: open:');
    for (let i = 0; i < 4; i++) { right(run); run.next(0); }
    // the question about the whole text: every gap is written
    expect(ask(run).item.key).toBe('en-new/sh-why');
    expect(show(ask(run).sheet)).toBe(WORDS.map(w => `done:${w}`).join(' '));
    right(run); run.next(0);
    // the missed gap again: the rest of the sheet is filled, its own word is not given away
    expect([ask(run).comeback, show(ask(run).sheet)]).toEqual([1, 'done:am now: done:a done:at done:like done:but']);
  });
  it('a short lesson: the gaps it does not ask are given from the start', () => {
    const run = L.startRun(lesson('learn', 4), { now: 0 });
    expect(show(ask(run).sheet)).toBe('now: open: open: open: given:like given:but');
  });
  it('a resumed lesson shows the same, in the middle of a question and after its answer', () => {
    const plan = JSON.parse(JSON.stringify(lesson('learn', 7))) as SessionPlan, run = L.startRun(plan, { now: 0 });
    for (let i = 0; i < 3; i++) {
      right(run);
      for (const step of ['answered', 'next'] as const) {
        if (step === 'next') run.next(0);
        const back = L.restoreRun(plan, JSON.parse(JSON.stringify(run.snapshot())))!;
        expect(back.current()).toEqual({ ...run.current(), answered: step === 'answered' ? expect.objectContaining({ record: null }) : null });
        expect(show(ask(back).sheet).split(' ')).toHaveLength(6);
      }
    }
  });
  it('an exam writes the word that was chosen, whatever the order the options were shown in', () => {
    let moved = 0;
    for (let seed = 0; seed < 12; seed++) {
      const run = L.startRun(lesson('exam', 7, [SHEET], learner(), seed), { now: 0, seed: `x${seed}` });
      const chosen: string[] = [];
      for (let i = 0; i < 6; i++) {
        const s = ask(run);
        expect(show(s.sheet)).toBe([...chosen.map(w => `done:${w}`), 'now:', ...Array(5 - i).fill('open:')].join(' '));
        if (s.presentation.type !== 'mcq') throw new Error('mcq');
        if (s.presentation.order.some((o, d) => o !== d)) moved++;
        run.answer(mcqAnswer(s.presentation, 1), 0); // the second card on screen
        chosen.push(s.presentation.options[1]!.text!);
        expect(show(ask(run).sheet)).toContain(`now:${chosen[i]}`);
        run.next(0);
      }
    }
    expect(moved).toBeGreaterThan(20);
  });
  it('a text without gaps has no sheet; the pure helper says the same as the run', () => {
    const chat = L.startRun(lesson('learn', 3, ['en-new/u/chats']), { now: 0 });
    expect(show(ask(chat).sheet)).toBe('now:');
    const plan = lesson('learn', 6, [SOUNDS]);
    expect('sheet' in ask(L.startRun(plan, { now: 0 }))).toBe(false);
    expect(sheetOf(plan, 0, new Map())).toEqual([]);
    expect(sheetOf(plan, 99, new Map())).toEqual([]);
    expect(show(sheetOf(lesson('learn', 7), 1, new Map([[0, 2]])))).toBe('done:am now: open: open: open: open:');
    expect(gapsOf('I {1} a {2}, {x} { 3 }')).toEqual([1, 2]);
  });
  it('the parents\' list tells one gap from another', () => {
    expect(L.describeItem('en-new/sh-2')).toBe('Which word goes in the gap? (I … a dog.)');
  });
});

describe('what is read aloud', () => {
  const langs = { promptLang: 'es', targetLang: 'en' } as const;
  const pack = lessonsPack(), texts = (t: Parameters<typeof speakOf>[0]) => speakOf(t, langs).map(s => s.text);
  const [park, chat, note] = pack.passages!;
  it('a teach card without its stars', () => {
    expect(texts({ teach: pack.units[0]!.skills[0]!.teach![0]! })).toEqual(['La D', 'Mira: drum, the balls, knife.', 'drum']);
    expect(texts({ teach: { text: 'Son 2 * 3 * 4 y una * sola.' } })).toEqual(['Son 2 * 3 * 4 y una * sola.']);
  });
  it('a gap is a pause until it shows a word', () => {
    expect(texts({ passage: park! })[1]).toBe('I … Ana. I … a dog. It is … big dog. We are … the park. We … the slide, … it is wet.');
    const run = L.startRun(lesson('learn', 4), { now: 0 });
    right(run); run.next(0);
    expect(texts({ passage: park!, sheet: ask(run).sheet })[1]).toBe('I am Ana. I … a dog. It is … big dog. We are … the park. We like the slide, but it is wet.');
  });
  it('a chat line by line without the names; a note as it is', () => {
    expect(texts({ passage: chat! })).toEqual(['A plan', 'Hi, Leo! Can you play?', 'Yes, I ….', 'See you at 3:30!']);
    expect(texts({ passage: note! })).toEqual(['Dear Mom, I am at the park.']);
  });
  it('yes / no reads its whole prompt; a listening item its prompt and what is heard', () => {
    const [heard, yes] = pack.units[0]!.skills[0]!.items!;
    expect(texts({ prompt: yes! })).toEqual(['Is it right? There is a cat on the bench.']);
    expect(texts({ prompt: heard! })).toEqual(['Listen. What sound comes first?', 'drum']);
  });
});
