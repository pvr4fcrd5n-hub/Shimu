/**
 * Las doce uvas (`uvas`, bare, world mode 'spotgame'): the party of the last night of the year
 * (docs/GAME_DESIGN.md "Las doce uvas").
 *   hello     Miss Robin's card · mine: the three wishes of the year
 *   play      she says a month, the player touches its grape: a bell, a lamp, everybody eats one
 *   midnight  the twelfth: paid at once (`eatGrapes`), nothing on the screen, the world's show
 *   wishes    three of twelve cards · rise: they go up one by one and open in the sky
 *   prize     what the grapes paid
 *   sky       every finger is a rocket
 * The world shows and says when (`uvasAt`, `uvasSound`); nothing is lost by leaving at any time.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { grapeRound, type GrapeAsk, type GrapeRound, type GrapesResult } from '../../core/grapes';
import { grapes as grapesOf, readAloud } from '../../core/selectors';
import { stageOf } from '../../core/siblings';
import { createRng } from '../../core/util/rng';
import { GRAPES_HOST, GRAPES_SAY, GRAPE_MONTHS, SKY_NAMES } from '../../data/grapes';
import type { FireShape, GrapeWish } from '../../data/schema';
import type { UvasSfx } from '../../audio';
import type { GrapeCue, GrapeMoment } from '../../engine/api';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { Button, IconButton, confetti, cx, toast } from '../kit';
import { Host, oneOf, useCover } from './cuarzo/parts';
import { Bunch, Question, type Tried } from './grapes/Bunch';
import { Hello, Mine, Prize, SkyBar, Wishing } from './grapes/cards';
import './Grapes.css';

const C = CONFIG.grapes;
type Phase = 'hello' | 'mine' | 'play' | 'midnight' | 'wishes' | 'rise' | 'prize' | 'sky';
interface Game {
  round: GrapeRound; /** The question. */ at: number; /** It can be read. */ shown: boolean;
  eaten: number[]; misses: number; no: Tried | null; glow: boolean;
}
/** From one grape to the next question; with something said in between; and for a finger that is already on the next one (ms). */
const NEXT = { ms: 1100, line: 2950, quiet: 1900, fast: 420, early: 380 };
/** The world owes a moment: after this long the party goes on by itself (a device that slept). */
const WAIT = { show: 45000, open: 12000 };
/** A second tap in the same place, this soon after the buttons changed, does nothing. */
const TWICE = { ms: 420, px: 48 };
/** The words of a wish stay this long under its drawing; what Miss Robin says after them. */
const WISH = { ms: 2500, last: 4600 };

