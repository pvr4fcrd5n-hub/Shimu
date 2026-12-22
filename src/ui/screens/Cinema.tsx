/**
 * Cine Luciérnaga (`cinema`, bare over the live world, mode 'cinema'): one short film a day. The screen
 * owns the rules and the pace; the world draws the little picture palace (`world.cinema`).
 *
 *   lobby   today's premiere, the ticket card, the films seen (to watch again) and the ones to come
 *   leader  the lights go down: 3, 2, 1 (a touch skips it)
 *   film    the voice, the caption, the English word; it goes on by itself (./cinema/pace.ts)
 *   end     "Fin"
 *   quiz    the film's questions. A wrong answer plays that scene again (`look`) and asks once more
 *   done    the ticket is punched, what was won (`finishFilm`, once), and tomorrow there is another one
 *
 * Leaving halfway is fine: nothing is lost and nothing is said. When the app is hidden the film waits.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FilmResult } from '../../core/cinema';
import { cinema, pet as petOf, readAloud, storyFamily, type FilmInfo } from '../../core/selectors';
import { dressed } from '../../core/dye';
import { petLook } from '../../data/pets';
import { loadStory, type Story } from '../../data/stories';
import { familyCast, familyNames } from '../../data/stories/family';
import { plainText, storyText, textSegs, unnamedText } from '../../data/stories/read';
import type { CinemaCue } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, confetti, cx, prefersReducedMotion, toast, uiSound } from '../kit';
import { filmToday } from '../spoken';
import { leaveCinema } from './cinema/enter';
import { REST_MS, giveUpMs, holes, nextFilm, readMs, stayMs } from './cinema/pace';
import { Caption, Pay, Poster, Ticket } from './cinema/parts';
import './Cinema.css';

export type CinemaPhase = 'lobby' | 'leader' | 'film' | 'end' | 'quiz' | 'look' | 'done';
interface Quiz { q: number; order: string[][]; tried: string[]; right: number; missed: boolean; yes: boolean; no: boolean }

/** What was tapped before the eye could see it was not meant. */
const HURRY_MS = 450;
/** The buttons of the film hide after this. */
const CONTROLS_MS = 3600;

const shuffled = (a: string[]): string[] => {
  const o = a.slice();
  for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [o[k], o[j]] = [o[j]!, o[k]!]; }
  return o;
};
const placeOf = (st: Story, n: number): string => { const s = st.pages[n - 1]?.scene; return s ? `${s.set}:${s.time ?? 'day'}` : ''; };

