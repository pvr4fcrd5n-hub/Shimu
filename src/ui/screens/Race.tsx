/**
 * Carrera de Planetitas (`race`, bare, world mode 'race'): soap-box carts round little planets with Castor
 * (docs/GAME_DESIGN.md "Carreras"). The planet, and then the road, stay alive behind everything:
 *   card    the planet turns, seen from space: which planet, which cart, what it pays, "¡A correr!"
 *   start   the camera comes down to the start line (a tap goes straight there)
 *   run     3, 2, 1, ¡YA!; questions drop in and are answered by the lane; bolts fill the turbo
 *   end     the place, the stars, what it paid, and what was missed with its answer
 * The world runs the race and tells what happens; the game is told once, when it is over.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { RACE_PLANET_IDS, type RaceCartId, type RacePlanetId, type RaceResult } from '../../core/race';
import { race as raceOf, readAloud } from '../../core/selectors';
import type { NpcId } from '../../core/types';
import { RACE_HOST, RACE_SAY } from '../../data/race';
import { onBack } from '../app/back';
import { isMomentShowing } from '../hud/Moments';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { ConfirmDialog, IconButton, confetti, cx, prefersReducedMotion, uiSound } from '../kit';
import { AskCard, type Asked } from './race/Ask';
import { RaceCard } from './race/Card';
import { RaceEndCard } from './race/End';
import { Bolts, PlacePill, Track } from './race/Hud';
import { dealRace, nextPlanet, noteRace, takeDealt, type Dealt } from './race/deal';
import { leaveRace } from './race/enter';
import './Race.css';

type Phase = 'card' | 'start' | 'run' | 'end';
export interface RaceOver { res: RaceResult | null; order: (NpcId | 'me')[]; bolts: number; place: number; right: number }

function RaceScreen({ props, close }: ScreenComponentProps<'race'>) {
  const app = useApp();
  const { world, ui, audio } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? raceOf(s, env, pid) : null), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const [dealt, setDealt] = useState<Dealt | null>(null);
  const [phase, setPhase] = useState<Phase>('card');
  const [count, setCount] = useState<number | null>(null);
  const [place, setPlace] = useState(0);
  const [lap, setLap] = useState(1);
  const [banner, setBanner] = useState('');
  const [bolts, setBolts] = useState(0);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [missed, setMissed] = useState<number[]>([]);
  const [home, setHome] = useState(false);
  const [quit, setQuit] = useState(false);
  const [over, setOver] = useState<RaceOver | null>(null);
  /** Planets that opened and nobody raced on yet. */
  const [fresh, setFresh] = useState<RacePlanetId[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const goSoon = useRef(false);
  // the world's events are heard once: they read the newest state from here
  const now = useRef({ phase, dealt, aloud, quit, home });
  now.current = { phase, dealt, aloud, quit, home };

  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); };
  const castor = (es: string): void => app.say(es, 'es', { who: RACE_HOST });

  const put = (d: Dealt | null): void => { if (!d) return; now.current.dealt = d; setDealt(d); world.setRace(d.show); };
  useLayoutEffect(() => {
    const d = takeDealt();
    if (d) { now.current.dealt = d; setDealt(d); } else put(dealRace(app, props.planet ?? nextPlanet(app)));
    return () => { clear(); ui.set({ walk: false, cover: null }); };
  }, []);

  // ── what of the planet is covered ──
  useLayoutEffect(() => {
    const measure = (): void => {
      // (where the card will be, not where it is now: it is still sliding in)
      const w = window.innerWidth, h = window.innerHeight, el = panel.current;
      if ((phase === 'card' || phase === 'end') && el) ui.set({ cover: w > h ? { right: w - el.offsetLeft } : { bottom: h - el.offsetTop } });
      else if (phase === 'start' || phase === 'run') ui.set({ cover: null });
    };
    measure();
    const seen = typeof ResizeObserver === 'function' && panel.current ? new ResizeObserver(measure) : null;
    if (panel.current) seen?.observe(panel.current);
    window.addEventListener('resize', measure);
    return () => { seen?.disconnect(); window.removeEventListener('resize', measure); };
  }, [phase, !!dealt]);

  // ── before ──
  const look = (planet: RacePlanetId): void => put(dealRace(app, planet));
  const turn = (by: -1 | 1): void => {
    if (!dealt) return;
    audio.sfx('tabSwitch');
    const n = RACE_PLANET_IDS.length, i = RACE_PLANET_IDS.indexOf(dealt.planet);
    look(RACE_PLANET_IDS[(i + by + n) % n]!);
  };
  const drive = (cart: RaceCartId): void => {
    if (!dealt || dealt.show.cart === cart) return;
    // nobody drives another's cart: whoever had this one takes the player's old one
    const mine = dealt.show.cart, rivals = dealt.show.rivals.map(r => (r.cart === cart ? { ...r, cart: mine } : r));
    put({ ...dealt, show: { ...dealt.show, cart, rivals } });
  };

  // ── the race ──
  const go = (): void => {
    const d = now.current.dealt;
    if (!d) return;
    clear(); noteRace(d); setFresh(f => f.filter(x => x !== d.planet));
    setCount(null); setPlace(0); setLap(1); setBanner(''); setBolts(0); setAsked(null); setMissed([]); setHome(false); setQuit(false); setOver(null);
    setPhase('start');
    ui.set({ walk: true });
    if (now.current.aloud) audio.prepare(d.gates.flatMap(g => [g.say, g.after]).filter(l => l !== undefined));
    world.race({ op: 'go' });
  };
  const start = (): void => { audio.stopSay(); audio.sfx('whoosh', { gain: 0.7 }); go(); };
  /** Straight from the end of a race into the next one, once the world shows the planet again. */
  const again = (): void => {
    if (!dealt || goSoon.current) return;
    audio.stopSay(); audio.sfx('whoosh', { gain: 0.7 });
    goSoon.current = true;
    ui.set({ cover: null });
    put(dealRace(app, dealt.planet));
  };
  const other = (): void => {
    if (!dealt) return;
    audio.stopSay(); uiSound('open'); goSoon.current = false;
    look(fresh[0] ?? dealt.planet);
    setOver(null); setPhase('card');
  };
  const turbo = (): void => { if (now.current.phase === 'run' && !now.current.quit) world.race({ op: 'turbo' }); };
  const hold = (on: boolean): void => { setQuit(on); world.race({ op: 'hold', on }); };
  /** A lane is chosen by touching its answer: all the way to the left, and from there. */
  const steer = (lane: 0 | 1 | 2): void => { if (now.current.quit) return; for (const by of [-1, -1, ...Array<1>(lane).fill(1)] as (-1 | 1)[]) world.race({ op: 'lane', by }); };
  const leave = (): void => { audio.stopSay(); leaveRace(app, close); };

  useEffect(() => {
    const speak = (l?: { text: string; lang: 'es' | 'en' }): void => { if (l && now.current.aloud) app.say(l.text, l.lang); };
    const off = [
      world.on('raceReady', () => {
        if (goSoon.current) { goSoon.current = false; go(); }
        else if (now.current.phase === 'start') world.race({ op: 'go' }); // (they were faster than the planet: the first time it has to be fetched)
      }),
      world.on('raceCount', ({ n }) => {
        setPhase('run'); setCount(n);
        if (n === 0) later(() => setCount(null), 900);
      }),
      world.on('raceAsk', ({ gate }) => { const g = now.current.dealt?.gates[gate]; if (!g) return; setAsked({ gate, lane: null, ok: false }); speak(g.say); }),
      world.on('raceGate', ({ gate, lane, ok }) => {
        const g = now.current.dealt?.gates[gate];
        if (!g) return;
        setAsked({ gate, lane, ok });
        if (!ok) setMissed(m => [...m, gate]);
        speak(g.after);
        later(() => setAsked(a => (a?.gate === gate ? null : a)), ok ? CONFIG.race.answerMs : CONFIG.race.missMs);
      }),
      world.on('racePick', ({ n }) => setBolts(n)),
      world.on('racePlace', e => setPlace(e.place)),
      world.on('raceLap', e => {
        setLap(e.lap);
        const final = e.lap >= CONFIG.race.laps;
        const text = final ? '¡Última vuelta!' : `¡Vuelta ${e.lap}!`;
        setBanner(text);
        if (final) audio.music('race_last', { fadeMs: 500 });
        later(() => setBanner(b => (b === text ? '' : b)), 1500);
      }),
      world.on('raceSound', what => { if (what === 'finish') { setHome(true); setQuit(false); setAsked(null); setBanner(''); } }),
      world.on('raceDone', e => {
        const planet = now.current.dealt?.planet;
        if (!planet || now.current.phase === 'end') return;
        const r = app.actions.finishRace({ planet, place: Math.min(4, Math.max(1, e.place)) as 1 | 2 | 3 | 4, right: Math.min(CONFIG.race.questions, e.right) });
        const res = r.ok ? r.value : null;
        now.current.phase = 'end';
        clear(); audio.music('race'); ui.set({ walk: false });
        setOver({ res, order: e.order, bolts: e.bolts, place: e.place, right: e.right });
        if (res?.opened.length) setFresh(f => [...f, ...res.opened]);
        setPhase('end');
        if (!prefersReducedMotion() && (e.place === 1 || res?.stars === 3)) confetti({ count: e.place === 1 ? 70 : 40 });
        castor(res?.opened.length ? RACE_SAY.opened : res?.stars === 3 ? RACE_SAY.full : e.place === 1 ? RACE_SAY.won : RACE_SAY.lost);
      }),
    ];
    const key = (ev: KeyboardEvent): void => {
      if (ev.repeat || now.current.quit || (ev.key !== ' ' && ev.key !== 'ArrowUp')) return;
      if (now.current.phase === 'run') { ev.preventDefault(); turbo(); } else if (now.current.phase === 'start') { ev.preventDefault(); world.race({ op: 'skip' }); }
    };
    // the screen was locked, or somebody went to another app: the race waits for them
    const away = (): void => { const n = now.current; if (document.hidden && (n.phase === 'start' || n.phase === 'run') && !n.quit && !n.home) { audio.stopSay(); hold(true); } };
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', away);
    return () => { for (const f of off) f(); window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', away); };
  }, []);
  // the way back (Android's, or Escape) asks first while racing, and otherwise leaves behind the clouds
  useEffect(() => {
    // (a question on top closes itself)
    const mine = (): boolean => app.ui.top()?.id === 'race' && !isMomentShowing() && !document.querySelector('.k-sheet-root, .k-coach-root');
    const back = (): void => {
      const { phase: ph, home: h } = now.current;
      // (past the goal it only waits for the prize: nobody loses it by going back a second too soon)
      if (ph === 'card' || ph === 'end') leave(); else if (!h) hold(true);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !mine()) return;
      e.preventDefault(); e.stopImmediatePropagation(); back();
    };
    window.addEventListener('keydown', onKey, true);
    const off = onBack(() => { if (!mine()) return false; back(); return true; });
    return () => { window.removeEventListener('keydown', onKey, true); off(); };
  }, []);

  if (!info || !dealt) return null;
  const gate = asked ? dealt.gates[asked.gate] : undefined;
  return (
    <div class="s-race" data-phase={phase} data-planet={dealt.planet} data-gate={asked?.gate} data-right={gate ? gate.right : undefined} data-bolts={bolts}>
      {phase === 'card' && (
        <RaceCard innerRef={panel} info={info} planet={dealt.planet} fresh={fresh} first={info.races === 0} onSay={castor} onTurn={turn} onLook={look}
          onDrive={drive} onGo={start} onClose={leave} />
      )}
      {phase === 'start' && <button type="button" class="s-race__skip" onClick={() => world.race({ op: 'skip' })} aria-label="Ir a la salida" />}
      {(phase === 'start' || phase === 'run') && (
        <>
          <header class="s-race__top">
            <PlacePill place={place} lap={lap} />
            <Track show={dealt.show} />
            {!home && <div class="s-race__stop"><IconButton icon="pause" label="Pausa" hud onClick={() => hold(true)} /></div>}
          </header>
          {gate && asked && <AskCard key={`q${asked.gate}`} gate={gate} asked={asked} onLane={steer} />}
          {count !== null && <p class={cx('s-race__count', count === 0 && 'is-go')} key={`c${count}`} aria-live="assertive">{count === 0 ? '¡YA!' : count}</p>}
          {home ? <p class="s-race__count is-home">¡Meta!</p> : banner && !gate && <p class="s-race__banner" key={`b${banner}`}>{banner}</p>}
          {phase === 'run' && !home && <Bolts n={bolts} onTurbo={turbo} />}
        </>
      )}
      <ConfirmDialog open={quit} title="¿Dejar la carrera?" message="Castor guarda tu carrito. Puedes volver cuando quieras." icon="cart" iconTone="honey"
        confirmLabel="Salir" confirmVariant="secondary" cancelLabel="Seguir corriendo" onConfirm={leave} onCancel={() => hold(false)} />
      {phase === 'end' && over && (
        <RaceEndCard innerRef={panel} over={over} show={dealt.show} missed={missed.map(i => dealt.gates[i]!)} onSay={l => app.say(l.text, l.lang)}
          onStar={() => audio.sfx('star', { gain: 0.8 })} onAgain={again} onOther={other} onClose={leave} />
      )}
    </div>
  );
}

defineScreen({ id: 'race', layout: 'bare', world: 'race', ownsRewards: true, component: RaceScreen });