function GrapesScreen({ close }: ScreenComponentProps<'uvas'>) {
  const app = useApp();
  const { world, audio, actions } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? grapesOf(s, env, pid) : null), [pid]);
  const stage = useSave(s => (pid && s.profiles[pid] ? stageOf(s.profiles[pid]!) : 'peque'), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const [phase, setPhase] = useState<Phase>('hello');
  const [game, setGame] = useState<Game | null>(null);
  const [kept, setKept] = useState<Game | null>(null);
  const [tip, setTip] = useState<{ text: string; key: number } | null>(null);
  const [res, setRes] = useState<GrapesResult | null>(null);
  const [shout, setShout] = useState<0 | 1 | 2>(0);
  const [skip, setSkip] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [shake, setShake] = useState<{ id: string; key: number } | null>(null);
  const [up, setUp] = useState<{ text: string; key: number } | 'last' | null>(null);
  const [worn, setWorn] = useState(false);
  const [shape, setShape] = useState<FireShape | null>(null), [word, setWord] = useState(0), [flew, setFlew] = useState(false);
  const panel = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  const timers = useRef(new Set<number>()), owed = useRef<{ what: GrapeMoment; go(): void } | null>(null);
  /** The timer of the next question, when it began, and the grape touched before the question could be read. */
  const next = useRef<{ t: number; since: number; go(): void } | null>(null), early = useRef<number | null>(null);
  /** The wishes come from the night itself, or from the card. */
  const night = useRef(false);
  /** What the grapes paid and nobody has shown yet. */
  const unseen = useRef<GrapesResult | null>(null);
  const rng = useMemo(() => createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), []);
  // the world's events are heard once and read the newest state from here
  const now = useRef({ phase, game, aloud, info });
  now.current = { phase, game, aloud, info };

  const cue = (c: GrapeCue): void => world.spotGame('uvas', c);
  const noise = (what: UvasSfx, o?: { at?: number; hard?: number }): void => audio.uvas(what, o);
  const later = (fn: () => void, ms: number): number => { const t = window.setTimeout(() => { timers.current.delete(t); fn(); }, ms); timers.current.add(t); return t; };
  const quiet = (): void => { owed.current = null; next.current = null; early.current = null; for (const t of timers.current) window.clearTimeout(t); timers.current.clear(); setTip(null); setSkip(false); setShout(0); setUp(null); };
  const wait = (what: GrapeMoment, ms: number, go: () => void): void => { const w = { what, go }; owed.current = w; later(() => { if (owed.current === w) { owed.current = null; go(); } }, ms); };
  const put = (p: Partial<Game>): Game | null => { const g = now.current.game; if (!g) return null; const h = { ...g, ...p }; now.current.game = h; setGame(h); return h; };
  /** When the buttons last changed under the finger: the second tap of an impatient one is not for what came instead. */
  const fresh = useRef(0), spot = useRef({ x: -99, y: -99 });
  const go = (p: Phase): void => { fresh.current = performance.now(); now.current.phase = p; setPhase(p); };
  const twice = (e: MouseEvent): void => {
    const near = e.detail > 0 && Math.hypot(e.clientX - spot.current.x, e.clientY - spot.current.y) < TWICE.px;
    spot.current = { x: e.clientX, y: e.clientY };
    if (near && now.current.phase !== 'play' && performance.now() - fresh.current < TWICE.ms) { e.stopPropagation(); e.preventDefault(); }
  };
  /** Miss Robin's lines are read to who wants them read; the months and the greeting are the game itself. */
  const says = (text: string, lang: 'es' | 'en' = 'es'): void => app.say(text, lang, { who: GRAPES_HOST });
  const robin = (text: string): void => { if (now.current.aloud) says(text); };
  const bubble = (text: string, ms = 2600): void => { const key = performance.now(); setTip({ text, key }); later(() => setTip(t => (t?.key === key ? null : t)), ms); };

  useLayoutEffect(() => () => {
    quiet(); audio.stopSay(); cue({ op: 'idle', awake: !!now.current.info?.today });
    // (who left before the prize card still hears what it was)
    const r = unseen.current, item = r?.prize ? app.game.data.items[r.prize]?.name : null, pearls = r?.reward.pearls ?? 0;
    if (r && (item || pearls)) toast({ text: item ? `Ganaste: ${item}` : `Ganaste ${pearls} perlas`, icon: item ? 'gift' : 'pearl', tone: 'honey' });
  }, []);
  /** Out, a moment after the touch: its second tap would press what is under the button on the island. */
  const leave = (): void => { fresh.current = performance.now(); later(close, 280); };
  useCover(panel, [phase, !!info], { top: phase === 'sky' ? undefined : head });

  // ───────────── hello ─────────────
  const hello = (): void => {
    quiet(); audio.stopSay();
    // (a bunch left half-way waits for them while the party stays open)
    const half = now.current.game;
    if (half?.eaten.length && half.eaten.length < 12) setKept(half);
    now.current.game = null; setGame(null); night.current = false;
    const i = now.current.info;
    cue({ op: 'idle', awake: !!i?.today }); go('hello');
    if (i?.eaten) { robin(GRAPES_SAY.again); return; }
    robin(GRAPES_SAY.hello); later(() => robin(stage === 'grande' ? GRAPES_SAY.howClues : GRAPES_SAY.how), 5200);
  };
  useEffect(hello, []);

  // ───────────── the twelve grapes ─────────────
  const play = (): void => {
    quiet(); audio.stopSay(); cue({ op: 'idle' });
    const g: Game = kept ? { ...kept, shown: false, misses: 0, no: null, glow: false } : { round: grapeRound(stage, !!info?.eaten, rng), at: 0, shown: false, eaten: [], misses: 0, no: null, glow: false };
    setKept(null);
    now.current.game = g; setGame(g); go('play'); queue(650);
  };
  const queue = (ms: number): void => { const show = (): void => { next.current = null; ask(); }; next.current = { t: later(show, ms), since: performance.now(), go: show }; };
  const askText = (a: GrapeAsk): [string, 'es' | 'en'] => { const m = GRAPE_MONTHS[a.month]!; return a.how === 'name' ? [m.es, 'es'] : a.how === 'en' ? [m.clueEn, 'en'] : [m.clues[a.how]!, 'es']; };
  const sayAsk = (): void => { const g = now.current.game; if (g) says(...askText(g.round.asks[g.at]!)); };
  const ask = (): void => {
    const g = put({ shown: true, misses: 0, no: null, glow: false });
    if (!g) return;
    const a = g.round.asks[g.at]!, was = early.current;
    early.current = null;
    if (was === a.month) { later(() => right(was), NEXT.early); return; } // the finger knew it
    if (a.how === 'name' || now.current.aloud) sayAsk();
  };
  const touch = (month: number): void => {
    const g = now.current.game;
    if (now.current.phase !== 'play' || !g || g.eaten.includes(month)) return;
    says(GRAPE_MONTHS[month]!.en, 'en');
    if (!g.shown) {
      early.current = month;
      const n = next.current;
      // the right one already: there is nothing to wait for
      if (n && g.round.asks[g.at]?.month === month) { window.clearTimeout(n.t); timers.current.delete(n.t); n.t = later(n.go, Math.max(0, NEXT.fast - (performance.now() - n.since))); }
      return;
    }
    if (g.round.asks[g.at]!.month === month) right(month); else wrong(g, month);
  };
  const wrong = (g: Game, month: number): void => {
    const no = { month, key: performance.now() }, line = oneOf(GRAPES_SAY.no), misses = g.misses + 1;
    noise('giggle'); cue({ op: 'no' }); put({ no, misses, glow: g.glow || misses >= C.hint.misses }); bubble(line);
    later(() => { if (now.current.game?.no?.key === no.key) robin(line); }, 1150);
    later(() => { if (now.current.game?.no?.key === no.key) put({ no: null }); }, 2300);
  };
  const right = (month: number): void => {
    const g = now.current.game;
    if (!g || !g.shown || g.eaten.includes(month)) return;
    const eaten = [...g.eaten, month], n = eaten.length;
    noise('pop'); cue({ op: 'grape', month }); setTip(null);
    put({ eaten, at: g.at + 1, shown: false, no: null, glow: false });
    if (n === 12) { twelfth(); return; }
    const line = n === 6 ? GRAPES_SAY.half : n === 11 ? GRAPES_SAY.last : null;
    if (line) later(() => { bubble(line); if (early.current === null) robin(line); }, 850);
    queue(!line ? NEXT.ms : now.current.aloud ? NEXT.line : NEXT.quiet);
  };
  const g = game, asked = g?.shown ? g.round.asks[g.at] ?? null : null;
  // a while without a touch: the right one glows
  useEffect(() => {
    if (phase !== 'play' || !asked) return;
    const t = window.setTimeout(() => put({ glow: true }), C.hint.seconds * 1000);
    return () => window.clearTimeout(t);
  }, [phase, asked?.month, g?.misses]);

  // ───────────── midnight ─────────────
  const twelfth = (): void => {
    const seen = !!now.current.info?.eaten, year = now.current.info?.year ?? 0, r = app.ok(actions.eatGrapes());
    if (!r) { later(hello, 1500); return; } // (the party ended while they were eating)
    setRes(r); unseen.current = r.reward.pearls || r.reward.items?.length ? r : null; setWorn(false); night.current = true;
    later(() => {
      audio.stopSay(); go('midnight');
      wait('done', WAIT.show, after); cue({ op: 'midnight', year });
      later(() => { now.current.game = null; setGame(null); }, 1000); // (it slid away)
      if (seen) later(() => setSkip(true), 2200);
    }, 1350);
  };
  const greet = (): void => {
    noise('write'); setShout(1); says(GRAPES_SAY.midnight); confetti({ count: 90 });
    later(() => { setShout(2); says(GRAPES_SAY.midnightEn, 'en'); }, 2100);
  };
  const after = (): void => { quiet(); audio.stopSay(); if (now.current.info?.wishes.length) prize(); else wishing(); };

  // ───────────── the wishes ─────────────
  /** (To change them, the ones they have are already marked.) */
  const wishing = (): void => { quiet(); audio.stopSay(); setPicks(now.current.info?.wishes.map(w => w.id) ?? []); setShake(null); go('wishes'); robin(GRAPES_SAY.wish); };
  const pick = (w: GrapeWish): void => {
    if (picks.includes(w.id)) { noise('unpick'); setPicks(picks.filter(x => x !== w.id)); return; }
    if (picks.length >= C.wishes) { audio.sfx('error', { gain: 0.5 }); setShake({ id: w.id, key: performance.now() }); return; }
    noise('pick'); robin(w.text); setPicks([...picks, w.id]);
  };
  const wish = (): void => {
    const list = app.ok(actions.makeWishes(picks));
    if (!list) return;
    quiet(); audio.stopSay(); go('rise'); rise(list, 0);
  };
  const rise = (list: GrapeWish[], i: number): void => {
    const w = list[i];
    if (!w) { setUp('last'); robin(GRAPES_SAY.wished); later(onward, WISH.last); return; }
    later(() => {
      setUp(null);
      wait('open', WAIT.open, () => { setUp({ text: w.text, key: i }); robin(w.text); later(() => rise(list, i + 1), WISH.ms); });
      cue({ op: 'wish', shape: w.fire });
    }, i ? 0 : 450);
  };
  /** After the wishes, or "Luego": on the night itself the prize; from the card, the sky (or the card again). */
  const onward = (): void => { if (night.current) prize(); else sky(); };

  // ───────────── the prize, the sky ─────────────
  const prize = (): void => { quiet(); audio.stopSay(); if (!unseen.current) { sky(); return; } go('prize'); audio.sfx(unseen.current.prize ? 'rare' : 'success'); unseen.current = null; };
  const wear = (): void => { if (!res?.prize || !app.ok(actions.equip(res.prize))) return; audio.sfx('equip'); fresh.current = performance.now(); setWorn(true); confetti({ count: 60 }); };
  const sky = (): void => { quiet(); audio.stopSay(); setShape(null); setWord(0); setFlew(false); go('sky'); cue({ op: 'sky' }); cue({ op: 'shape', shape: null }); robin(GRAPES_SAY.sky); };
  const choose = (s: FireShape | null): void => { setShape(s); setWord(n => n + 1); cue({ op: 'shape', shape: s }); audio.sfx('tap'); says(SKY_NAMES[s ?? 'surprise']!.en, 'en'); };
  useEffect(() => {
    if (phase !== 'sky' || flew) return;
    // (only looked at: the touch is the world's)
    const on = (e: PointerEvent): void => { if (!(e.target as Element | null)?.closest?.('.s-uvas')) { setFlew(true); audio.stopSay(); } };
    window.addEventListener('pointerdown', on, true);
    return () => window.removeEventListener('pointerdown', on, true);
  }, [phase, flew]);

  // ───────────── the world ─────────────
  const at = (what: GrapeMoment): void => {
    if (what === 'year' && now.current.phase === 'midnight') greet();
    const w = owed.current;
    if (w?.what === what) { owed.current = null; w.go(); }
  };
  const heard = useRef(at); heard.current = at;
  useEffect(() => {
    const off = [world.on('uvasAt', what => heard.current(what)), world.on('uvasSound', e => noise(e.what, { at: e.at, hard: e.hard }))];
    return () => { for (const f of off) f(); };
  }, []);

  // ───────────── ways out: one step back, and from the rest to the island ─────────────
  const back = (): boolean => {
    const p = now.current.phase;
    if (p === 'play' && (now.current.game?.eaten.length ?? 0) < 12 || p === 'mine' || (p === 'wishes' && !night.current)) { audio.sfx('close'); hello(); return true; }
    if (p === 'wishes') { audio.sfx('close'); prize(); return true; }
    return false;
  };
  const backRef = useRef(back); backRef.current = back;
  useEffect(() => {
    const off = onBack(() => backRef.current()), key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && backRef.current()) e.preventDefault(); };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);

  if (!info) return null;
  const table = g && (phase === 'play' || phase === 'midnight');
  return (
    <div class="s-uvas" data-phase={phase} data-at={g?.at} data-want={phase === 'play' && asked ? asked.month : undefined} data-how={asked?.how} data-eaten={g?.eaten.length} data-year={info.year} data-up={up === 'last' ? 'last' : up?.key} onClickCapture={twice}>
      {phase === 'hello' && <Hello innerRef={panel} info={info} older={stage === 'grande'} half={kept?.eaten.length ?? 0} onPlay={play} onSky={sky} onMine={() => { quiet(); audio.stopSay(); go('mine'); }} onWish={wishing} onClose={leave} />}
      {phase === 'mine' && <Mine innerRef={panel} info={info} onSay={text => says(text)} onChange={wishing} onBack={hello} />}

      {phase === 'play' && <header class="s-uvas__top" ref={head}><IconButton hud icon="back" label="Volver" sound={false} onClick={() => back()} /></header>}
      {table && (
        <div class={cx('cz-card s-uvas__play', phase === 'midnight' && 'is-out')} ref={phase === 'play' ? panel : undefined}>
          {tip && phase === 'play' && <p class="s-uvas__tip" key={tip.key} aria-live="polite">{tip.text}</p>}
          <Question ask={asked} right={g.eaten[g.eaten.length - 1] ?? null} eaten={g.eaten} onSay={sayAsk} />
          <Bunch bunch={g.round.bunch} gone={g.eaten} glow={g.glow && asked ? asked.month : null} no={g.no} onTouch={touch} />
        </div>
      )}

      {phase === 'midnight' && shout > 0 && <p class="s-uvas__shout"><b>{GRAPES_SAY.midnight}</b>{shout > 1 && <span lang="en">{GRAPES_SAY.midnightEn}</span>}</p>}
      {phase === 'midnight' && skip && <div class="s-uvas__skip"><Button size="sm" variant="secondary" hud iconRight="next" onClick={after}>Seguir</Button></div>}

      {phase === 'wishes' && <Wishing innerRef={panel} picks={picks} shake={shake} onPick={pick} onAsk={wish} onLater={() => { if (night.current) prize(); else hello(); }} />}
      {phase === 'rise' && up && up !== 'last' && <p class="s-uvas__shout is-wish" key={up.key}><b>{up.text}</b></p>}
      {phase === 'rise' && up === 'last' && <div class="s-uvas__bubble"><Host npc={GRAPES_HOST} text={GRAPES_SAY.wished} /></div>}

      {phase === 'prize' && res && <Prize innerRef={panel} year={info.year} res={res} worn={worn} onWear={wear} onGo={sky} />}
      {phase === 'sky' && <SkyBar innerRef={panel} shape={shape} word={word} onShape={choose} onDone={leave} />}
      {phase === 'sky' && !flew && !word && <div class="s-uvas__bubble is-sky"><Host npc={GRAPES_HOST} text={GRAPES_SAY.sky} /></div>}
    </div>
  );
}

defineScreen({ id: 'uvas', layout: 'bare', world: 'spotgame', ownsRewards: true, component: GrapesScreen });