function CinemaScreen({ props, close }: ScreenComponentProps<'cinema'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? cinema(s, env, pid) : null), [pid]);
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
  const family = familyCast(kin), names = familyNames(family, me?.name ?? '');

  const [phase, setPhaseState] = useState<CinemaPhase>('lobby');
  const [film, setFilm] = useState<FilmInfo | null>(null);
  const [story, setStory] = useState<Story | null>(null);
  const [page, setPageState] = useState(1);
  const [lead, setLead] = useState(3);
  const [paused, setPausedState] = useState(false);
  const [saying, setSaying] = useState<number | null>(null);
  const [chip, setChip] = useState<{ es: string; en: string; on: boolean } | null>(null);
  const [controls, setControls] = useState(false);
  const [quiz, setQuizState] = useState<Quiz | null>(null);
  const [result, setResult] = useState<FilmResult | null>(null);
  const [told, setTold] = useState(false);

  // what the timers and the voice see
  const live = useRef({ phase, page, paused, story, quiz, voice, names });
  Object.assign(live.current, { voice, names });
  const setPhase = (p: CinemaPhase): void => { live.current.phase = p; setPhaseState(p); };
  const setPage = (n: number): void => { live.current.page = n; setPageState(n); };
  const setPaused = (b: boolean): void => { live.current.paused = b; setPausedState(b); };
  const setQuiz = (q: Quiz | null): void => { live.current.quiz = q; setQuizState(q); };
  const busy = useRef(false), shownAt = useRef(0), heard = useRef(new Set<string>()), munch = useRef(0);
  const cue = (c: CinemaCue): void => { try { app.world.cinema(c); } catch { /* the world only draws */ } };
  const hurried = (): boolean => performance.now() - shownAt.current < HURRY_MS;

  // Everything that is going to happen belongs to a turn; a new turn (pause, next, leave) forgets the old one.
  const turn = useRef(0), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const newTurn = (): number => { timers.current.forEach(clearTimeout); timers.current = []; const t = ++turn.current; app.audio.stopSay(); setSaying(null); return t; };
  const later = (ms: number, fn: () => void): void => { const t = turn.current; timers.current.push(setTimeout(() => { if (t === turn.current) fn(); }, ms)); };
  const hideAt = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const peek = (): void => { clearTimeout(hideAt.current); setControls(true); hideAt.current = setTimeout(() => { if (!live.current.paused) setControls(false); }, CONTROLS_MS); };

  // ── who sits here ──
  const seated = JSON.stringify([me?.avatar, me?.outfit, me?.pet, kin]);
  useLayoutEffect(() => { if (me) app.world.setCinema({ you: { avatar: me.avatar, outfit: me.outfit }, pet: me.pet, family }); }, [seated]);
  useEffect(() => {
    const f = props.film ? info?.films.find(x => x.id === props.film && x.state !== 'later') : null;
    if (f) start(f);
    else if (aloud && info?.today) later(900, () => app.say(filmToday(info.films.find(x => x.id === info.today)?.title ?? ''), 'es'));
    return () => { newTurn(); clearTimeout(hideAt.current); if (app.ui.get().cover) app.ui.set({ cover: null }); };
  }, []);

  // ── the lobby ──
  const toLobby = (): void => {
    newTurn(); busy.current = false;
    cue({ op: 'lobby' });
    setStory(null); live.current.story = null; setQuiz(null); setResult(null); setFilm(null); setChip(null); setPaused(false); setControls(false);
    setPhase('lobby');
  };
  const start = (f: FilmInfo): void => {
    if (busy.current || f.state === 'later') return;
    busy.current = true;
    newTurn();
    void loadStory(f.id).then(st => {
      busy.current = false;
      if (live.current.phase !== 'lobby' && live.current.phase !== 'done') return;
      if (!st) { app.audio.sfx('error'); toast({ text: 'La película no quiso empezar. Inténtalo otra vez con internet.', icon: 'tv', tone: 'peach', id: 'cinema' }); return; }
      const t = newTurn();
      live.current.story = st; heard.current = new Set();
      setFilm(f); setStory(st); setResult(null); setQuiz(null); setPaused(false); setControls(false); setPage(1); setChip(null); setLead(3);
      cue({ op: 'load', story: st });
      setPhase('leader');
      app.audio.sfx('projector');
      ([3, 2, 1] as const).forEach((n, i) => later(900 + i * 950, () => { setLead(n); cue({ op: 'lead', n }); app.audio.sfx('leader', { pitch: n === 1 ? 1.26 : 1 }); }));
      later(900 + 3 * 950, () => { if (t === turn.current) roll(); });
    });
  };
  /** The curtains open on the first scene. */
  const roll = (): void => { newTurn(); setPhase('film'); play(1, 1900); };

  // the recorded voice of this scene, its word and the next two; and of the questions near the end
  useEffect(() => {
    if (!story || phase === 'done') return;
    const at = phase === 'leader' || phase === 'film' || phase === 'look' ? story.pages.slice(page - 1, page + 2) : [];
    app.audio.prepare([
      ...at.flatMap(p => [{ text: plainText(p.text, names), plain: unnamedText(p.text), lang: 'es' as const, who: 'cuento' }, ...textSegs(p.text, names).flatMap(s => (s.en ? [{ text: s.en, lang: 'en' as const }] : []))]),
      ...(!at.length || page === story.pages.length ? story.quiz.map(i => ({ text: storyText(i.ask, names), lang: 'es' as const })) : []),
    ]);
  }, [story, page, phase]);

  // ── the film ──
  /** Goes to a scene and tells it after `wait` ms (the time the world needs to change it). */
  const play = (n: number, wait?: number): void => {
    const st = live.current.story;
    if (!st || !st.pages[n - 1]) return;
    newTurn(); setPaused(false);
    const far = placeOf(st, n) !== placeOf(st, live.current.page);
    setPage(n); setChip(null);
    cue({ op: 'page', n });
    later(wait ?? (far ? 1250 : 450), () => tell(st, n));
  };
  /** The scene that is on, told again from the start. */
  const tell = (st: Story, n: number): void => {
    if (document.hidden) { pause(); return; } // (they left during the countdown or between two scenes)
    const text = plainText(st.pages[n - 1]!.text, live.current.names), marked = textSegs(st.pages[n - 1]!.text, live.current.names).find(s => s.en);
    const spoken = live.current.voice && app.audio.ttsAvailable, t0 = performance.now(), t = turn.current;
    let over = false;
    if (marked) setChip({ es: marked.text, en: marked.en!, on: false });
    const rest = (byVoice: boolean): void => {
      if (over || t !== turn.current) return;
      over = true; setSaying(null);
      const stay = stayMs(text, performance.now() - t0, byVoice), word = marked?.en;
      if (word && !heard.current.has(word)) {
        // the English word, once in each film, at the end of its scene
        later(Math.max(0, stay - (byVoice && stay === REST_MS ? 550 : 1500)), () => {
          heard.current.add(word); setChip({ es: marked.text, en: word, on: true });
          let said = false;
          const go = (): void => { if (said || t !== turn.current) return; said = true; later(REST_MS, forward); };
          app.audio.sfx('chime', { gain: 0.35 });
          if (spoken) { app.audio.say(word, 'en', { onEnd: () => later(120, go) }); later(3500, go); } else later(900, go);
        });
      } else later(stay, forward);
    };
    if (spoken) {
      app.audio.say(text, 'es', { who: 'cuento', plain: unnamedText(st.pages[n - 1]!.text), onWord: i => { if (t === turn.current && !over) setSaying(i); }, onEnd: () => rest(true) });
      later(giveUpMs(text), () => rest(false));
    } else later(readMs(text), () => rest(false));
  };
  const forward = (): void => {
    const st = live.current.story, p = live.current.phase;
    if (!st || live.current.paused) return;
    if (p === 'look') { askAgain(); return; }
    if (p !== 'film') return;
    if (live.current.page < st.pages.length) play(live.current.page + 1); else theEnd();
  };
  const step = (by: 1 | -1): void => {
    const st = live.current.story;
    if (!st || live.current.phase !== 'film') return;
    peek();
    const n = live.current.page + by;
    if (n > st.pages.length) theEnd(); else if (n >= 1) play(n);
  };
  const again = (): void => { const st = live.current.story; if (!st) return; peek(); newTurn(); setPaused(false); later(200, () => tell(st, live.current.page)); };
  const pause = (): void => { newTurn(); setPaused(true); clearTimeout(hideAt.current); setControls(true); };
  const toggle = (): void => { if (live.current.paused) again(); else pause(); };
  const popcorn = (): void => {
    const now = performance.now();
    if (now - munch.current < 700) return;
    munch.current = now;
    cue({ op: 'popcorn' });
    app.audio.sfx('popcorn');
  };
  // the app went to the background: the film waits for them
  useEffect(() => {
    const on = (): void => { if (document.hidden && (live.current.phase === 'film' || live.current.phase === 'look') && !live.current.paused) pause(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const keys = useRef<(e: KeyboardEvent) => void>(() => { /* set below */ });
  keys.current = e => {
    if (phase !== 'film') return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === ' ' && e.target === document.body) toggle();
  };
  useEffect(() => { const on = (e: KeyboardEvent): void => keys.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  // ── the end and the questions ──
  const theEnd = (): void => {
    const st = live.current.story;
    if (!st) return;
    newTurn(); setChip(null); setControls(false); setPaused(false);
    setPhase('end');
    cue({ op: 'cheer' });
    app.audio.sfx('success');
    later(700, () => cue({ op: 'end' }));
    later(reduced ? 2800 : 4200, () => {
      if (!st.quiz.length) { finish(0, 0); return; }
      const q: Quiz = { q: 0, order: st.quiz.map(i => shuffled([i.right, ...i.wrong])), tried: [], right: 0, missed: false, yes: false, no: false };
      setQuiz(q); setPhase('quiz'); ask(st, q);
    });
  };
  const ask = (st: Story, q: Quiz): void => { if (live.current.voice) later(450, () => app.say(storyText(st.quiz[q.q]!.ask, live.current.names), 'es')); };
  const askAgain = (): void => {
    const st = live.current.story, q = live.current.quiz;
    if (!st || !q) return;
    newTurn(); setChip(null); setPaused(false);
    cue({ op: 'end' });
    const n = { ...q, no: false };
    setQuiz(n); setPhase('quiz'); ask(st, n);
  };
  const answer = (text: string): void => {
    const st = live.current.story, q = live.current.quiz;
    if (!st || !q || q.yes || q.no || q.tried.includes(text) || hurried()) return;
    newTurn();
    const it = st.quiz[q.q]!;
    if (text !== it.right) {
      app.audio.sfx('hint');
      setQuiz({ ...q, tried: [...q.tried, text], missed: true, no: true });
      later(1500, () => { setPhase('look'); play(it.page, 2000); });
      return;
    }
    app.audio.sfx('correct');
    cue({ op: 'cheer' });
    const right = q.right + (q.missed ? 0 : 1), done = { ...q, right, yes: true };
    setQuiz(done);
    later(reduced ? 800 : 1500, () => {
      if (q.q + 1 >= st.quiz.length) { finish(right, st.quiz.length); return; }
      const n: Quiz = { ...done, q: q.q + 1, tried: [], missed: false, yes: false };
      setQuiz(n); ask(st, n);
    });
  };
  const finish = (right: number, of: number): void => {
    const st = live.current.story;
    if (!st) return;
    const r = app.actions.finishFilm(st.id, right, of);
    if (!r.ok) { app.ok(r); toLobby(); return; } // changed on another device: nothing was paid
    newTurn();
    setResult(r.value); setQuiz(null); setPhase('done');
    cue({ op: 'end' }); cue({ op: 'cheer' });
    app.audio.sfx(r.value.first ? 'questDone' : 'success');
    if (r.value.first) { later(750, () => app.audio.sfx('sticker')); if (!reduced) later(800, () => confetti()); }
    if (r.value.shelfDone) later(1900, () => { app.audio.sfx('unlock'); if (!reduced) confetti(); });
  };

  // ── the picture is framed in what the caption or the card leaves free ──
  const root = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), low = useRef({ size: '', px: 0 });
  const kind = phase === 'leader' || phase === 'film' || phase === 'look' || phase === 'end' ? 'film' : phase === 'quiz' || phase === 'done' ? 'card' : 'lobby';
  useLayoutEffect(() => {
    shownAt.current = Infinity;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { shownAt.current = performance.now(); }); });
    return () => cancelAnimationFrame(raf);
  }, [phase, quiz?.q]);
  useLayoutEffect(() => {
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight, el = panel.current, side = w > h;
      if (low.current.size !== `${w}x${h}`) low.current = { size: `${w}x${h}`, px: 0 };
      let cover: Record<string, number> = {};
      if (kind === 'lobby') cover = { bottom: Math.round(h * (side ? 0.2 : 0.3)) };
      else if (el?.offsetWidth) {
        if (kind === 'film') { const px = low.current.px = Math.max(low.current.px, h - el.offsetTop); root.current?.style.setProperty('--foot', `${px}px`); cover = { top: side ? 6 : 34, bottom: Math.round(px * (side ? 0.62 : 1)) }; } // (a longer caption makes room once: the picture does not come and go)
        else cover = side ? { top: 8, right: Math.round(w - el.offsetLeft) } : { top: 48, bottom: Math.round(h - el.offsetTop - 12) };
      } else return;
      if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(cover)) app.ui.set({ cover });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [kind, phase]);

  const prize = useThumb({ kind: 'item', item: info?.prize ?? 'fu_projector', size: 160 });
  if (!pid || !info || !me) return null;

  const today = info.films.find(f => f.id === info.today) ?? null;
  const tomorrow = nextFilm(info), next = tomorrow ? info.films.find(f => f.id === tomorrow) ?? null : null;
  const seen = info.films.filter(f => f.state === 'seen'), ahead = info.films.filter(f => f.state === 'later' && f.id !== next?.id);
  const it = story && quiz ? story.quiz[quiz.q] ?? null : null;
  const text = story?.pages[page - 1]?.text ?? '';
  const tellPrize = (): void => { uiSound('tap'); setTold(true); };
  const leave = (): void => { if (phase === 'lobby' || phase === 'done') { newTurn(); leaveCinema(app, close); } else toLobby(); };

  return (
    <div class="s-cine" ref={root} data-state={phase} data-page={page} data-paused={paused || undefined}>
      {phase === 'lobby' && (
        <div class="s-cine__lobby">
          <header class="s-cine__top">
            <IconButton icon="back" label="Salir del cine" hud onClick={leave} />
            <h2 class="u-sr-only">Cine Luciérnaga</h2>
          </header>
          <div class="s-cine__halls">
            <section class="s-cine__today">
              {today ? (
                <>
                  <button type="button" class="s-cine__pick" onClick={() => { uiSound('tap'); start(today); }} aria-label={`Ver la película: ${today.title}`}><Poster film={today} size="big" badge="¡Hoy!" /></button>
                  <Button variant="primary" size="lg" icon="play" onClick={() => start(today)}>Ver la película</Button>
                </>
              ) : next ? (
                <div class="s-cine__tomorrow">
                  <Poster film={next} size="big" asleep />
                  <p><b>Mañana hay otra película</b><span>Hoy puedes repetir las que ya viste.</span></p>
                </div>
              ) : (
                <div class="s-cine__tomorrow is-all"><Icon name="trophy" size={64} /><p><b>¡Ya viste todas las películas!</b><span>Escoge la que quieras ver otra vez.</span></p></div>
              )}
            </section>
            <section class="s-cine__side">
              <Ticket info={info} list={holes(info)} onPrize={tellPrize} />
              {told && <p class="s-cine__told">{info.prizeWon ? `¡Ya ganaste el ${info.prizeName}! Está en tu mochila o en tu casita.` : `Cuando tu boleto tenga ${info.total} sellos, ganas esto: ${info.prizeName}.`}</p>}
              {seen.length > 0 && (
                <>
                  <h3>Para ver otra vez</h3>
                  <div class="s-cine__row">{seen.map(f => <button key={f.id} type="button" class="s-cine__pick" data-film={f.id} onClick={() => { uiSound('tap'); start(f); }} aria-label={`Ver otra vez: ${f.title}`}><Poster film={f} size="mini" /></button>)}</div>
                </>
              )}
              {ahead.length > 0 && (
                <>
                  <h3>Otro día</h3>
                  <div class="s-cine__row">{ahead.map(f => <span key={f.id} class="s-cine__pick" aria-label={`Otro día: ${f.title}`}><Poster film={f} size="mini" asleep /></span>)}</div>
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {phase === 'leader' && (
        <>
          <button type="button" class="s-cine__touch" onClick={() => { if (!hurried()) roll(); }} aria-label={`Empieza en ${lead}. Toca para empezar ya`} />
          <p class="s-cine__soon" ref={panel}><Icon name="popcorn" size={30} />Ya va a empezar…</p>
        </>
      )}

      {(phase === 'film' || phase === 'look') && story && (
        <>
          <button type="button" class="s-cine__touch" onClick={() => { if (controls && !paused) { clearTimeout(hideAt.current); setControls(false); } else peek(); }} aria-label="Mostrar los botones" />
          {phase === 'film' && (
            <div class="s-cine__dots" aria-hidden="true">{story.pages.map((_, i) => <i key={i} class={cx(i + 1 < page && 'is-past', i + 1 === page && 'is-now')} />)}</div>
          )}
          {phase === 'film' && controls && (
            <>
              <div class="s-cine__exit"><IconButton icon="close" label="Dejar la película" hud onClick={leave} /></div>
              <div class="s-cine__controls" role="group" aria-label="Botones de la película">
                <IconButton icon="next" class="is-prev" label="Escena de antes" size="lg" hud disabled={page <= 1} onClick={() => step(-1)} />
                <IconButton icon="refresh" label="Repetir esta escena" size="lg" hud onClick={again} />
                <IconButton icon={paused ? 'play' : 'pause'} label={paused ? 'Seguir' : 'Pausa'} size="lg" tone="berry" hud onClick={toggle} />
                <IconButton icon="next" label="Escena que sigue" size="lg" hud onClick={() => step(1)} />
              </div>
            </>
          )}
          <div class="s-cine__foot" ref={panel}>
            {chip && <span key={chip.en} class={cx('s-cine__chip', chip.on && 'is-on')}><Icon name="speaker" size={24} /><b lang="en">{chip.en}</b></span>}
            <div class="s-cine__caption"><Caption key={page} text={text} names={names} saying={saying} /></div>
            <button type="button" class="s-cine__corn" onClick={popcorn} aria-label="Comer palomitas"><Icon name="popcorn" size={44} /></button>
            {phase === 'look' && <div class="s-cine__back"><Button variant="secondary" size="md" icon="check" onClick={() => { if (!hurried()) askAgain(); }}>Ya vi</Button></div>}
          </div>
        </>
      )}

      {phase === 'end' && <div class="s-cine__fin" role="status"><b>Fin</b><span lang="en">The End</span></div>}

      {phase === 'quiz' && story && quiz && it && (
        <div class="s-cine__panel s-cine__quiz" ref={panel}>
          <p class="s-cine__count" aria-label={`Pregunta ${quiz.q + 1} de ${story.quiz.length}`}>{story.quiz.map((_, i) => <i key={i} class={cx(i < quiz.q && 'is-past', i === quiz.q && 'is-now')} />)}</p>
          <div class="s-cine__ask">
            <p>{storyText(it.ask, names)}</p>
            <IconButton icon="speaker" label="Escuchar la pregunta" tone="lilac" onClick={() => app.say(storyText(it.ask, names), 'es')} />
          </div>
          <div class="s-cine__options">
            {quiz.order[quiz.q]!.map(o => (
              <button key={o} type="button" data-right={o === it.right || undefined} disabled={quiz.tried.includes(o)} class={cx('s-cine__option', quiz.tried.includes(o) && 'is-tried', quiz.yes && o === it.right && 'is-yes')} onClick={() => answer(o)}>
                {quiz.yes && o === it.right && <Icon name="check" size={26} mono />}{storyText(o, names)}
              </button>
            ))}
          </div>
          <p class={cx('s-cine__say', (quiz.no || quiz.yes) && 'is-on')} role="status">{quiz.no ? 'Casi. Vamos a ver esa parte otra vez…' : quiz.yes ? '¡Sí, eso es!' : ''}</p>
        </div>
      )}

      {phase === 'done' && result && film && (
        <div class="s-cine__panel s-cine__done" ref={panel} role="dialog" aria-label={`Terminó la película: ${film.title}`}>
          <p class="s-cine__title">{result.first ? '¡Qué buena función!' : '¡Otra vez en el cine!'}</p>
          <p class="s-cine__desc">{result.perfect ? 'Contestaste todo a la primera.' : result.first ? `Viste «${storyText(film.title, names)}».` : `Ya viste esta película ${result.times} veces.`}</p>
          {(result.reward.pearls || result.reward.stars || result.reward.xp) ? <Pay pay={result.shelfDone ? { ...result.reward, boxes: [] } : result.reward} /> : null}
          <Ticket info={info} list={holes(info, result.first ? result.film : null)} onPrize={tellPrize} />
          {result.shelfDone && (
            <div class="s-cine__won">
              {prize ? <img src={prize} alt="" draggable={false} /> : <Icon name="gift" size={48} />}
              <p><b>¡Boleto lleno!</b><span>{result.prize ? `Ganaste: ${info.prizeName}` : 'Ganaste una sorpresa'}</span></p>
              {result.reward.boxes?.length ? <Pay pay={{ boxes: result.reward.boxes }} /> : null}
            </div>
          )}
          {next && <p class="s-cine__moon"><Icon name="moon" size={28} />Mañana hay otra película.</p>}
          <div class="s-cine__go">
            <Button variant="secondary" size="lg" icon="tv" onClick={toLobby}>La cartelera</Button>
            <Button variant="primary" size="lg" icon="check" onClick={leave}>Listo</Button>
          </div>
        </div>
      )}
    </div>
  );
}

defineScreen({
  id: 'cinema',
  layout: 'bare',
  world: 'cinema',
  ownsRewards: true,
  component: CinemaScreen,
});
