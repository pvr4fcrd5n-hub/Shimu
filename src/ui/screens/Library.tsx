/**
 * Biblioteca Mágica (`library`, bare over the live world, mode 'library'): the stories fly round the
 * hall, the child calls one, and it lands and opens as a pop-up book. The screen owns every rule; the
 * world draws what it is told (`world.library`) and says what was touched (`libraryTap`).
 *
 *   shelf  the shelves: every cover, what was read, the books still flying loose, each shelf's prize
 *   pick   the book in front: its title in both languages, how long it is, what reading it pays
 *   read   a page: its text (marked words say their English), "Escuchar", back and next
 *   quiz   two or three questions. A wrong answer opens the page that tells, then asks again
 *   done   the card: the stamp, what was paid (`finishStory`, once), the shelf's prize
 *
 * Leaving halfway keeps the page in mind until the app is closed ("Seguir en la página 4").
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { StoryResult } from '../../core/library';
import { library, pet as petOf, readAloud, storyFamily, type ShelfInfo, type StoryInfo } from '../../core/selectors';
import { petLook } from '../../data/pets';
import { loadStory, type Story } from '../../data/stories';
import { familyCast, familyNames } from '../../data/stories/family';
import { perchOf } from '../../data/stories/perches';
import { plainText } from '../../data/stories/read';
import type { LibraryCue } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { Button, Icon, IconButton, confetti, cx, prefersReducedMotion, toast, uiSound } from '../kit';
import { NpcPortrait } from './shop/parts';
import { leaveLibrary } from './library/enter';
import { BookPic, DoneCard, PickCard, Shelf, StoryText } from './library/parts';
import './Library.css';

export type LibraryPhase = 'shelf' | 'pick' | 'read' | 'quiz' | 'done';

const sideways = (w: number, h: number): boolean => w > h;
const short = (h: number): boolean => h < 560;

/** Where each reader left each book (page from 1), until the app is closed. */
const bookmarks = new Map<string, number>();

