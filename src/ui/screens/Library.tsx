/**
 * Biblioteca Mágica (`library`, bare over the live world, mode 'library'): the stories fly round the
 * hall, the child calls one, and it lands and opens as a pop-up book. The screen owns every rule; the
 * world draws what it is told (`world.library`) and says what was touched (`libraryTap`).
 *
 *   shelf  the shelves: every cover, what was read, the books still flying loose, each shelf's prize
 *   pick   the book in front: its title in both languages, how long it is, what reading it pays
 *   read   a page: its text (marked words say their English), "Escuchar", back and next. A book in English is
 *          told in English, and "¿Qué dice?" turns the page into Spanish for as long as they want
 *   quiz   two or three questions. A wrong answer opens the page that tells, then asks again
 *   chapter  (stories with chapters) one is over: its moon lights up; go on, or another day
 *   done   the card: the stamp, what was paid (`finishStory`, once), the shelf's prize
 *
 * Leaving halfway keeps the page in mind until the app is closed ("Seguir en la página 4"). A story with
 * chapters is for several days: its place is saved (`markStory`), and each chapter ends with its own questions.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MarkResult, StoryResult } from '../../core/library';
import { library, pet as petOf, readAloud, storyFamily, type ShelfInfo, type StoryInfo } from '../../core/selectors';
import { dressed } from '../../core/dye';
import { petLook } from '../../data/pets';
import { loadStory, type Story } from '../../data/stories';
import { familyCast, familyNames } from '../../data/stories/family';
import { perchOf } from '../../data/stories/perches';
import { plainText, storyText, textSegs, unnamedText } from '../../data/stories/read';
import type { LibraryCue } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { Button, Icon, IconButton, confetti, cx, prefersReducedMotion, toast, uiSound } from '../kit';
import { NpcPortrait } from './shop/parts';
import { leaveLibrary } from './library/enter';
import { chapterAt, chapterSpan, markPage, moonOn, questionsOf } from './library/chapters';
import { BookPic, ChapterCard, DoneCard, Moons, PickCard, Ribbon, Shelf, StoryText, TongueTab } from './library/parts';
import './Library.css';

export type LibraryPhase = 'shelf' | 'pick' | 'read' | 'quiz' | 'chapter' | 'done';

const sideways = (w: number, h: number): boolean => w > h;
const short = (h: number): boolean => h < 560;

/** Where each reader left each short story (page from 1), until the app is closed. */
const bookmarks = new Map<string, number>();

/** `set`: which of the story's questions are asked now; `q` counts in it. */
interface Quiz { set: number[]; q: number; order: string[][]; tried: string[]; right: number; missed: boolean; look: boolean; yes: boolean }

/** A story with chapters, as it goes in this reading: chapters finished and the answers to their questions. */
interface Run { done: number; right: number; of: number }
const NEW_RUN: Run = { done: 0, right: 0, of: 0 };
/** What was tapped before the eye could see it was not meant. */
const HURRY_MS = 500;

const shuffled = (a: string[]): string[] => {
  const o = a.slice();
  for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [o[k], o[j]] = [o[j]!, o[k]!]; }
  return o;
};

