/**
 * La abejita que deletrea (`bee`, bare, world mode 'bee'): Abecé's garden (docs/GAME_DESIGN.md "La abejita que deletrea").
 * The garden stays alive behind everything. The world shows what this screen tells it, and the spelling is here:
 *   shelf   Miss Robin, the ten jars, what today pays, "¡A deletrear!"; the Gran Concurso when all of them are full
 *   play    a word is said, and the flower of each letter in order; five words fill the jar
 *   end     the jar, its stars, what it paid, and the words of the round to hear them again
 * The round is told once, with its last letter, whatever happens next: a jar that was filled is theirs even if they leave
 * without its card. Leaving before that loses nothing, and nothing is asked.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { beeStars, dealBee, type BeeResult, type BeeRound, type BeeTurn } from '../../core/bee';
import { drawnOutfit } from '../../core/dye';
import { bee as beeOf, readAloud } from '../../core/selectors';
import { createRng } from '../../core/util/rng';
import { ABECE_SAYS, BEE_HOST, BEE_LEVELS, BEE_ROBIN, BEE_TALK, LETTER_SAY, type BeeWord } from '../../data/beeWords';
import type { BeeTap } from '../../engine/api';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { isMomentShowing } from '../hud/Moments';
import { Icon, IconButton, confetti, prefersReducedMotion } from '../kit';
import { Cells } from './abeja/art';
import { BeeEnd } from './abeja/End';
import { changeSky, leaveBee } from './abeja/enter';
import { Shelf } from './abeja/Shelf';
import { oneOf } from './cuarzo/parts';
import './Abeja.css';

type Phase = 'shelf' | 'play' | 'end';
/** The word is said when its flowers are open: right after Miss Robin's "Listen!", or alone. */
const AFTER_LISTEN = 900;
/** `audio.bee('word')` rings for so long before a voice is clear over it. */
const AFTER_CHIME = 1150;
/** Nobody touches the right flower: the word again, and then that flower glows. */
const AGAIN_AT = 9000, HELP_AT = 17000;
/** Wrong flowers for one letter before its flower glows. */
const HELP_MISSES = 2;
/** The word stays written for a moment before the next one comes. */
const REST = 1500;
/** Words of the rounds played since the game was opened, so that they do not come back at once. */
const recent: string[] = [];

