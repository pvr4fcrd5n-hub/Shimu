import { describe, expect, it } from 'vitest';
import type { SessionPlan } from '../../src/core/types';
import {
  correctAnswer, createLearning, createSessionRun, LEARNING_CONFIG, restoreSessionRun, type SessionRun,
} from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { makeProfile, testPack } from './fixtures';

const DAY = '2027-01-10';
const T0 = 1_800_000_000_000;
const L = createLearning([testPack()]);

function plan(mode: 'learn' | 'review' | 'exam' = 'learn', skills = ['tp/u2/s4', 'tp/u2/s5'], questions = 8, seed = 1): SessionPlan {
  return L.buildSession(makeProfile(), { packId: 'tp', skills, mode, questions }, DAY, createRng(seed));
}

const RIGHT = 'right', WRONG = 'wrong';
/** The question of the current step (fails the test when the step is not a question). */
function questionOf(run: SessionRun) {
  const step = run.current();
  if (step.kind !== 'question') throw new Error(`expected a question, got ${step.kind}`);
  return step.item.question;
}
const answerFor = (run: SessionRun, kind: string) => {
  const s = run.current();
  if (s.kind !== 'question') throw new Error('not a question');
  return kind === RIGHT ? correctAnswer(s.item.question) : '__nope__';
};

/** Drive a run to the end with a policy; returns the presented item indices. */
function drive(run: SessionRun, policy: (index: number, presentation: number) => string, start = T0) {
  let t = start;
  const shown: number[] = [];
  const counts = new Map<number, number>();
  let lastProgress = run.progress().done;
  for (let guard = 0; guard < 1000; guard++) {
    const s = run.current();
    if (s.kind === 'done') break;
    if (s.kind === 'teach') { run.next((t += 1000)); continue; }
    const n = (counts.get(s.index) ?? 0) + 1;
    counts.set(s.index, n);
    shown.push(s.index);
    run.answer(answerFor(run, policy(s.index, n)), (t += 3000));
    expect(run.progress().done).toBeGreaterThanOrEqual(lastProgress);
    lastProgress = run.progress().done;
    run.next((t += 500));
    expect(run.progress().done).toBeGreaterThanOrEqual(lastProgress);
  }
  return { shown, counts };
}