function LibraryScreen({ props, close }: ScreenComponentProps<'library'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? library(s, env, pid) : null), [pid]);
  const me = useSave((s, env) => {
    const p = pid ? s.profiles[pid] : undefined;
    if (!p) return null;
    const q = petOf(s, env, p.id);
    return { name: p.name, avatar: p.avatar, outfit: dressed(s, p.id), pet: q && q.state === 'pet' && q.species ? { look: petLook(q.species, q.variant, q.grow), outfit: q.drawn } : null };
  }, [pid]);
  const kin = useSave(s => storyFamily(s), []);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const voice = useSave(s => s.settings.voice, []);
  const reduced = prefersReducedMotion();

  const [phase, setPhaseState] = useState<LibraryPhase>(props.story ? 'pick' : 'shelf');
  const [id, setId] = useState<string | null>(props.story ?? null);
  const [caught, setCaught] = useState(!!props.caught);
  const [story, setStory] = useState<Story | null>(null);
  const [page, setPageState] = useState(1);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [result, setResult] = useState<StoryResult | null>(null);
  const [run, setRunState] = useState<Run>(NEW_RUN);
  const [ended, setEnded] = useState<{ n: number; before: number; res: MarkResult | null } | null>(null);
  /** The book in front with its text: it says which chapter the mark is in. */
  const [peek, setPeek] = useState<Story | null>(null);
  const [saying, setSaying] = useState<number | null>(null);
  const [word, setWord] = useState<{ key: number; es: string; en: string } | null>(null);
  /** A book in English: this page (or question) is being shown in Spanish. */
  const [inSpanish, setInSpanish] = useState(false);

  const all = info?.shelves.flatMap(s => s.stories) ?? [];
  const sel = id ? all.find(s => s.id === id) ?? null : null;
  const english = sel?.lang === 'en';
  const family = familyCast(kin), names = familyNames(family, me?.name ?? '');

  // what the world's events and the timers see
  const live = useRef({ phase, page, story, quiz, run });
  live.current = { phase, page, story, quiz, run };
  const shownAt = useRef(0);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = (): void => { timers.current.forEach(clearTimeout); timers.current = []; };
  const cue = (c: LibraryCue): void => { try { app.world.library(c); } catch { /* the world only draws */ } };
  const hush = (): void => { app.audio.stopSay(); setSaying(null); };
  const setPhase = (p: LibraryPhase): void => { live.current.phase = p; setPhaseState(p); setInSpanish(false); };
  const setRun = (r: Run): void => { live.current.run = r; setRunState(r); };
  const hurried = (): boolean => performance.now() - shownAt.current < HURRY_MS;

  // ── who reads and which books are on the wing ──
  const shown = JSON.stringify([all.filter(s => s.open).map(s => [s.id, s.times > 0]), me?.avatar, me?.outfit, me?.pet, kin]);
  useLayoutEffect(() => {
    if (!me) return;
    app.world.setLibrary({
      books: all.filter(s => s.open).map(s => ({ id: s.id, cover: s.cover, read: s.times > 0, en: s.lang === 'en' })),
      you: { avatar: me.avatar, outfit: me.outfit }, pet: me.pet, family,
    });
  }, [shown]);
  useEffect(() => {
    if (props.story) cue({ op: 'pick', id: props.story });
    return () => { clearTimers(); app.audio.stopSay(); if (app.ui.get().cover) app.ui.set({ cover: null }); };
  }, []);

  // ── shelf and pick ──
  const pick = (s: StoryInfo): void => {
    if (busy.current) return;
    uiSound('tap');
    setCaught(false); setId(s.id); setWord(null);
    cue(s.open ? { op: 'pick', id: s.id } : { op: 'shelf' });
    setPhase('pick');
    if (s.open) { void loadStory(s.id); later(420, () => { if (live.current.phase === 'pick') app.say(storyText(s.title, names), s.lang ?? 'es'); }); }
  };
  useEffect(() => {
    setPeek(null);
    if (!id || !sel?.parts || !sel.open) return;
    let here = true;
    void loadStory(id).then(st => { if (here) setPeek(st); });
    return () => { here = false; };
  }, [id, sel?.open]);
  const toShelf = (): void => {
    clearTimers(); hush(); busy.current = false;
    cue({ op: 'shelf' });
    setStory(null); setQuiz(null); setEnded(null); setResult(null); setId(null); setWord(null); setCaught(false);
    setPhase('shelf');
  };
  /** Off the page: the book closes and flies again, and its card stays (with the page to go on from). */
  const toPick = (): void => {
    clearTimers(); hush(); busy.current = false;
    cue({ op: 'shelf' });
    setStory(null); setQuiz(null); setEnded(null); setWord(null);
    if (id) later(700, () => { if (live.current.phase === 'pick') cue({ op: 'pick', id }); });
    setPhase('pick');
  };
  const back = (): void => {
    if (phase === 'shelf' || phase === 'done') { hush(); leaveLibrary(app, close); } else if (phase === 'pick') toShelf(); else toPick();
  };

  // ── read ──
  const markKey = `${pid}:${id}`;
  const tale = !!sel?.parts;
  const place = tale ? sel!.mark?.page ?? null : bookmarks.get(markKey) ?? null;
  /** Writes down where they are in a story with chapters (null: it could not, and nothing was paid). */
  const mark = (st: Story, n: number, r: Run): MarkResult | null => {
    const w = app.actions.markStory(st.id, { page: markPage(st, n, r.done), chapter: r.done, right: r.right, of: r.of });
    return w.ok ? w.value : null;
  };
  const start = (from: number): void => {
    if (!sel?.open || busy.current || (tale && hurried())) return;
    const m = tale && from > 1 ? sel.mark : null;
    busy.current = true;
    hush();
    void loadStory(sel.id).then(st => {
      busy.current = false;
      if (live.current.phase !== 'pick') return;
      if (!st) { app.audio.sfx('error'); toast({ text: 'Este libro no quiso abrir. Inténtalo otra vez con internet.', icon: 'book', tone: 'peach', id: 'library' }); return; }
      const n = Math.min(Math.max(1, from), st.pages.length);
      if (st.chapters) {
        setRun(m ? { done: chapterAt(st, n), right: m.right, of: m.of } : NEW_RUN);
        if (!m && sel.mark) mark(st, 1, NEW_RUN);
      }
      setStory(st); setPageState(n); setWord(null); setCaught(false);
      cue({ op: 'open', story: st, page: n });
      setPhase('read');
      if (aloud) later(reduced ? 900 : 2300, () => tellPage(st, n));
    });
  };
  // the recorded voice of what comes next: this page with its words, the one after, or the questions
  useEffect(() => {
    if (!story || (phase !== 'read' && phase !== 'quiz')) return;
    const at = phase === 'read' ? [page, page + 1].flatMap(n => story.pages[n - 1] ?? []) : [];
    const lang: 'es' | 'en' = story.lang ?? 'es';
    app.audio.prepare([
      ...at.map(p => ({ text: plainText(p.text, names), plain: unnamedText(p.text), lang, ...(lang === 'es' ? { who: 'cuento' } : {}) })),
      ...at.slice(0, 1).flatMap(p => textSegs(p.text, names)).flatMap(s => (s.en ? [{ text: lang === 'en' ? s.text : s.en, lang: 'en' as const }] : [])),
      ...(phase === 'quiz' || closes(story, page, run) ? questionsOf(story, chapterAt(story, page)).map(i => ({ text: storyText(story.quiz[i]!.ask, names), lang })) : []),
    ]);
  }, [story, page, phase]);
  const tellPage = (st: Story, n: number, meaning = false): void => {
    const p = st.pages[n - 1]!, follow = { onWord: (i: number) => setSaying(i), onEnd: () => setSaying(null) };
    setSaying(-1);
    if (st.lang !== 'en') app.audio.say(plainText(p.text, names), 'es', { who: 'cuento', plain: unnamedText(p.text), ...follow });
    else if (meaning) app.audio.say(p.es ?? '', 'es', follow);
    else app.audio.say(plainText(p.text, names), 'en', follow);
  };
  const listen = (): void => {
    if (!story) return;
    if (saying !== null) { hush(); return; }
    tellPage(story, page, inSpanish);
  };
  /** "¿Qué dice?": the page, or the question, in Spanish and back. */
  const turnTongue = (): void => {
    const st = live.current.story, q = live.current.quiz, to = !inSpanish;
    if (!st) return;
    hush(); uiSound('tap'); setWord(null); setInSpanish(to);
    if (!aloud) return;
    if (q && !q.look) { const it = st.quiz[q.set[q.q]!]!; app.say(to ? it.es ?? '' : it.ask, to ? 'es' : 'en'); } else tellPage(st, live.current.page, to);
  };
  const goPage = (n: number): void => {
    const st = live.current.story;
    if (!st || n < 1 || n > st.pages.length || n === live.current.page) return;
    clearTimers(); hush(); setWord(null); setInSpanish(false);
    live.current.page = n; setPageState(n);
    if (st.chapters) mark(st, n, live.current.run); else bookmarks.set(markKey, n);
    cue({ op: 'page', n });
    if (aloud) later(1150, () => tellPage(st, n));
  };
  /** Does this page end what is being read? (Not in a chapter already finished: then it is only a look back.) */
  const closes = (st: Story, n: number, r: Run): boolean => {
    const c = chapterAt(st, n);
    return n === chapterSpan(st, c).to && (!st.chapters || c >= r.done);
  };
  const next = (): void => {
    const st = live.current.story;
    if (!st || live.current.phase !== 'read' || (st.chapters && hurried())) return;
    if (closes(st, live.current.page, live.current.run)) startQuiz(st); else goPage(live.current.page + 1);
  };
  const prev = (): void => { if (live.current.phase === 'read') goPage(live.current.page - 1); };

  const sayWord = (es: string, en: string, point: boolean): void => {
    hush();
    setWord(w => ({ key: (w?.key ?? 0) + 1, es, en }));
    if (point) cue({ op: 'point', word: en });
    app.say(en, 'en');
  };
  // (the bubble goes away by itself)
  useEffect(() => { if (!word) return; const t = setTimeout(() => setWord(null), 3200); return () => clearTimeout(t); }, [word?.key]);

  const tapped = useRef<(e: { kind: 'book'; id: string } | { kind: 'word'; es: string; en: string } | { kind: 'swipe'; by: 1 | -1 }) => void>(() => { /* set below */ });
  tapped.current = e => {
    const p = live.current.phase;
    if (e.kind === 'book') { const s = all.find(q => q.id === e.id); if (s && (p === 'shelf' || (p === 'pick' && e.id !== id))) pick(s); else if (p === 'pick' && s?.open) start(place ?? 1); }
    else if (e.kind === 'swipe') { if (p === 'read') { if (e.by > 0) next(); else prev(); } }
    else if (p === 'read' || p === 'quiz') sayWord(e.es, e.en, false);
  };
  useEffect(() => app.world.on('libraryTap', e => tapped.current(e)), []);
  const keys = useRef<(e: KeyboardEvent) => void>(() => { /* set below */ });
  keys.current = e => { if (phase !== 'read') return; if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
  useEffect(() => { const on = (e: KeyboardEvent): void => keys.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  // ── quiz ──
  const askNow = (st: Story, q: Quiz): void => { setInSpanish(false); if (aloud) later(500, () => app.say(storyText(st.quiz[q.set[q.q]!]!.ask, names), st.lang ?? 'es')); };
  const startQuiz = (st: Story): void => {
    clearTimers(); hush(); setWord(null);
    const set = questionsOf(st, chapterAt(st, live.current.page));
    if (st.chapters && !set.length) { endPart(st, 0, 0); return; }
    const q: Quiz = { set, q: 0, order: set.map(i => shuffled([st.quiz[i]!.right, ...st.quiz[i]!.wrong])), tried: [], right: 0, missed: false, look: false, yes: false };
    setQuiz(q); setPhase('quiz');
    askNow(st, q);
  };
  const answer = (text: string): void => {
    const st = story, q = live.current.quiz;
    if (!st || !q || q.look || q.yes || busy.current || q.tried.includes(text) || hurried()) return;
    const it = st.quiz[q.set[q.q]!]!;
    if (text !== it.right) {
      app.audio.sfx('hint');
      setQuiz({ ...q, tried: [...q.tried, text], missed: true, look: true }); setInSpanish(false);
      later(500, () => { if (live.current.page !== it.page) { live.current.page = it.page; setPageState(it.page); cue({ op: 'page', n: it.page }); } });
      return;
    }
    busy.current = true;
    app.audio.sfx('correct');
    cue({ op: 'cheer' });
    const right = q.right + (q.missed ? 0 : 1);
    setQuiz({ ...q, right, yes: true });
    later(reduced ? 700 : 1250, () => {
      busy.current = false;
      if (q.q + 1 < q.set.length) { const n: Quiz = { ...q, q: q.q + 1, right, tried: [], missed: false, look: false, yes: false }; setQuiz(n); askNow(st, n); } else endPart(st, right, q.set.length);
    });
  };
  /** The questions are over: of a chapter (its card comes) or of the whole story. */
  const endPart = (st: Story, right: number, of: number): void => {
    const was = live.current.run, all: Run = { done: was.done + 1, right: was.right + right, of: was.of + of };
    if (!st.chapters) { finish(st, right, of); return; }
    if (all.done >= st.chapters.length) { finish(st, all.right, all.of); return; }
    clearTimers(); hush(); setWord(null);
    const last = chapterSpan(st, was.done).to;
    setRun(all);
    setEnded({ n: was.done, before: moonOn(st, last), res: mark(st, last + 1, all) });
    setQuiz(null);
    setPhase('chapter');
    app.audio.sfx('success');
    cue({ op: 'cheer' });
  };
  const goOn = (): void => {
    const st = live.current.story;
    if (!st || live.current.phase !== 'chapter' || hurried()) return;
    uiSound('tap');
    setPhase('read');
    goPage(chapterSpan(st, live.current.run.done).from);
    setEnded(null);
  };
  const finish = (st: Story, right: number, of: number): void => {
    const r = app.actions.finishStory(st.id, right, of);
    if (!r.ok) { app.ok(r); toShelf(); return; } // changed on another device: nothing was paid
    bookmarks.delete(markKey);
    setResult(r.value);
    setPhase('done');
    app.audio.sfx(r.value.first ? 'questDone' : 'success');
    cue({ op: 'cheer' });
    if (r.value.first) confetti();
    if (r.value.shelfDone) later(900, () => { app.audio.sfx('unlock'); confetti(); });
  };

  // the hall is framed in what the panel leaves free
  const panel = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // counted from the first picture that shows them, so it holds on a slow device too
    shownAt.current = Infinity;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { shownAt.current = performance.now(); }); });
    return () => cancelAnimationFrame(raf);
  }, [phase, quiz?.q, quiz?.look]);
  useLayoutEffect(() => {
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight, el = panel.current;
      if (!el || !el.offsetWidth) return;
      // where it will be: the panel is still sliding in, and that does not count
      const left = el.offsetLeft, top = el.offsetTop;
      const side = sideways(w, h);
      const cover = side ? { top: short(h) ? 34 : 60, right: Math.round(w - left + 8) } : { top: 64, bottom: Math.round(h - top + 6) };
      root.current?.style.setProperty('--panel', `${Math.round(side ? w - left : h - top)}px`);
      if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(cover)) app.ui.set({ cover });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [phase]);

  if (!pid || !info || !me) return null;
  const pages = story?.pages.length ?? 0;
  const ask = story && quiz ? story.quiz[quiz.set[quiz.q]!]! : null;
  const chapters = story?.chapters, at = story ? chapterAt(story, page) : 0, span = story ? chapterSpan(story, at) : { from: 1, to: 1 };
  const closing = !!story && closes(story, page, run);
  const loose = info.wild ? all.find(s => s.id === info.wild) ?? null : null;
  const near = (sid: string): string => perchOf(sid, app.game.env().day).near;

  return (
    <div class={cx('s-lib', `is-${phase}`, reduced && 'is-reduced')} ref={root} data-state={phase} data-story={id ?? undefined} data-page={story ? page : undefined}>
      <div class="s-lib__top">
        <IconButton icon="back" label={phase === 'shelf' || phase === 'done' ? 'Salir' : phase === 'pick' ? 'Ver todos los libros' : 'Cerrar el libro'} hud onClick={back} class="s-lib__exit" />
        {story && sel && (phase === 'read' || phase === 'quiz') && (
          <div class="s-lib__chip k-hud">
            <BookPic cover={sel.cover} size={42} />
            <span class="s-lib__chip-text">
              <b>{storyText(sel.title, names)}</b>
              {chapters ? (
                <Moons of={chapters.length} lit={run.done} now={phase === 'quiz' ? moonOn(story, chapterSpan(story, run.done).to) : at === run.done ? moonOn(story, page) : 0} size={22}
                  label={phase === 'read' ? `Capítulo ${at + 1} de ${chapters.length}, página ${page - span.from + 1} de ${span.to - span.from + 1}` : `Capítulo ${run.done + 1} de ${chapters.length}, preguntas`} />
              ) : <span class="s-lib__dots" aria-label={phase === 'read' ? `Página ${page} de ${pages}` : 'Preguntas'}>
                {story.pages.map((_, i) => <i key={i} class={cx((phase === 'quiz' || i + 1 < page) && 'is-past', phase === 'read' && i + 1 === page && 'is-now')} />)}
                <i class={cx('is-quiz', phase === 'quiz' && 'is-now')} />
              </span>}
            </span>
          </div>
        )}
      </div>

      {word && (
        <button key={word.key} type="button" class="s-lib__bubble k-hud" onClick={() => app.say(word.en, 'en')} aria-label={`${word.es}, en inglés: ${word.en}`}>
          <Icon name="speaker" size={26} mono />{!english && <span>{word.es}</span>}<b lang="en">{word.en}</b>{english && <span>{word.es}</span>}
        </button>
      )}

      {phase === 'shelf' && (
        <div class="s-lib__panel s-lib__shelves" ref={panel}>
          <header class="s-lib__head">
            <NpcPortrait npc="tula" size={60} />
            <p class="s-lib__line">
              {loose ? <>¡Un libro se escapó! Anda volando cerca de <b>{near(loose.id)}</b>.</>
                : info.read === 0 ? 'Los libros están volando. ¡Toca uno y vendrá contigo!'
                  : info.read === info.total ? '¡Ya leíste todos! Escoge el que más te gustó.' : '¿Qué cuento leemos hoy?'}
            </p>
          </header>
          <div class="s-lib__scroll">
            {info.shelves.map((s: ShelfInfo) => <Shelf key={s.id} shelf={s} names={names} onPick={pick} />)}
          </div>
        </div>
      )}

      {phase === 'pick' && sel && (
        <PickCard s={sel} names={names} caught={caught} cardRef={panel} near={info.wild === sel.id ? near(sel.id) : null} mark={place}
          chapter={peek && place ? chapterAt(peek, place) + 1 : (sel.mark?.done ?? 0) + 1}
          onRead={start} onOther={toShelf} onSeek={() => { hush(); leaveLibrary(app, close); }} />
      )}

      {phase === 'read' && story && (
        <div class={cx('s-lib__panel s-lib__page', chapters && 'is-tale')} ref={panel}>
          {chapters && page === span.from && <Ribbon key={at} n={at + 1} title={storyText(chapters[at]!.title, names)} />}
          {english && <TongueTab on={inSpanish} onClick={turnTongue} />}
          <StoryText key={inSpanish ? -page : page} tale={!!chapters} text={(inSpanish && story.pages[page - 1]!.es) || story.pages[page - 1]!.text} lang={english && !inSpanish ? 'en' : undefined} names={names} saying={saying} onWord={(es, en) => sayWord(es, en, true)} />
          <div class="s-lib__turn">
            <IconButton icon="back" label="Página anterior" size="lg" onClick={prev} disabled={page === 1} />
            {voice && app.audio.ttsAvailable
              ? <Button variant={saying !== null ? 'good' : 'secondary'} size="lg" icon={saying !== null ? 'pause' : 'speaker'} onClick={listen} class="s-lib__listen">{saying !== null ? 'Parar' : 'Escuchar'}</Button>
              : <span class="s-lib__count">{page - span.from + 1} de {span.to - span.from + 1}</span>}
            <button type="button" class={cx('s-lib__next', closing && 'is-last')} onClick={next} aria-label={closing ? 'Terminar: a las preguntas' : 'Página siguiente'}>
              {closing && <span>¡Listo!</span>}<Icon name="next" size={38} />
            </button>
          </div>
        </div>
      )}

      {phase === 'quiz' && story && quiz && ask && (
        <div class={cx('s-lib__panel s-lib__quiz', chapters && 'is-tale')} ref={panel}>
          {quiz.look ? (
            <>
              <p class="s-lib__look"><Icon name="search" size={26} />Casi. Aquí está la respuesta, léela otra vez:</p>
              {english && <TongueTab on={inSpanish} onClick={turnTongue} />}
              <StoryText key={inSpanish ? 1 : 0} tale={!!chapters} text={(inSpanish && story.pages[ask.page - 1]!.es) || story.pages[ask.page - 1]!.text} lang={english && !inSpanish ? 'en' : undefined} names={names} saying={null} onWord={(es, en) => sayWord(es, en, true)} />
              <Button variant="primary" size="lg" icon="check" block onClick={() => { uiSound('tap'); setQuiz({ ...quiz, look: false }); }}>¡Ya sé!</Button>
            </>
          ) : (
            <>
              {english && <TongueTab on={inSpanish} onClick={turnTongue} />}
              <div class="s-lib__ask">
                <NpcPortrait npc={english ? 'robin' : 'tula'} size={60} />
                <p class="s-lib__line" key={inSpanish ? -quiz.q - 1 : quiz.q} lang={english && !inSpanish ? 'en' : undefined}>{storyText((inSpanish && ask.es) || ask.ask, names)}</p>
              </div>
              <div class="s-lib__options" role="group" aria-label="Escoge la respuesta" lang={english ? 'en' : undefined}>
                {quiz.order[quiz.q]!.map(o => (
                  <button key={o} type="button" class={cx('s-lib__option', quiz.tried.includes(o) && 'is-no', quiz.yes && o === ask.right && 'is-yes')}
                    disabled={quiz.tried.includes(o)} onClick={() => answer(o)} data-right={o === ask.right ? '' : undefined}>
                    {quiz.yes && o === ask.right && <Icon name="check" size={26} mono />}{storyText(o, names)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {phase === 'chapter' && story && ended && (
        <ChapterCard story={story} n={ended.n} before={ended.before} res={ended.res} names={names} cardRef={panel}
          onNext={goOn} onSave={() => { if (hurried()) return; uiSound('tap'); toPick(); }} />
      )}

      {phase === 'done' && sel && result && (
        <DoneCard s={sel} names={names} res={result} shelf={info.shelves.find(q => q.stories.some(x => x.id === sel.id)) ?? null} cardRef={panel}
          onMore={() => { uiSound('tap'); toShelf(); }} onLeave={() => { uiSound('tap'); leaveLibrary(app, close); }} />
      )}
    </div>
  );
}

defineScreen({
  id: 'library',
  layout: 'bare',
  world: 'library',
  ownsRewards: true,
  // the first frame, until the screen has measured itself (`ui.cover`): the shelves are up
  insets: (w, h) => (sideways(w, h) ? { top: 60, right: Math.round(Math.min(560, w * 0.5)) } : { top: 64, bottom: Math.round(h * 0.46) }),
  component: LibraryScreen,
});