interface Quiz { q: number; order: string[][]; tried: string[]; right: number; missed: boolean; look: boolean; yes: boolean }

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
    return { name: p.name, avatar: p.avatar, outfit: p.outfit, pet: q && q.state === 'pet' && q.species ? { look: petLook(q.species, q.variant), outfit: q.outfit } : null };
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
  const [saying, setSaying] = useState<number | null>(null);
  const [word, setWord] = useState<{ key: number; es: string; en: string } | null>(null);

  const all = info?.shelves.flatMap(s => s.stories) ?? [];
  const sel = id ? all.find(s => s.id === id) ?? null : null;
  const family = familyCast(kin), names = familyNames(family, me?.name ?? '');

  // what the world's events and the timers see
  const live = useRef({ phase, page, story, quiz });
  live.current = { phase, page, story, quiz };
  const shownAt = useRef(0);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = (): void => { timers.current.forEach(clearTimeout); timers.current = []; };
  const cue = (c: LibraryCue): void => { try { app.world.library(c); } catch { /* the world only draws */ } };
  const hush = (): void => { app.audio.stopSay(); setSaying(null); };
  const setPhase = (p: LibraryPhase): void => { live.current.phase = p; setPhaseState(p); };

  // ── who reads and which books are on the wing ──
  const shown = JSON.stringify([all.filter(s => s.open).map(s => [s.id, s.times > 0]), me?.avatar, me?.outfit, me?.pet, kin]);
  useLayoutEffect(() => {
    if (!me) return;
    app.world.setLibrary({
      books: all.filter(s => s.open).map(s => ({ id: s.id, cover: s.cover, read: s.times > 0 })),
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
    if (s.open) { void loadStory(s.id); later(420, () => { if (live.current.phase === 'pick') app.say(s.title, 'es'); }); }
  };
  const toShelf = (): void => {
    clearTimers(); hush(); busy.current = false;
    cue({ op: 'shelf' });
    setStory(null); setQuiz(null); setResult(null); setId(null); setWord(null); setCaught(false);
    setPhase('shelf');
  };
  /** Off the page: the book closes and flies again, and its card stays (with the page to go on from). */
  const toPick = (): void => {
    clearTimers(); hush(); busy.current = false;
    cue({ op: 'shelf' });
    setStory(null); setQuiz(null); setWord(null);
    if (id) later(700, () => { if (live.current.phase === 'pick') cue({ op: 'pick', id }); });
    setPhase('pick');
  };
  const back = (): void => {
    if (phase === 'shelf' || phase === 'done') { hush(); leaveLibrary(app, close); } else if (phase === 'pick') toShelf(); else toPick();
  };

  // ── read ──
  const markKey = `${pid}:${id}`;
  const start = (from: number): void => {
    if (!sel?.open || busy.current) return;
    busy.current = true;
    hush();
    void loadStory(sel.id).then(st => {
      busy.current = false;
      if (live.current.phase !== 'pick') return;
      if (!st) { app.audio.sfx('error'); toast({ text: 'Este libro no quiso abrir. Inténtalo otra vez con internet.', icon: 'book', tone: 'peach', id: 'library' }); return; }
      const n = Math.min(Math.max(1, from), st.pages.length);
      setStory(st); setPageState(n); setWord(null); setCaught(false);
      cue({ op: 'open', story: st, page: n });
      setPhase('read');
      if (aloud) later(reduced ? 900 : 2300, () => tellPage(st, n));
    });
  };
  const tellPage = (st: Story, n: number): void => {
    const text = plainText(st.pages[n - 1]!.text, names);
    setSaying(-1);
    app.audio.say(text, 'es', { onWord: i => setSaying(i), onEnd: () => setSaying(null) });
  };
  const listen = (): void => {
    if (!story) return;
    if (saying !== null) { hush(); return; }
    tellPage(story, page);
  };
  const goPage = (n: number): void => {
    const st = live.current.story;
    if (!st || n < 1 || n > st.pages.length || n === live.current.page) return;
    clearTimers(); hush(); setWord(null);
    live.current.page = n; setPageState(n);
    bookmarks.set(markKey, n);
    cue({ op: 'page', n });
    if (aloud) later(1150, () => tellPage(st, n));
  };
  const next = (): void => {
    const st = live.current.story;
    if (!st || live.current.phase !== 'read') return;
    if (live.current.page < st.pages.length) goPage(live.current.page + 1); else startQuiz(st);
  };
  const prev = (): void => { if (live.current.phase === 'read') goPage(live.current.page - 1); };

  const sayWord = (es: string, en: string, point: boolean): void => {
    hush();
    setWord(w => ({ key: (w?.key ?? 0) + 1, es, en }));
    if (point) cue({ op: 'point', word: es });
    app.say(en, 'en');
  };
  // (the bubble goes away by itself)
  useEffect(() => { if (!word) return; const t = setTimeout(() => setWord(null), 3200); return () => clearTimeout(t); }, [word?.key]);

  const tapped = useRef<(e: { kind: 'book'; id: string } | { kind: 'word'; es: string; en: string } | { kind: 'swipe'; by: 1 | -1 }) => void>(() => { /* set below */ });
  tapped.current = e => {
    const p = live.current.phase;
    if (e.kind === 'book') { const s = all.find(q => q.id === e.id); if (s && (p === 'shelf' || (p === 'pick' && e.id !== id))) pick(s); else if (p === 'pick' && s?.open) start(bookmarks.get(markKey) ?? 1); }
    else if (e.kind === 'swipe') { if (p === 'read') { if (e.by > 0) next(); else prev(); } }
    else if (p === 'read' || p === 'quiz') sayWord(e.es, e.en, false);
  };
  useEffect(() => app.world.on('libraryTap', e => tapped.current(e)), []);
  const keys = useRef<(e: KeyboardEvent) => void>(() => { /* set below */ });
  keys.current = e => { if (phase !== 'read') return; if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
  useEffect(() => { const on = (e: KeyboardEvent): void => keys.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  // ── quiz ──
  const askNow = (st: Story, q: Quiz): void => { if (aloud) later(500, () => app.say(st.quiz[q.q]!.ask, 'es')); };
  const startQuiz = (st: Story): void => {
    clearTimers(); hush(); setWord(null);
    const q: Quiz = { q: 0, order: st.quiz.map(x => shuffled([x.right, ...x.wrong])), tried: [], right: 0, missed: false, look: false, yes: false };
    setQuiz(q); setPhase('quiz');
    askNow(st, q);
  };
  const answer = (text: string): void => {
    const st = story, q = live.current.quiz;
    if (!st || !q || q.look || q.yes || busy.current || q.tried.includes(text) || performance.now() - shownAt.current < 500) return;
    const it = st.quiz[q.q]!;
    if (text !== it.right) {
      app.audio.sfx('hint');
      setQuiz({ ...q, tried: [...q.tried, text], missed: true, look: true });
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
      if (q.q + 1 < st.quiz.length) { const n: Quiz = { ...q, q: q.q + 1, right, tried: [], missed: false, look: false, yes: false }; setQuiz(n); askNow(st, n); } else finish(st, right);
    });
  };
  const finish = (st: Story, right: number): void => {
    const r = app.actions.finishStory(st.id, right, st.quiz.length);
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
  const ask = story && quiz ? story.quiz[quiz.q]! : null;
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
              <b>{sel.title}</b>
              <span class="s-lib__dots" aria-label={phase === 'read' ? `Página ${page} de ${pages}` : 'Preguntas'}>
                {story.pages.map((_, i) => <i key={i} class={cx((phase === 'quiz' || i + 1 < page) && 'is-past', phase === 'read' && i + 1 === page && 'is-now')} />)}
                <i class={cx('is-quiz', phase === 'quiz' && 'is-now')} />
              </span>
            </span>
          </div>
        )}
      </div>

      {word && (
        <button key={word.key} type="button" class="s-lib__bubble k-hud" onClick={() => app.say(word.en, 'en')} aria-label={`${word.es}, en inglés: ${word.en}`}>
          <Icon name="speaker" size={26} mono /><span>{word.es}</span><b lang="en">{word.en}</b>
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
            {info.shelves.map((s: ShelfInfo) => <Shelf key={s.id} shelf={s} onPick={pick} />)}
          </div>
        </div>
      )}

      {phase === 'pick' && sel && (
        <PickCard s={sel} caught={caught} cardRef={panel} near={info.wild === sel.id ? near(sel.id) : null} mark={bookmarks.get(markKey) ?? null}
          onRead={start} onOther={toShelf} onSeek={() => { hush(); leaveLibrary(app, close); }} />
      )}

      {phase === 'read' && story && (
        <div class="s-lib__panel s-lib__page" ref={panel}>
          <StoryText key={page} text={story.pages[page - 1]!.text} names={names} saying={saying} onWord={(es, en) => sayWord(es, en, true)} />
          <div class="s-lib__turn">
            <IconButton icon="back" label="Página anterior" size="lg" onClick={prev} disabled={page === 1} />
            {voice && app.audio.ttsAvailable
              ? <Button variant={saying !== null ? 'good' : 'secondary'} size="lg" icon={saying !== null ? 'pause' : 'speaker'} onClick={listen} class="s-lib__listen">{saying !== null ? 'Parar' : 'Escuchar'}</Button>
              : <span class="s-lib__count">{page} de {pages}</span>}
            <button type="button" class={cx('s-lib__next', page === pages && 'is-last')} onClick={next} aria-label={page === pages ? 'Terminar: a las preguntas' : 'Página siguiente'}>
              {page === pages && <span>¡Listo!</span>}<Icon name="next" size={38} />
            </button>
          </div>
        </div>
      )}

      {phase === 'quiz' && story && quiz && ask && (
        <div class="s-lib__panel s-lib__quiz" ref={panel}>
          {quiz.look ? (
            <>
              <p class="s-lib__look"><Icon name="search" size={26} />Casi. Aquí está la respuesta, léela otra vez:</p>
              <StoryText text={story.pages[ask.page - 1]!.text} names={names} saying={null} onWord={(es, en) => sayWord(es, en, true)} />
              <Button variant="primary" size="lg" icon="check" block onClick={() => { uiSound('tap'); setQuiz({ ...quiz, look: false }); }}>¡Ya sé!</Button>
            </>
          ) : (
            <>
              <div class="s-lib__ask">
                <NpcPortrait npc="tula" size={60} />
                <p class="s-lib__line" key={quiz.q}>{ask.ask}</p>
              </div>
              <div class="s-lib__options" role="group" aria-label="Escoge la respuesta">
                {quiz.order[quiz.q]!.map(o => (
                  <button key={o} type="button" class={cx('s-lib__option', quiz.tried.includes(o) && 'is-no', quiz.yes && o === ask.right && 'is-yes')}
                    disabled={quiz.tried.includes(o)} onClick={() => answer(o)} data-right={o === ask.right ? '' : undefined}>
                    {quiz.yes && o === ask.right && <Icon name="check" size={26} mono />}{o}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {phase === 'done' && sel && result && (
        <DoneCard s={sel} res={result} shelf={info.shelves.find(q => q.stories.some(x => x.id === sel.id)) ?? null} cardRef={panel}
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