describe('session run: learn / review', () => {
  it('always ends even if the child misses everything; comebacks are bounded', () => {
    const p = plan();
    const run = createSessionRun(p, { now: T0 });
    const { shown, counts } = drive(run, () => WRONG);
    expect(run.isDone()).toBe(true);
    expect(shown.length).toBe(p.items.length * (1 + LEARNING_CONFIG.run.maxComebacks));
    for (const c of counts.values()) expect(c).toBe(1 + LEARNING_CONFIG.run.maxComebacks);
    const answers = run.answers();
    expect(answers.length).toBe(p.items.length);
    expect(answers.every(a => !a.ok && a.tries === 3)).toBe(true);
    expect(run.progress()).toEqual({ done: p.items.length, total: p.items.length, ratio: 1 });
    expect(run.missed().length).toBe(p.items.length);
  });

  it('a missed item comes back after 3 other steps, until right once', () => {
    const p = plan();
    const run = createSessionRun(p, { now: T0 });
    const { shown } = drive(run, (i, n) => (i === 0 && n === 1 ? WRONG : RIGHT));
    expect(shown.slice(0, 5)).toEqual([0, 1, 2, 3, 0]);
    expect(shown.length).toBe(p.items.length + 1);
    const a0 = run.answers().find(a => a.key === p.items[0].key)!;
    expect(a0).toMatchObject({ ok: true, tries: 2, hint: false });
  });

  it('near the end a missed item comes back at the end', () => {
    const p = plan();
    const last = p.items.length - 1;
    const run = createSessionRun(p, { now: T0 });
    const { shown } = drive(run, (i, n) => (i === last - 1 && n === 1 ? WRONG : RIGHT));
    expect(shown.slice(-3)).toEqual([last - 1, last, last - 1]);
  });

  it('outcomes: praise when right; the right answer and explain when wrong; record only on the first presentation', () => {
    const pk = testPack();
    pk.units[1].skills[0].items![0].explain = 'Porque sí.';
    const L2 = createLearning([pk]);
    const p = L2.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u2/s4'], mode: 'learn', questions: 4 }, DAY, createRng(1));
    const run = createSessionRun(p, { now: T0 });
    const idx = p.items.findIndex(i => i.key === 'tp/c1');
    let t = T0;
    const outcomes: Record<string, unknown>[] = [];
    for (let g = 0; g < 50 && !run.isDone(); g++) {
      const s = run.current();
      if (s.kind !== 'question') { run.next(t += 1); continue; }
      const wrong = s.index === idx && s.comeback === 0;
      const o = run.answer(wrong ? 2 : correctAnswer(s.item.question), (t += 1000));
      if (s.index === idx) outcomes.push(o as never);
      run.next((t += 1));
    }
    expect(outcomes[0]).toMatchObject({ reveal: true, ok: false, correct: 0, explain: 'Porque sí.', comesBack: true, record: { key: 'tp/c1', ok: false, firstTry: false } });
    expect(outcomes[1]).toMatchObject({ reveal: true, ok: true, comesBack: false, record: null });
    expect(typeof (outcomes[1] as { cheer: string }).cheer).toBe('string');
  });

  it('hints: only in learn/review; using one makes the answer not first-try', () => {
    const pk = testPack();
    for (const it of pk.units[1].skills[0].items!) it.hint = 'Piensa en el uno.';
    const L2 = createLearning([pk]);
    const p = L2.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u2/s4'], mode: 'review', questions: 4 }, DAY, createRng(1));
    const run = createSessionRun(p, { now: T0 });
    const s = run.current();
    expect(s.kind === 'question' && s.hintAvailable).toBe(true);
    expect(run.useHint()).toBe('Piensa en el uno.');
    const s2 = run.current();
    expect(s2.kind === 'question' && s2.hintUsed && !s2.hintAvailable).toBe(true);
    const o = run.answer(0, T0 + 5000);
    expect(o.record).toEqual({ key: p.items[0].key, ok: true, firstTry: false });
    run.next(T0 + 6000);
    drive(run, () => RIGHT, T0 + 7000);
    expect(run.answers()[0]).toMatchObject({ ok: true, tries: 1, hint: true });
    const res = L2.summarize(p, run.answers(), T0, T0 + 60000);
    expect(res.firstTry).toBe(p.items.length - 1);
  });

  it('ms comes from the timestamps passed in, across comebacks', () => {
    const p = plan('learn', ['tp/u2/s4'], 4);
    const run = createSessionRun(p, { now: T0 });
    run.answer('__nope__', T0 + 2000);           // item 0: 2 s
    run.next(T0 + 2500);
    for (let i = 0; i < 3; i++) { run.answer(correctAnswer(questionOf(run)), T0 + 3000 + i * 1000); run.next(T0 + 3500 + i * 1000); }
    // item 0 comes back at T0 + 5500 and is answered 1.5 s later
    run.answer(correctAnswer(questionOf(run)), T0 + 7000);
    run.next(T0 + 7100);
    expect(run.isDone()).toBe(true);
    const a0 = run.answers().find(a => a.key === p.items[0].key)!;
    expect(a0.ms).toBe(2000 + 1500);
    expect(a0.tries).toBe(2);
  });

  it('teach cards come first, one at a time; markTaught moments are reported', () => {
    const p = plan('learn', ['tp/u1/s1'], 8);
    expect(p.teachAt).toBeUndefined(); // one skill: every card opens the lesson
    const run = L.startRun(p, { now: T0 });
    const steps = [];
    let s = run.current();
    while (s.kind === 'teach') { steps.push({ skill: s.skill, last: s.lastOfSkill, part: s.part, parts: s.parts, midway: s.midway }); s = run.next(T0); }
    expect(steps).toEqual([
      { skill: 'tp/u1/s1', last: false, part: 0, parts: 2, midway: false },
      { skill: 'tp/u1/s1', last: true, part: 1, parts: 2, midway: false },
    ]);
    expect(run.taughtSkills()).toEqual(L.teachSkillsOf(p).map(t => t.ref));
    // answering during a teach card is ignored
    const r2 = createSessionRun(p, { now: T0 });
    expect(r2.answer(0, T0).ignored).toBe(true);
  });

  /** What a run shows, step by step: `T<card>` and `Q<item>` (a comeback: `q<item>`). */
  const steps = (run: SessionRun, policy: (index: number, presentation: number) => string) => {
    const out: string[] = [], counts = new Map<number, number>();
    for (let g = 0; g < 200; g++) {
      const s = run.current();
      if (s.kind === 'done') return out;
      if (s.kind === 'teach') { out.push(`T${s.index}`); run.next(T0); continue; }
      const n = (counts.get(s.index) ?? 0) + 1; counts.set(s.index, n);
      out.push(`${n > 1 ? 'q' : 'Q'}${s.index}`);
      run.answer(answerFor(run, policy(s.index, n)), T0); run.next(T0);
    }
    throw new Error('never ends');
  };

  it('two new skills are two halves: the cards of the second one come right before its first question', () => {
    const p = plan('learn', ['tp/u1/s1', 'tp/u1/s2'], 8);
    const at = p.items.findIndex(i => i.skill === 'tp/u1/s2');
    expect(p.teach.length).toBe(3);
    expect(p.teachAt).toEqual([0, 0, at]);
    expect(at).toBeGreaterThan(1);
    expect(p.items.slice(at).every(i => i.skill === 'tp/u1/s2')).toBe(true);
    const shown = steps(L.startRun(p, { now: T0 }), () => RIGHT);
    expect(shown).toEqual(['T0', 'T1', ...p.items.slice(0, at).map((_, i) => `Q${i}`), 'T2', ...p.items.slice(at).map((_, i) => `Q${at + i}`)]);
    // the second card says it is alone, and that the lesson is half-way
    const run = L.startRun(p, { now: T0 });
    for (let g = 0; g < 50; g++) {
      const s = run.current();
      if (s.kind === 'teach' && s.index === 2) { expect(s).toMatchObject({ part: 0, parts: 1, midway: true, skill: 'tp/u1/s2', lastOfSkill: true }); break; }
      if (s.kind === 'question') { expect(s.cards).toBe(2); run.answer(answerFor(run, RIGHT), T0); }
      run.next(T0);
    }
    expect(run.current().kind).toBe('teach');
    expect(run.taughtSkills()).toEqual(['tp/u1/s1']); // the second one is not taught until its card is read
    run.next(T0);
    expect(run.taughtSkills()).toEqual(['tp/u1/s1', 'tp/u1/s2']);
  });

  it('a miss of the first half may come back after the second cards; nothing is lost and the cards come once', () => {
    const p = plan('learn', ['tp/u1/s1', 'tp/u1/s2'], 8);
    const at = p.teachAt![2]!;
    const shown = steps(L.startRun(p, { now: T0 }), (i, n) => (i < at && n === 1 ? WRONG : RIGHT));
    expect(shown.filter(x => x[0] === 'T')).toEqual(['T0', 'T1', 'T2']);
    // the cards of the second skill come before any of its questions
    expect(shown.indexOf('T2')).toBeLessThan(shown.findIndex(x => x[0] === 'Q' && Number(x.slice(1)) >= at));
    expect(shown.filter(x => x[0] === 'Q').map(x => Number(x.slice(1))).sort((a, b) => a - b)).toEqual(p.items.map((_, i) => i));
    expect(shown.filter(x => x[0] === 'q').length).toBe(at);
  });

  it('a lesson saved between the halves comes back to the same card; an older draft (no teachAt) shows its cards first', () => {
    const p = plan('learn', ['tp/u1/s1', 'tp/u1/s2'], 8);
    const run = L.startRun(p, { now: T0 });
    for (let g = 0; g < 50; g++) {
      const s = run.current();
      if (s.kind === 'teach' && s.midway) break;
      if (s.kind === 'question') run.answer(answerFor(run, RIGHT), T0);
      run.next(T0);
    }
    const again = restoreSessionRun(JSON.parse(JSON.stringify(p)), JSON.parse(JSON.stringify(run.snapshot())))!;
    expect(again.current()).toEqual(run.current());
    expect(again.current()).toMatchObject({ kind: 'teach', index: 2, midway: true });
    expect(steps(again, () => RIGHT)).toEqual(steps(run, () => RIGHT));
    const { teachAt: _, ...old } = p;
    expect(steps(createSessionRun(old as SessionPlan, { now: T0 }), () => RIGHT).slice(0, 4)).toEqual(['T0', 'T1', 'T2', 'Q0']);
  });

  it('a question must be answered before moving on, and only once', () => {
    const run = createSessionRun(plan(), { now: T0 });
    const first = run.current();
    expect(run.next(T0 + 1)).toEqual(first);
    run.answer('__nope__', T0 + 2);
    expect(run.answer(0, T0 + 3).ignored).toBe(true);
  });
});

