/**
 * La lección (`lesson`, full): "El cuaderno de la isla", where the children study.
 *
 *   open      props.quest (one of today's study quests) or props.practice (extra practice). A draft of
 *             the same lesson (app.drafts, key = StudyCard.key or `practice:<packId>`) is restored with
 *             learning.restoreRun ("Seguimos donde te quedaste"); otherwise buildSession + startRun.
 *   steps     teach cards ("¡Entendido!" → next, markTaught on the last card of a skill), then the
 *             questions: the teacher's bubble with the prompt (read aloud for 'peque' / autoSay), the
 *             stimulus, the reading of a passage group (a book page the first time, then "Ver la
 *             lectura"; beside the question on tablets), the answer widget, "Comprobar".
 *   answer    run.answer → recordStudyAnswer(o.record) → the draft is saved in the same tick → the
 *             feedback panel ("Seguir"). 'exam': a neutral "¡Anotado!".
 *   end       summarize → finishStudy (once) → the draft is cleared → the summary.
 *   leave     X, Escape or Android back ask first; the draft keeps the place.
 *
 * Answers are never checked here: the widgets turn what the child did into the question's original
 * order with the engine's helpers, and the run checks them (docs/LEARNING.md §12).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { correctAnswer, isFirstTry, speakOf, spokenChoices, wordSpeak, type AnswerOutcome, type SessionRun } from '../../core/learning';
import { studyToday } from '../../core/selectors';
import type { ChoiceLike, NpcId, PackId, SessionPlan, Speak, StudyMode, TeachCard, Visual as VisualSpec } from '../../core/types';
import { createRng, seedFrom } from '../../core/util/rng';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { onBack } from '../app/back';
import { useApp, useProfile, useProfileId } from '../app/context';
import { Button, ConfirmDialog, EmptyState, Icon, IconButton, Sheet, Spinner, confetti, cx, uiSound } from '../kit';
import { useSnug } from './lesson/fit';
import { FeedbackPanel, LexiconCtx, Pips, Prompt, Said, Teacher, TeachCardView, type PipMark } from './lesson/parts';
import { ReadingPage, type GapNow } from './lesson/Reading';
import { teacherOf } from '../spoken';
import { answerText, choiceText, speakAll, stopSpeaking, subjectIcon, subjectTone } from './lesson/shared';
import { Summary, type SummaryData } from './lesson/Summary';
import { TEXT } from './lesson/text';
import { TeachWords } from './lesson/Words';
import { Visual, useRoomy } from './lesson/visuals';
import { ColumnEntryPicture } from './lesson/visuals/ColumnEntry';
import { LessonPicturesCtx, scenesOf, sceneRequest, type LessonPictures } from './lesson/visuals/Scene';
import { AnswerWidget, selfSubmitting } from './lesson/widgets';
import { columnEntryOf } from './lesson/widgets/NumberPad';
import './Lesson.css';

interface LessonCtx {
  plan: SessionPlan;
  run: SessionRun;
  /** Draft key: StudyCard.key, or `practice:<packId>`. */
  key: string;
  /** The study quest this lesson pays (null = extra practice). */
  questId: string | null;
  npc: NpcId;
  npcName: string;
  title: string;
  /** The player this lesson belongs to: another active player (switched while it is open) never inherits it. */
  pid: string;
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'gone'; title: string; text: string }
  | { kind: 'already'; title: string; stars: 1 | 2 | 3 | null; subject: string }
  | { kind: 'run' }
  | { kind: 'summary'; data: SummaryData };