function BeeScreen({ props, close }: ScreenComponentProps<'bee'>) {
  const app = useApp(), { world, ui, audio } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? beeOf(s, env, pid) : null), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const me = useSave(s => (pid ? s.profiles[pid] : undefined), [pid]);
  const [phase, setPhase] = useState<Phase>('shelf');
  const [level, setLevel] = useState<BeeRound>(info?.level ?? 1);
  const [turns, setTurns] = useState<BeeTurn[]>([]);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(0);
  const [chip, setChip] = useState<BeeWord | null>(null);
  const [how, setHow] = useState(false);
  const [res, setRes] = useState<BeeResult | null>(null);
  const [line, setLine] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const hello = useMemo(() => (!info || !info.best ? BEE_TALK.first : oneOf(info.contest ? BEE_TALK.all : BEE_TALK.hello)), []);
  const timers = useRef<number[]>([]), idle = useRef<number[]>([]);
  // fingers are faster than the drawing: what is spelled is kept here first
  const now = useRef({ phase: 'shelf' as Phase, level: 1 as BeeRound, turns: [] as BeeTurn[], at: 0, k: 0, miss: 0, misses: 0, open: false, locked: false, poured: false, night: false, res: null as BeeResult | null });

  // on the way out (the clouds are closing, or somebody else plays): nothing starts any more
  const gone = useRef(false);
  const later = (fn: () => void, ms: number): void => { if (!gone.current) timers.current.push(window.setTimeout(fn, ms)); };
  const calm = (): void => { for (const t of idle.current.splice(0)) window.clearTimeout(t); };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); calm(); };
  const robin = (en: string): void => app.say(en, 'en', { who: BEE_HOST });
  const robinEs = (es: string): void => app.say(es, 'es', { who: BEE_HOST });
  const wordNow = (): BeeTurn | undefined => now.current.turns[now.current.at];

  const seat = (night: boolean): void => {
    if (!me) return;
    now.current.night = night;
    world.setBee({ player: { avatar: me.avatar, outfit: drawnOutfit(me, me.outfit) }, contest: night });
    ui.set({ tune: night ? 'abejaConcurso' : null });
  };

  useEffect(() => {
    seat(false);
    world.bee({ op: 'rest', jar: 0.45 });
    audio.prepare([{ text: hello, lang: 'es', who: BEE_HOST }]);
    if (props.level !== undefined) later(() => begin(props.level!), 900);
    else if (aloud) later(() => robinEs(hello), 1100);
    return () => { gone.current = true; clear(); audio.stopSay(); ui.set({ cover: null, tune: null }); };
  }, []);
  // somebody else plays now: this round was not theirs
  const whose = useRef(pid);
  useEffect(() => { if (pid !== whose.current) { gone.current = true; clear(); audio.stopSay(); close(); } }, [pid]);

  // ── the row at the top of an upright screen covers the picture (at the sides of a wide one it does not) ──
  useLayoutEffect(() => {
    const measure = (): void => {
      const el = top.current, upright = window.innerHeight > window.innerWidth * 0.9;
      ui.set({ cover: el && upright ? { top: Math.round(el.offsetTop + el.offsetHeight) } : null });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase]);

  // ── a round ──
  const begin = (lv: BeeRound = level): void => {
    const n = now.current, night = lv === 'concurso';
    const go = (): void => {
      if (gone.current) return;
      clear(); audio.stopSay();
      const round = dealBee(lv, createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), recent, BEE_LEVELS);
      recent.push(...round.map(t => t.word.w)); recent.splice(0, Math.max(0, recent.length - 60));
      Object.assign(n, { phase: 'play', level: lv, turns: round, at: 0, k: 0, miss: 0, misses: 0, open: false, locked: false, poured: false, res: null });
      setLevel(lv); setTurns(round); setAt(0); setDone(0); setChip(null); setRes(null); setPhase('play'); setHow(!info?.best && !night);
      if (night !== n.night) seat(night);
      world.bee({ op: 'rest', jar: 0 });
      later(() => word(0), night ? 1500 : 620);
    };
    if (night !== n.night) changeSky(app, night ? 'Se encienden las luces del jardín…' : 'Amanece en el jardín…', go); else go();
  };

  const word = (i: number): void => {
    const n = now.current, t = n.turns[i];
    if (!t || n.phase !== 'play') return;
    calm();
    Object.assign(n, { at: i, k: 0, miss: 0, open: false, locked: false, poured: false });
    setAt(i); setChip(null);
    audio.prepare([{ text: t.word.w, lang: 'en' }, ...[...new Set(t.word.w)].map(l => ({ text: LETTER_SAY[l]!, lang: 'en' as const }))]);
    world.bee({ op: 'word', word: t.word.w, is: t.word.is, petals: t.petals, ghost: t.ghost, hidden: t.hidden && app.game.store.get().settings.voice }); // (nobody says it: then it is seen)
  };

  const say = (hop = true): void => { const t = wordNow(); if (!t) return; if (hop) world.bee({ op: 'say' }); app.say(t.word.w, 'en'); };
  /** Somebody who is thinking is left alone for a while; then the word again, and then the flower glows. */
  const watch = (): void => {
    calm();
    if (gone.current) return;
    const ask = (fn: () => void, ms: number): void => { idle.current.push(window.setTimeout(() => { if (now.current.open && !now.current.locked && !isMomentShowing()) fn(); }, ms)); };
    ask(() => say(), AGAIN_AT); ask(help, HELP_AT); ask(watch, HELP_AT + 4000);
  };
  const help = (): void => {
    const n = now.current, t = wordNow(), l = t?.word.w[n.k];
    if (!t || !l || n.locked) return;
    world.bee({ op: 'hint', petal: t.petals.indexOf(l) });
    app.say(LETTER_SAY[l]!, 'en');
  };

  const touch = (petal: number): void => {
    const n = now.current, t = wordNow(), l = t?.petals[petal];
    if (n.phase !== 'play' || !t || !l || !n.open || n.locked) return;
    if (l !== t.word.w[n.k]) {
      n.misses++; n.miss++;
      world.bee({ op: 'wrong', petal });
      watch();
      if (n.miss >= HELP_MISSES) later(help, 520); else later(() => { if (!now.current.locked) say(false); }, 620);
      return;
    }
    n.k++; n.miss = 0;
    setHow(false);
    world.bee({ op: 'right', petal, cell: n.k - 1 });
    app.say(LETTER_SAY[l]!, 'en');
    if (n.k < t.word.w.length) { watch(); return; }
    n.locked = true; calm();
    const last = n.at === n.turns.length - 1;
    if (last) { const r = app.actions.winBee(n.level, n.misses); n.res = r.ok ? r.value : null; }
    world.bee({ op: 'done', jar: (n.at + 1) / n.turns.length });
  };

  const goOn = (): void => {
    const n = now.current;
    if (n.phase !== 'play' || !n.locked || !n.poured) return;
    n.poured = false; clear();
    if (n.at < n.turns.length - 1) word(n.at + 1); else { setChip(null); world.bee({ op: 'full' }); later(() => app.say(ABECE_SAYS.done, 'en'), 620); }
  };

  const finish = (): void => {
    const n = now.current, r = n.res, s = r?.stars ?? beeStars(n.misses, n.turns.length);
    n.phase = 'end';
    const l = r?.contest ? BEE_TALK.won : BEE_TALK.end[s];
    setRes(r); setLine(l); setPhase('end');
    audio.sfx(r?.opened || r?.contest ? 'levelUp' : 'questDone');
    if (!prefersReducedMotion() && (s === 3 || r?.levelUp || r?.contest)) confetti({ count: r?.contest || r?.opened ? 140 : 70 });
    later(() => (aloud ? robinEs(l) : robin(BEE_ROBIN.done)), 900);
  };

  const toShelf = (): void => {
    const show = (): void => { if (gone.current) return; const n = now.current; clear(); audio.stopSay(); n.phase = 'shelf'; setPhase('shelf'); setLevel(info?.contest ? n.level : info?.level ?? 1); if (n.night) seat(false); world.bee({ op: 'rest', jar: 0.45 }); };
    if (now.current.night) changeSky(app, 'Amanece en el jardín…', show); else show();
  };

  // ── what the garden tells ──
  const hear = useRef({ tap: (_: BeeTap): void => undefined, moment: (_: string): void => undefined });
  hear.current.tap = hit => {
    const n = now.current;
    if (gone.current) return;
    if (hit.what === 'petal') { touch(hit.petal); return; }
    if (hit.what === 'abece') { if (!n.locked) app.say(ABECE_SAYS.hello, 'en'); return; }
    if (n.phase !== 'play' || !n.open) { if (hit.what === 'host' && n.phase !== 'play') robinEs(n.phase === 'end' ? line : hello); return; }
    if (n.locked) { app.say(wordNow()!.word.w, 'en'); return; }
    if (hit.what === 'host') { robin(BEE_ROBIN.spell); later(() => say(), 850); } else say();
    watch();
  };
  hear.current.moment = what => {
    const n = now.current, t = wordNow();
    if (gone.current || n.phase !== 'play' || !t) return;
    if (what === 'open') {
      n.open = true; watch();
      if (n.at === 0) { robin(BEE_ROBIN.listen); later(() => { if (!now.current.k) say(false); }, AFTER_LISTEN); } else say(false);
    }
    if (what === 'spelled') { setDone(n.at + 1); setChip(t.word); later(() => app.say(t.word.w, 'en'), AFTER_CHIME); }
    if (what === 'poured') { n.poured = true; const rest = (ms: number): void => later(() => (isMomentShowing() ? rest(900) : goOn()), ms); rest(n.at === n.turns.length - 1 ? 500 : REST); }
    if (what === 'full') finish();
  };
  useEffect(() => {
    const off = [
      world.on('beeTap', h => hear.current.tap(h)),
      world.on('beeMoment', m => hear.current.moment(m)),
      world.on('beeSound', s => audio.bee(s.what, { at: s.at, step: s.step, of: s.of })),
    ];
    return () => { for (const f of off) f(); };
  }, []);

  // the letters of a keyboard are flowers too; the way back (Android's, or Escape) leaves
  const leave = (): void => { if (!leaveBee(app, close)) return; gone.current = true; clear(); audio.stopSay(); };
  const keys = useRef((_: KeyboardEvent): void => undefined);
  keys.current = e => {
    if (ui.top()?.id !== 'bee' || isMomentShowing() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leave(); return; }
    if (gone.current) return;
    const t = wordNow(), i = t ? t.petals.indexOf(e.key.toLowerCase()) : -1;
    if (now.current.phase === 'play' && i >= 0) { e.preventDefault(); if (!e.repeat) touch(i); } // (a key held down is one letter)
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => keys.current(e);
    window.addEventListener('keydown', onKey, true);
    const off = onBack(() => { if (ui.top()?.id !== 'bee' || isMomentShowing()) return false; leave(); return true; });
    return () => { window.removeEventListener('keydown', onKey, true); off(); };
  }, []);

  if (!info) return null;
  return (
    <div class="s-abeja" data-phase={phase} data-at={at} data-night={level === 'concurso' && phase !== 'shelf' ? '' : undefined}>
      {phase === 'play' && (
        <div class="s-abeja__top" ref={top}>
          <IconButton icon="close" label="Salir" hud onClick={leave} />
          <Cells n={turns.length} at={at} done={done} />
          <IconButton icon="speaker" label="Escuchar la palabra otra vez" tone="honey" size="lg" sound={false} class="s-abeja__say" onClick={() => { if (now.current.open) { say(); if (!now.current.locked) watch(); } }} />
        </div>
      )}
      {phase === 'play' && how && <p class="s-abeja__how">{BEE_TALK.how}</p>}
      {phase === 'play' && chip && (
        <button type="button" class="s-abeja__chip" key={at} onClick={goOn}>
          <b lang="en">{chip.w}</b><span>{chip.es}</span><Icon name="next" size={24} />
        </button>
      )}
      {phase === 'shelf' && <Shelf info={info} level={level} hello={hello} onPick={l => { audio.bee('shelf'); setLevel(l); }} onSay={() => robinEs(hello)} onGo={() => begin()} onClose={leave} />}
      {phase === 'end' && (
        <BeeEnd turns={turns} level={level} res={res} line={line} onSay={() => robinEs(line)} onWord={w => app.say(w.w, 'en')}
          onAgain={() => begin(res?.levelUp && res.next > res.level ? res.next : level)} onShelf={toShelf} onClose={leave} />
      )}
      <span class="u-sr-only" aria-live="polite">{chip ? `${chip.w}: ${chip.es}` : ''}</span>
    </div>
  );
}

defineScreen({ id: 'bee', layout: 'bare', world: 'bee', ownsRewards: true, component: BeeScreen });