describe('session run: exam', () => {
  it('reveals nothing, nothing comes back, the summary lists what was missed', () => {
    const p = plan('exam', ['tp/u2/s4', 'tp/u2/s5'], 6);
    const run = createSessionRun(p, { now: T0 });
    let t = T0;
    const outcomes = [];
    let k = 0;
    while (!run.isDone()) {
      const s = run.current();
      if (s.kind !== 'question') { run.next(t++); continue; }
      expect(s.hintAvailable).toBe(false);
      expect(run.useHint()).toBeNull();
      const o = run.answer(k++ % 2 === 0 ? correctAnswer(s.item.question) : '__nope__', (t += 1000));
      outcomes.push(o);
      run.next(t++);
    }
    expect(outcomes.length).toBe(p.items.length);
    for (const o of outcomes) {
      expect(o.reveal).toBe(false);
      expect(o.ok).toBeUndefined();
      expect(o.correct).toBeUndefined();
      expect(o.comesBack).toBe(false);
      expect(o.record).not.toBeNull();
    }
    const missed = run.missed();
    expect(missed.length).toBe(3);
    expect(missed[0].given).toBe('__nope__');
    const res = L.summarize(p, run.answers(), T0, t);
    expect(res.grade).toBe(5);
    expect(res.stars).toBe(1);
  });
});