/** Two columns (teacher + stimulus | answer) on wide landscape screens. */
function useWide(): boolean {
  // tablets in landscape, and phones held sideways (844 × 390 down to 568 × 320), where one column
  // would be a long scroll with the answer under the fold
  const q = '(min-width: 700px) and (min-aspect-ratio: 5/4), (min-width: 560px) and (max-height: 520px) and (orientation: landscape)';
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(q);
    const on = (): void => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

function LessonScreen({ props, close }: ScreenComponentProps<'lesson'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const wide = useWide();
  const roomy = useRoomy(); // a tablet: everything a size up (Lesson.css "tablets: a size up")
  const big = (profile?.stage ?? 'peque') !== 'grande';

  const ctx = useRef<LessonCtx | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [seq, setSeq] = useState(0); // a new step is on screen
  const [, setTick] = useState(0); // the run changed (answered, hint)
  const refresh = (): void => setTick(t => t + 1);
  const pending = useRef<unknown>(null);
  /** The option on a sheet with gaps, shown in its place while it is chosen. */
  const [chosen, setChosen] = useState<unknown>(null);
  const [ready, setReady] = useState(false);
  const [marks, setMarks] = useState<PipMark[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const [readSeen, setReadSeen] = useState<string[]>([]);
  const [readingSheet, setReadingSheet] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Opened from a draft: the teacher says so in the bubble of the first step (a toast would cover the button). */
  const [resumedNote, setResumedNote] = useState(false);
  const finished = useRef(false);
  const lastPrimary = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [contentTick, setContentTick] = useState(0);

  // packs may still be arriving when the lesson is opened from a fresh launch
  useEffect(() => app.content.subscribe(() => setContentTick(t => t + 1)), [app]);

  // ───────────── open the lesson (once) ─────────────
  useEffect(() => {
    if (ctx.current || phase.kind !== 'loading' || !pid || !profile) return;
    const save = app.game.store.get();
    const env = app.game.env();
    let target: { packId: PackId; skills: string[]; mode: StudyMode; questions: number; extra?: boolean };
    let key: string, questId: string | null, npc: NpcId, title: string;
    if (props.quest) {
      const card = studyToday(save, env, pid)?.cards.find(c => c.id === props.quest);
      if (!card) { setPhase({ kind: 'gone', title: 'Esa lección ya no está en tu día', text: 'Mira tus lecciones de hoy en Mi día.' }); return; }
      if (card.status !== 'open') {
        app.drafts.clearDraft(pid, card.key);
        setPhase({ kind: 'already', title: card.title, stars: card.stars, subject: card.subject });
        return;
      }
      target = { ...card.quest, extra: card.extra };
      key = card.key; questId = card.id; npc = card.npc; title = card.title;
    } else if (props.practice) {
      target = props.practice;
      key = `practice:${props.practice.packId}`; questId = null;
      const pack = app.learning.lib.pack(props.practice.packId);
      npc = teacherOf(app.game.data.npcList, pack?.subject) ?? '';
      title = 'Práctica extra';
    } else {
      setPhase({ kind: 'gone', title: 'No encontramos esa lección', text: 'Mira tus lecciones de hoy en Mi día.' });
      return;
    }
    if (!app.learning.lib.pack(target.packId)) {
      if (app.content.get().state === 'loading') return; // wait for the packs
      setPhase({ kind: 'gone', title: 'Esa lección no está lista', text: 'Sus preguntas todavía no llegan. Inténtalo más tarde.' });
      return;
    }
    const now = Date.now();
    let plan: SessionPlan | null = null;
    let run: SessionRun | null = null;
    const draft = app.drafts.loadDraft(pid, key);
    // a practice draft shares its key with every practice of that pack: resume only the same skills
    const sameSkills = (a: readonly string[], b: readonly string[]): boolean => [...a].sort().join('|') === [...b].sort().join('|');
    if (draft && draft.plan && draft.plan.packId === target.packId && draft.plan.mode === target.mode
      && (questId !== null || sameSkills(draft.plan.skills ?? [], target.skills))) {
      run = app.learning.restoreRun(draft.plan, draft.snapshot, now, { learning: profile.learning });
      if (run) plan = draft.plan;
    }
    const resumed = !!run && run.progress().done > 0;
    if (!run || !plan) {
      const rng = createRng(questId ? seedFrom('lesson', questId) : seedFrom('lesson', key, env.day, now));
      plan = app.learning.buildSession(profile, target, env.day, rng);
      if (!plan.items.length && !plan.teach.length) {
        setPhase({ kind: 'gone', title: 'Esta lección todavía no tiene preguntas', text: 'Pídeles a tus papás que la revisen en la Zona de papás.' });
        return;
      }
      run = app.learning.startRun(plan, { now, typing: profile.stage === 'grande' });
    }
    const npcName = app.game.data.npcs[npc]?.name ?? '';
    ctx.current = { plan, run, key, questId, npc, npcName, title, pid };
    app.drafts.saveDraft(pid, key, { plan, snapshot: run.snapshot() });
    setMarks(marksOf(run));
    if (resumed) setResumedNote(true);
    if (run.isDone()) { finish(); return; }
    setPhase({ kind: 'run' });
    setSeq(1);
  }, [pid, profile, contentTick]);

  useEffect(() => () => stopSpeaking(app), [app]);

  // another player became active while a lesson is open (a parent switching, a cloud change): the
  // place is kept for the owner and the screen closes, so nothing is saved or paid to the wrong player
  useEffect(() => {
    const x = ctx.current;
    if (!x || pid === x.pid || finished.current) return;
    if (phase.kind === 'run') app.drafts.saveDraft(x.pid, x.key, { plan: x.plan, snapshot: x.run.snapshot() });
    stopSpeaking(app);
    close();
  }, [pid]);

  const c = ctx.current;
  const run = c?.run ?? null;
  const step = phase.kind === 'run' && run ? run.current() : null;
  const packId = c?.plan.packId;
  const pictures = useMemo<LessonPictures>(() => ({
    find: id => (packId ? app.learning.lib.pack(packId)?.pictures?.find(p => p.id === id) : undefined),
    ...(profile ? { you: { avatar: profile.avatar, outfit: profile.outfit } } : {}),
  }), [app, packId, contentTick, profile?.avatar, profile?.outfit]);
  /** The English words that its explanations use: read in English, and in colour. */
  const lexicon = useMemo(() => (c && c.plan.promptLang !== c.plan.targetLang ? app.learning.targetWords(c.plan.targetLang) : null), [app, packId, contentTick]);
  const inPictures = (page: ComponentChildren) => <LexiconCtx.Provider value={lexicon}><LessonPicturesCtx.Provider value={pictures}>{page}</LessonPicturesCtx.Provider></LexiconCtx.Provider>;
  const langs = c ? { promptLang: c.plan.promptLang, targetLang: c.plan.targetLang, lexicon } : { promptLang: 'es' as const, targetLang: 'en' as const };
  /** Reads aloud: the friend on the screen says what is in Spanish. */
  const speak = (list: Speak[]): void => speakAll(app, list);
  /** The word of a teach card that is being said: its tile lights up. */
  const [lit, setLit] = useState<number | null>(null);
  const sayCard = (card: TeachCard): void => speakAll(app, speakOf({ teach: card }, langs), s => setLit(s?.word ?? null));
  const sayWord = (card: TeachCard, i: number): void => {
    uiSound('tap');
    speakAll(app, wordSpeak(card.words![i], langs).map(s => ({ ...s, word: i })), s => setLit(s?.word ?? null));
    if (!app.game.store.get().settings.voice) { setLit(i); setTimeout(() => setLit(x => (x === i ? null : x)), 700); }
  };
  const passage = step?.kind === 'question' ? step.passage : undefined;
  /** A text with gaps to fill: it stays on the page, and each question writes one of them. */
  const sheet = step?.kind === 'question' && step.sheet?.length ? step.sheet : undefined;
  const readingFirst = !!passage && !readSeen.includes(passage.id) && step?.kind === 'question' && !step.answered;

  const save = (): void => {
    const x = ctx.current;
    if (!x) return;
    app.drafts.saveDraft(x.pid, x.key, { plan: x.plan, snapshot: x.run.snapshot() });
  };

  /** A quick double tap on the big button runs once (the second tap would land on the next step's button). */
  const guard = (): boolean => {
    const t = performance.now();
    if (t - lastPrimary.current < 650) return false;
    lastPrimary.current = t;
    return true;
  };

  // ───────────── reading aloud when a step appears ─────────────
  useEffect(() => {
    if (!seq || !run || phase.kind !== 'run') return;
    const s = run.current();
    const voice = app.game.store.get().settings.voice;
    if (!voice) return;
    const t = setTimeout(() => {
      if (s.kind === 'teach') { if (big) sayCard(s.card); return; }
      if (s.kind !== 'question' || s.answered) return;
      if (s.passage && !readSeen.includes(s.passage.id)) return; // the reading page comes first
      const q = s.item.question;
      if (big) speak(speakOf({ prompt: q }, langs));
      else if (q.autoSay && q.say) speak([q.say]);
    }, 380);
    return () => clearTimeout(t);
  }, [seq, phase.kind, readSeen.length]);

  // the 3D scenes of the whole lesson, in the order they come: each is ready before its step
  useEffect(() => {
    const plan = ctx.current?.plan;
    if (phase.kind !== 'run' || !plan) return;
    const list: (VisualSpec | undefined)[] = [
      ...plan.teach.flatMap(t => [t.visual, ...(t.words ?? []).map(w => w.visual)]),
      ...plan.items.flatMap(it => [plan.passages?.find(p => p.id === it.question.passage)?.visual, it.question.visual]),
    ];
    for (const id of scenesOf(list)) {
      const req = sceneRequest(pictures, id);
      if (req) app.world.renderThumb(req).catch(() => { /* asked again when it is on screen */ });
    }
  }, [phase.kind, pictures]);

  // the voice of what this step can say
  useEffect(() => {
    if (!seq || !run || phase.kind !== 'run') return;
    const s = run.current(), prepare = (list: Speak[]): void => app.audio.prepare(list);
    if (s.kind === 'teach') { prepare(speakOf({ teach: s.card }, langs)); return; }
    if (s.kind !== 'question') return;
    const q = s.item.question;
    prepare([
      ...(s.passage && !readSeen.includes(s.passage.id) ? speakOf({ passage: s.passage, sheet: s.sheet }, langs) : []),
      ...speakOf({ prompt: q }, langs),
      ...spokenChoices(q).flatMap(option => speakOf({ option }, langs)),
      ...(q.explain ? speakOf({ note: q.explain }, langs) : []),
    ]);
  }, [seq, phase.kind]);

  // a new step starts at the top of the page
  useEffect(() => { scrollRef.current?.scrollTo?.({ top: 0 }); }, [seq]);
  // and shows as much as it can without scrolling
  useSnug(scrollRef, `${phase.kind} ${seq} ${readingFirst} ${wide} ${roomy}`);

  // ───────────── actions ─────────────
  const submit = (answer: unknown): void => {
    const x = ctx.current;
    if (!x) return;
    const s = x.run.current();
    if (s.kind !== 'question' || s.answered) return;
    const o = x.run.answer(answer, Date.now());
    if (o.ignored) return;
    if (o.record) {
      const r = app.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry);
      if (!r.ok) app.ok(r);
    }
    save(); // same tick as the record: a reload never records an item twice
    const final = !o.reveal || o.ok || !o.comesBack;
    if (final) {
      const firstTry = o.reveal ? !!o.ok && s.comeback === 0 && !s.hintUsed : false;
      setMarks(m => [...m, firstTry ? 'star' : 'dot']);
    }
    if (o.reveal) {
      app.audio.sfx(o.ok ? 'correct' : 'wrong');
      if (o.ok) {
        const btn = document.querySelector('.s-lesson .s-lesson__foot');
        if (s.comeback === 0 && !s.hintUsed) confetti({ origin: btn ?? undefined, count: 26 });
      }
    } else {
      app.audio.sfx('tap');
    }
    refresh();
    // the right answer is shown in the widget: keep it in view above the panel
    setTimeout(() => {
      const w = scrollRef.current?.querySelector('.s-lesson__answer');
      if (w && typeof w.scrollIntoView === 'function' && !wide) w.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 80);
  };

  const check = (): void => {
    if (!guard()) return;
    if (pending.current === null || pending.current === undefined) return;
    submit(pending.current);
  };

  const advance = (): void => {
    if (!guard()) return;
    const x = ctx.current;
    if (!x) return;
    const s = x.run.current();
    if (s.kind === 'done') { finish(); return; }
    if (s.kind === 'question' && !s.answered) return;
    stopSpeaking(app);
    x.run.next(Date.now());
    if (s.kind === 'teach' && s.lastOfSkill && s.skill) {
      const r = app.actions.markTaught(s.skill);
      if (!r.ok) app.ok(r);
    }
    save();
    pending.current = null;
    setChosen(null);
    setReady(false);
    setHint(null);
    setResumedNote(false);
    if (x.run.isDone()) { finish(); return; }
    setSeq(n => n + 1);
  };

  const finish = (): void => {
    const x = ctx.current;
    if (!x || finished.current) return;
    const pid = x.pid;
    finished.current = true;
    stopSpeaking(app);
    const save0 = app.game.store.get();
    const env = app.game.env();
    const me = save0.profiles[pid];
    const before = { pearls: me?.wallet.pearls ?? 0, stars: me?.wallet.stars ?? 0 };
    const result = app.learning.summarize(x.plan, x.run.answers(), x.run.startedAt, Date.now());
    // the quest must still be this lesson (a parent may have re-planned the day meanwhile)
    let questId = x.questId;
    let replanned = false, already = false;
    if (questId) {
      const card = studyToday(save0, env, pid)?.cards.find(cc => cc.id === questId);
      if (card && card.key === x.key && card.status !== 'open') already = true;
      else if (!card || card.key !== x.key) { questId = null; replanned = true; }
    }
    let reward: SummaryData['reward'] = null;
    let extra = !questId;
    if (!already) {
      const r = app.actions.finishStudy(questId, result);
      if (r.ok) { reward = r.value.reward; extra = r.value.extra; }
      else if (r.error === 'already_done') already = true;
      else app.ok(r);
    }
    app.drafts.clearDraft(pid, x.key);
    const after = studyToday(app.game.store.get(), app.game.env(), pid);
    setPhase({
      kind: 'summary',
      data: {
        result, reward, extra, already, replanned,
        missed: x.run.missed(),
        showGrade: save0.family.options.showGradeToChild,
        before, extraLeft: after?.extraLeft ?? 0,
      },
    });
    app.audio.sfx('questDone');
  };

  const useHintNow = (): void => {
    const x = ctx.current;
    if (!x) return;
    const h = x.run.useHint();
    if (!h) return;
    save();
    app.audio.sfx('hint');
    setHint(h);
    refresh();
  };

  const readDone = (): void => {
    if (!guard() || !passage) return;
    stopSpeaking(app);
    setReadSeen(r => [...r, passage.id]);
  };

  const askLeave = (): void => {
    if (phase.kind !== 'run') { close(); return; }
    setLeaving(true);
  };
  const leave = (): void => {
    setLeaving(false);
    save();
    stopSpeaking(app);
    close();
  };

  // Escape and Android back behave like the X: ask first while a lesson is running.
  const leaveRef = useRef(askLeave);
  leaveRef.current = askLeave;
  const phaseRef = useRef(phase.kind);
  phaseRef.current = phase.kind;
  useEffect(() => {
    const mine = (): boolean => app.ui.top()?.id === 'lesson' && phaseRef.current === 'run'
      && !document.querySelector('.k-sheet-root, .k-coach-root');
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || !mine()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      leaveRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    // Android back asks before leaving, like the X (see app/back.ts for why it is not a listener here)
    const off = onBack(() => { if (!mine()) return false; leaveRef.current(); return true; });
    return () => { window.removeEventListener('keydown', onKey, true); off(); };
  }, [app]);

  const speakChoice = (ch: ChoiceLike): void => speak(speakOf({ option: ch }, langs));

  // ───────────── render ─────────────
  const subject = c?.plan.subject ?? (phase.kind === 'already' ? phase.subject : undefined)
    ?? (props.practice ? app.learning.lib.pack(props.practice.packId)?.subject : undefined);
  const tone = subjectTone(subject);
  const name = profile?.name ?? '';

  const top = (
    <header class="s-lesson__top" data-toast-under>
      <IconButton icon="close" label="Salir de la lección" size="md" onClick={askLeave} sound="close" class="s-lesson__x" />
      {c && phase.kind === 'run' ? (
        <Pips teach={c.plan.teach.length} at={c.plan.teachAt} teachDone={step?.kind === 'teach' ? step.index : step?.kind === 'question' ? step.cards : c.plan.teach.length} card={step?.kind === 'teach'}
          items={c.plan.items.length} marks={marks} />
      ) : (
        <span class="s-lesson__heading"><Icon name={subjectIcon(subject)} size={28} /><span class="s-lesson__heading-t">{c?.title ?? (phase.kind === 'already' ? phase.title : 'Lección')}</span></span>
      )}
      {step?.kind === 'question' && step.hintAvailable && !readingFirst ? (
        <IconButton icon="hint" label="Una pista" size="md" onClick={useHintNow} sound={false} class="s-lesson__hint" />
      ) : <span class="s-lesson__hint-gap" aria-hidden="true" />}
    </header>
  );

  if (phase.kind !== 'run' && phase.kind !== 'summary') {
    return (
      <div class={cx('s-lesson', `tone-${tone}`, big ? 'is-peque' : 'is-grande', roomy && 'is-roomy')}>
        {top}
        <div class="s-lesson__scroll">
          <div class="s-lesson__center">
            {phase.kind === 'loading' ? (
              <div class="s-lesson__loading"><Spinner size="lg" label={TEXT.loading} showLabel /></div>
            ) : phase.kind === 'gone' ? (
              <EmptyState icon="book" title={phase.title} text={phase.text} action={<Button icon="back" onClick={close}>Volver</Button>} class="s-lesson__empty" />
            ) : (
              <EmptyState icon="trophy" title="¡Esta lección ya está hecha!" text={`${phase.title}${phase.stars ? ` · ${'★'.repeat(phase.stars)}` : ''}. Tus premios ya son tuyos.`}
                action={<Button icon="check" variant="good" onClick={close}>¡Listo!</Button>} class="s-lesson__empty" />
            )}
          </div>
        </div>
      </div>
    );
  }

  if (phase.kind === 'summary' && c) {
    return inPictures(
      <div class={cx('s-lesson s-lesson--summary', `tone-${tone}`, big ? 'is-peque' : 'is-grande', roomy && 'is-roomy')}>
        {top}
        <div class="s-lesson__scroll" ref={scrollRef}>
          <Summary data={phase.data} npc={c.npc} npcName={c.npcName} name={name} promptLang={c.plan.promptLang} />
        </div>
        <footer class="s-lesson__foot s-lesson__foot--center">
          <Button size="lg" variant="good" icon="check" onClick={() => { if (guard()) close(); }} class="s-lesson__primary">{TEXT.done}</Button>
        </footer>
      </div>
    );
  }

  if (!c || !step || step.kind === 'done') return <div class={cx('s-lesson', `tone-${tone}`)}>{top}</div>;

  // ── a teach card ──
  if (step.kind === 'teach') {
    return inPictures(
      <div class={cx('s-lesson', `tone-${tone}`, big ? 'is-peque' : 'is-grande', roomy && 'is-roomy')}>
        {top}
        <div class="s-lesson__scroll" ref={scrollRef}>
          <div class={cx('s-lesson__single', step.card.words ? 'has-words' : step.card.visual && 'has-pic')} key={`t${seq}`}>
            <Teacher npc={c.npc} name={c.npcName} big={big}>
              {resumedNote && <span class="s-lesson__again is-resume"><Icon name="book" size={16} /> {TEXT.resumed}</span>}
              <p class="s-lesson__prompt is-ask">{step.part > 0 ? '¡Una cosa más!' : step.midway ? '¡Vas muy bien! Ahora, otro tema.' : `¡Hola, ${name}! Mira esto.`}</p>
            </Teacher>
            <TeachCardView card={step.card} index={step.part} total={step.parts} onSpeak={() => sayCard(step.card)}
              words={step.card.words && <TeachWords card={step.card} lit={lit} onSay={i => sayWord(step.card, i)} />} />
          </div>
        </div>
        <footer class="s-lesson__foot s-lesson__foot--center">
          <Button size="lg" variant="good" icon="check" onClick={advance} class="s-lesson__primary">{TEXT.understood}</Button>
        </footer>
        <LeaveDialog open={leaving} onStay={() => setLeaving(false)} onLeave={leave} />
      </div>
    );
  }

  // ── a question ──
  const q = step.item.question;
  const p = step.presentation;
  const o: AnswerOutcome | null = step.answered;
  const result = o && o.reveal ? { ok: !!o.ok, correct: o.correct !== undefined ? o.correct : correctAnswer(q) } : null;
  const shownHint = hint ?? (step.hintUsed ? q.hint ?? null : null);
  // match, sort and order show the right answer in the widget itself: a line would only repeat it
  const answerLine = o && o.reveal && !o.ok && !['match', 'sort', 'order'].includes(q.type) ? answerText(q, o.correct, c.plan.promptLang) : '';
  const promptSpeak = () => speak(speakOf({ prompt: q }, langs));

  if (readingFirst && passage) {
    return inPictures(
      <div class={cx('s-lesson', `tone-${tone}`, big ? 'is-peque' : 'is-grande', roomy && 'is-roomy')}>
        {top}
        <div class="s-lesson__scroll" ref={scrollRef}>
          <div class="s-lesson__single s-lesson__single--read" key={`r${passage.id}`}>
            <ReadingPage passage={passage} sheet={sheet?.map(g => (g.state === 'now' ? { ...g, state: 'open' as const } : g))} onSpeak={() => speak(speakOf({ passage, sheet }, langs))} />
          </div>
        </div>
        <footer class="s-lesson__foot s-lesson__foot--center">
          <Button size="lg" variant="good" icon="check" onClick={readDone} class="s-lesson__primary">{TEXT.readDone}</Button>
        </footer>
        <LeaveDialog open={leaving} onStay={() => setLeaving(false)} onLeave={leave} />
      </div>
    );
  }

  const sideReading = wide && !!passage;
  // the gap in turn: the option being chosen, and then the right word
  const gapWordAt = (i: unknown): string => (q.type === 'mcq' && typeof i === 'number' ? choiceText(q.options[i]) : '');
  const gapNow: GapNow | undefined = sheet && (result ? { word: gapWordAt(result.correct), state: 'right' } : { word: gapWordAt(o ? pending.current : chosen), state: 'open' });
  const page = passage && (sideReading || sheet) ? (
    <ReadingPage passage={passage} compact sheet={sheet} now={gapNow} onSpeak={() => speak(speakOf({ passage, sheet }, langs))} />
  ) : null;
  // a sum in columns: the answer is written in the boxes of the picture itself
  const boxes = q.type === 'number' ? columnEntryOf(q) : null;
  const scene = q.visual?.kind === 'picture';
  const stimulus = (q.visual || (q.say && !q.visual)) ? (
    <div class={cx('s-lesson__stim', q.visual && `is-${q.visual.kind}`, boxes && 'is-entry')}>
      {q.visual && (boxes
        ? <ColumnEntryPicture entryKey={`q${seq}`} op={boxes.op} a={boxes.a} b={boxes.b} locked={!!o} result={result} />
        : <Visual v={q.visual} size={q.visual.kind === 'emoji' ? 'xl' : 'lg'} />)}
      {q.say && (
        <button type="button" class={cx('s-lesson__listen', !q.visual && 'is-alone')} onClick={() => speak([q.say!])} aria-label="Escuchar otra vez">
          <Icon name="speaker" size={q.visual ? 28 : 40} />
          {!q.visual && <span>Escuchar</span>}
        </button>
      )}
    </div>
  ) : null;

  const comeback = step.comeback > 0 && !o;
  const teacher = (
    <Teacher npc={c.npc} name={c.npcName} big={big} onSpeak={promptSpeak} speakLabel="Escuchar la pregunta"
      extra={shownHint ? <p class="s-lbubble__hint"><Icon name="hint" size={22} /> <span><Said text={shownHint} own /></span></p> : undefined}>
      {resumedNote ? <span class="s-lesson__again is-resume"><Icon name="book" size={16} /> {TEXT.resumed}</span>
        : comeback && <span class="s-lesson__again"><Icon name="refresh" size={16} /> Otra vez</span>}
      <Prompt text={q.prompt} lang={q.lang ?? c.plan.promptLang} own={!q.lang || q.lang === c.plan.promptLang} soft={!!sheet || (scene && p.type !== 'mcq' && p.type !== 'tf' && p.type !== 'number')} />
    </Teacher>
  );
  const readingButton = passage && !page ? (
    <Button variant="secondary" size="sm" icon="lectura" onClick={() => setReadingSheet(true)} class="s-lesson__seeread">{TEXT.seeReading}</Button>
  ) : null;

  const exam = c.plan.mode === 'exam';
  const foot = o ? (
    <FeedbackPanel outcome={o} answerLine={answerLine} onNext={advance}
      onSpeak={() => speak([o.feedback, o.explain].flatMap(t => (t ? speakOf({ note: t }, langs) : [])))} />
  ) : selfSubmitting(p) ? (
    <div class="s-lesson__tip"><Icon name="hand" size={24} /> {TEXT.memoryTip}</div>
  ) : (
    <Button size="lg" variant={ready ? 'primary' : 'secondary'} icon={exam ? 'pencil' : 'check'} disabled={!ready} onClick={check} class={cx('s-lesson__primary', ready && 'is-ready')}>
      {TEXT.check}
    </Button>
  );

  return inPictures(
    <div class={cx('s-lesson', `tone-${tone}`, big ? 'is-peque' : 'is-grande', wide && 'is-wide', roomy && 'is-roomy', o && 'has-feedback', `is-w-${p.type}`, boxes && 'is-boxes', sideReading && 'has-side-reading', sheet && 'has-sheet', scene && 'has-scene', q.visual?.kind === 'thing' && 'has-thing', p.type === 'mcq' && p.options.length > 2 && p.options.some(x => !x.visual && [...(x.text ?? '')].length > 8) && 'has-rows')}>
      {top}
      <div class="s-lesson__scroll" ref={scrollRef}>
        <div class="s-lesson__stage" key={`q${seq}`}>
          <div class="s-lesson__ask">
            {teacher}
            {page ?? (
              <>
                {readingButton}
                {stimulus}
              </>
            )}
            {page && stimulus}
          </div>
          <div class="s-lesson__answer">
            <AnswerWidget
              key={`w${seq}`}
              p={p}
              q={q}
              big={big}
              locked={!!o}
              result={result}
              promptLang={c.plan.promptLang}
              targetLang={c.plan.targetLang}
              onChange={a => { pending.current = a; setReady(a !== null && a !== undefined); if (sheet) setChosen(a); }}
              onSubmit={a => submit(a)}
              speakChoice={speakChoice}
              entryKey={`q${seq}`}
            />
          </div>
        </div>
      </div>
      <footer class={cx('s-lesson__foot', o && 's-lesson__foot--panel')} key={o ? 'fb' : 'btn'}>{foot}</footer>
      {passage && (
        <Sheet open={readingSheet} onClose={() => setReadingSheet(false)} title={passage.title ?? 'La lectura'} icon="lectura" iconTone="lilac" size="lg"
          footer={<Button block onClick={() => setReadingSheet(false)} icon="back">Volver a la pregunta</Button>}>
          <ReadingPage passage={{ ...passage, title: undefined }} compact onSpeak={() => speak(speakOf({ passage }, langs))} />
        </Sheet>
      )}
      <LeaveDialog open={leaving} onStay={() => setLeaving(false)} onLeave={leave} />
    </div>
  );
}

function LeaveDialog({ open, onStay, onLeave }: { open: boolean; onStay: () => void; onLeave: () => void }) {
  return (
    <ConfirmDialog open={open} title={TEXT.leaveTitle} message={TEXT.leaveText} icon="book" iconTone="sky"
      confirmLabel={TEXT.leaveYes} cancelLabel={TEXT.leaveNo} confirmVariant="secondary" onConfirm={onLeave} onCancel={onStay} />
  );
}

/** Pips of the items already finished (a restored run: in plan order). */
function marksOf(run: SessionRun): PipMark[] {
  return run.answers().map(a => (run.plan.mode !== 'exam' && isFirstTry(a) ? 'star' : 'dot'));
}

defineScreen({ id: 'lesson', layout: 'full', ownsRewards: true, component: LessonScreen });