describe('session run: snapshot / restore', () => {
  it('a restored run continues exactly like the original', () => {
    const p = plan('learn', ['tp/u1/s1', 'tp/u1/s2'], 10, 3);
    const policy = (i: number, n: number) => ((i * 7 + n) % 3 === 0 ? WRONG : RIGHT);
    const last = p.teach.length + 6; // stops at the sixth answer, past the cards of both halves
    const a = L.startRun(p, { now: T0 });
    // play part of it
    let t = T0;
    const counts = new Map<number, number>();
    for (let g = 0; g <= last; g++) {
      const s = a.current();
      if (s.kind === 'teach') { a.next(t += 1000); continue; }
      if (s.kind !== 'question') break;
      const n = (counts.get(s.index) ?? 0) + 1; counts.set(s.index, n);
      const out = a.answer(answerFor(a, policy(s.index, n)), (t += 2000));
      if (g >= last - 2 && out.record) break; // stop with a question answered for the first time still on screen
      a.next(t += 100);
    }
    const snap = JSON.parse(JSON.stringify(a.snapshot()));
    const b = restoreSessionRun(JSON.parse(JSON.stringify(p)), snap)!;
    expect(b).not.toBeNull();
    // the same step, except that the answered question's record is not handed out a second time
    const cur = a.current();
    expect(cur.kind === 'question' && cur.answered?.record).toBeTruthy();
    expect(b.current()).toEqual(cur.kind === 'question' && cur.answered ? { ...cur, answered: { ...cur.answered, record: null } } : cur);
    expect(b.progress()).toEqual(a.progress());
    const countsB = new Map(counts);
    const r1 = drive(a, (i, n) => policy(i, (counts.get(i) ?? 0) + n), t + 100);
    // the restored run must first leave the answered step like the original
    const r2 = drive(b, (i, n) => policy(i, (countsB.get(i) ?? 0) + n), t + 100);
    expect(r2.shown).toEqual(r1.shown);
    expect(b.answers()).toEqual(a.answers());
    expect(b.missed()).toEqual(a.missed());
  });

  it('refuses a snapshot of another plan or a broken one', () => {
    const p = plan();
    const run = createSessionRun(p, { now: T0 });
    const other = plan('learn', ['tp/u1/s1'], 5);
    expect(restoreSessionRun(other, run.snapshot())).toBeNull();
    expect(restoreSessionRun(p, null)).toBeNull();
    expect(restoreSessionRun(p, { ...run.snapshot(), queue: [99] })).toBeNull();
    expect(restoreSessionRun(p, { ...run.snapshot(), v: 2 })).toBeNull();
  });

  it('time away is not counted when restoring with now', () => {
    const p = plan('learn', ['tp/u2/s4'], 4);
    const run = createSessionRun(p, { now: T0 });
    const b = restoreSessionRun(p, run.snapshot(), T0 + 3_600_000)!;
    b.answer(correctAnswer(questionOf(b)), T0 + 3_602_000);
    b.next(T0 + 3_602_100);
    drive(b, () => RIGHT, T0 + 3_603_000);
    expect(b.answers()[0].ms).toBe(2000);
  });

  it('an item answered before the app closed is never recorded twice (draft saved before the answer)', () => {
    // reviewer scenario: draft D saved after next(), then answer() + recordAnswer, then the app closes
    const profile = makeProfile();
    const p = L.buildSession(profile, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 4 }, DAY, createRng(5));
    const run = createSessionRun(p, { now: T0 });
    while (run.current().kind === 'teach') run.next(T0 + 10);
    const draft = JSON.parse(JSON.stringify(run.snapshot()));
    const q = questionOf(run);
    const o = run.answer(correctAnswer(q), T0 + 1000);
    expect(o.record).not.toBeNull();
    L.recordAnswer(profile.learning, o.record!.key, o.record!.ok, o.record!.firstTry, DAY, T0 + 1000);
    expect(profile.learning.items[o.record!.key]).toMatchObject({ box: 2, seen: 1 });

    // restored from the older draft, with the learning state: the same item comes again, but no second record
    const back = restoreSessionRun(p, draft, T0 + 60_000, { learning: profile.learning })!;
    const step = back.current();
    expect(step.kind === 'question' && step.item.key).toBe(o.record!.key);
    const again = back.answer(correctAnswer(questionOf(back)), T0 + 61_000);
    expect(again.record).toBeNull();
    expect(profile.learning.items[o.record!.key]).toMatchObject({ box: 2, seen: 1 });
    // it still counts in the session's answers (once)
    back.next(T0 + 61_100);
    expect(back.answers().filter(a => a.key === o.record!.key)).toHaveLength(1);
  });

  it('a draft saved right after answer() restores the answered step without its record', () => {
    const p = plan('review', ['tp/u2/s4'], 4);
    const run = createSessionRun(p, { now: T0 });
    const o = run.answer(correctAnswer(questionOf(run)), T0 + 1000);
    expect(o.record).not.toBeNull();
    const back = restoreSessionRun(p, JSON.parse(JSON.stringify(run.snapshot())), T0 + 5000)!;
    const step = back.current();
    expect(step.kind === 'question' && step.answered?.ok).toBe(true);
    expect(step.kind === 'question' && step.answered?.record).toBeNull();
    // answering again is ignored; next() moves on, and the item is never reported again
    expect(back.answer(correctAnswer(questionOf(back)), T0 + 6000).ignored).toBe(true);
    back.next(T0 + 6100);
    const records: unknown[] = [];
    for (let g = 0; g < 50 && !back.isDone(); g++) {
      const s = back.current();
      if (s.kind !== 'question') break;
      const r = back.answer(correctAnswer(s.item.question), T0 + 7000 + g);
      if (r.record) records.push(r.record.key);
      back.next(T0 + 7100 + g);
    }
    expect(records).not.toContain(o.record!.key);
    expect(records.length).toBe(p.items.length - 1);
  });

  it('an answer that cannot be copied (function, BigInt, cycle) is just wrong and does not break the item', () => {
    const p = plan('review', ['tp/u2/s4'], 4);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    for (const bad of [() => 1, BigInt(3), cyclic, Symbol('x'), undefined]) {
      const run = createSessionRun(p, { now: T0 });
      let o: ReturnType<SessionRun['answer']> | undefined;
      expect(() => { o = run.answer(bad, T0 + 1000); }).not.toThrow();
      expect(o!.ok).toBe(false);
      expect(o!.record).toMatchObject({ ok: false, firstTry: false });
      expect(() => run.snapshot()).not.toThrow();
      expect(run.snapshot().items[0]).toMatchObject({ presentations: 1, recorded: true, given: null });
      // the item comes back as a normal comeback (not a broken first presentation)
      run.next(T0 + 1100);
      expect(run.progress().done).toBe(0);
    }
  });

  it('a damaged snapshot is refused, never a run that crashes later', () => {
    const p = plan('review', ['tp/u2/s4'], 4);
    const snap = createSessionRun(p, { now: T0 }).snapshot();
    const broken = [
      { ...snap, items: [null, ...snap.items.slice(1)] },
      { ...snap, items: snap.items.map(() => ({})) },
      { ...snap, items: snap.items.map(i => ({ ...i, presentations: 'x' })) },
      { ...snap, startedAt: 'yesterday' },
      { ...snap, seed: 7 },
      'not a snapshot',
      [],
    ];
    for (const b of broken) expect(restoreSessionRun(p, b)).toBeNull();
    // a broken presentation or answered field is repaired, not fatal
    const fixed = restoreSessionRun(p, { ...snap, presentation: { nope: 1 }, answered: 'x' })!;
    expect(fixed.current().kind).toBe('question');
    expect(() => fixed.answer(correctAnswer(questionOf(fixed)), T0 + 10)).not.toThrow();
  });
});
