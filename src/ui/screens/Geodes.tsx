/**
 * Geodas (`geodes`, bare, world mode 'spotgame'): Cuarzo's workbench in Laguna Cristal (docs/GAME_DESIGN.md "Laguna Cristal").
 * The bench stays alive behind everything; the world draws what this screen tells it, and the counting is here:
 *   card    Cuarzo, the ten levels, what today pays, "¡A martillar!"
 *   stone   a number, and hammers that count 10, 5 and 1: exactly there the stone opens; one too many and it closes, laughing
 *   end     the three gems, the stars, what it paid
 * The game is told once, with the blow that opens the third stone, whatever happens next: a gem that was seen is theirs even if
 * they leave without its card. Leaving before that loses nothing, and nothing is asked.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { bigGem, dealGeodes, fewest, figures, type GeodeStone, type GeodesResult } from '../../core/geodes';
import { geodes as geodesOf, readAloud } from '../../core/selectors';
import { stageOf } from '../../core/siblings';
import { createRng } from '../../core/util/rng';
import { GEODES_HOST, GEODES_SAY } from '../../data/geodes';
import type { SfxName } from '../../audio';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { isMomentShowing } from '../hud/Moments';
import { IconButton, confetti, prefersReducedMotion, uiSound } from '../kit';
import { GeodesCard, helloLine } from './geodes/Card';
import { GeodesEnd } from './geodes/End';
import { GemsSheet } from './geodes/GemsSheet';
import { StonePanel, StonePlate, type StoneState } from './geodes/Stone';
import { hush, sayGem } from './geodes/voice';
import './Geodes.css';

type Phase = 'card' | 'stone' | 'end';
/** From the touch to the hammer on the stone, in the world (src/engine/world/geodes.ts), and when the same hammer is still up. */
const LAND = 185, AGAIN = 145;
/** A finger that is still tapping from the card before does not strike, nor skip what has just appeared. */
const CALM = 380;
/** A held breath before it opens; its light; the gem up in the air. */
const BREATH = 430, BLOOM = 220, RISE = 900;
/** With two hammers the middle hook keeps the 5 (the stone covers it): the small one stays in sight on its own hook. */
const HUNG = [10, 5, 1];

const one = (l: readonly string[]): string => l[Math.floor(Math.random() * l.length)]!;
const plus = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
/** How far the cracks reach (a stone that already has blows starts with some). */
const cracks = (s: GeodeStone, sum: number): number => { const k0 = (s.from / s.target) * 0.5; return Math.min(1, k0 + (1 - k0) * (sum / (s.target - s.from))); };

function GeodesScreen({ close }: ScreenComponentProps<'geodes'>) {
  const app = useApp(), { world, ui, audio } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? geodesOf(s, env, pid) : null), [pid]);
  const stage = useSave(s => (pid && s.profiles[pid] ? stageOf(s.profiles[pid]!) : 'peque'), [pid]);
  const day = useSave((_s, env) => env.day, []);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const [phase, setPhase] = useState<Phase>('card');
  const [level, setLevel] = useState(info?.game.level ?? 1);
  const [stones, setStones] = useState<GeodeStone[]>([]);
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState<number[]>([]);
  const [state, setState] = useState<StoneState>('play');
  const [over, setOver] = useState<{ target: number; had: number } | null>(null);
  const [tries, setTries] = useState(0);
  const [host, setHost] = useState('');
  const [stars, setStars] = useState(0);
  const [res, setRes] = useState<GeodesResult | null>(null);
  const [gems, setGems] = useState(false);
  const panel = useRef<HTMLDivElement>(null), plate = useRef<HTMLDivElement>(null);
  const hello = useMemo(() => (info ? helloLine(info) : ''), []);
  const timers = useRef<number[]>([]), next = useRef(0);
  // fingers are faster than the drawing: the blows are counted here first
  const now = useRef({ phase: 'card' as Phase, level: 1, stones: [] as GeodeStone[], at: 0, hits: [] as number[], state: 'play' as StoneState, stars: 0, last: { by: 0, t: 0 }, gems: false, since: 0, res: null as GeodesResult | null });
  now.current.gems = gems;

  const later = (fn: () => void, ms: number): number => { const t = window.setTimeout(fn, ms); timers.current.push(t); return t; };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); };
  const cuarzo = (es: string): void => app.say(es, 'es', { who: GEODES_HOST });
  /** The number of the stone, aloud: in English always (it is what is being learned), the rest for those who are read to. */
  const tell = (s: GeodeStone, touched = false): void => {
    if (s.say.kind === 'english') app.say(s.say.text, 'en');
    else if (touched || aloud) app.say(`${s.from ? `Ya tiene ${s.from}. ` : ''}Se abre con ${s.say.read ?? (s.say.kind === 'number' ? String(s.target) : s.say.text)}.`, 'es');
  };
  /** Something new to touch is on the screen. */
  const fresh = (): void => { now.current.since = performance.now(); };
  const early = (): boolean => performance.now() - now.current.since < CALM;
  const mood = (st: StoneState): void => { if (st === 'open') fresh(); now.current.state = st; setState(st); };
  const strike = (l: number[]): void => { now.current.hits = l; setHits(l); };

  useEffect(() => {
    audio.prepare([{ text: hello, lang: 'es', who: GEODES_HOST }]);
    if (aloud) cuarzo(hello);
    return () => { clear(); hush(app); ui.set({ cover: null }); };
  }, []);
  // somebody else plays now: these stones were not theirs
  const whose = useRef(pid);
  useEffect(() => { if (pid !== whose.current) close(); }, [pid]);

  // ── what of the bench is covered ──
  useLayoutEffect(() => {
    const measure = (): void => {
      // (where the card will be, not where it is now: it is still sliding in)
      const w = window.innerWidth, h = window.innerHeight, el = panel.current, top = plate.current ? plate.current.offsetTop + plate.current.offsetHeight : 0;
      if (el) ui.set({ cover: { top, ...(w > h * 1.1 ? { right: w - el.offsetLeft } : { bottom: h - el.offsetTop }) } });
    };
    measure();
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    for (const el of [panel.current, plate.current]) if (el) seen?.observe(el);
    window.addEventListener('resize', measure);
    return () => { seen?.disconnect(); window.removeEventListener('resize', measure); };
  }, [phase, at]);

  // ── a round ──
  const begin = (lv = level): void => {
    const p = pid ? app.game.store.get().profiles[pid] : undefined;
    if (!p) return;
    clear(); hush(app);
    const round = dealGeodes(p, lv, createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), day, now.current.stones.map(s => s.target));
    Object.assign(now.current, { stones: round, stars: 0, res: null, phase: 'stone', level: lv });
    setLevel(lv); setStones(round); setStars(0); setRes(null); setPhase('stone');
    const en = round.filter(s => s.say.kind === 'english').map(s => ({ text: s.say.text, lang: 'en' as const }));
    if (en.length) audio.prepare(en);
    place(0);
  };
  const place = (i: number): void => {
    const n = now.current, p = pid ? app.game.store.get().profiles[pid] : undefined;
    // (a round begun yesterday and finished today: the big stone has today's gem)
    if (p && i === n.stones.length - 1) { n.stones = bigGem(p, n.level, app.game.env().day, n.stones); setStones(n.stones); }
    const s = n.stones[i]!;
    fresh();
    now.current.at = i; now.current.last = { by: 0, t: 0 };
    setAt(i); strike([]); setOver(null); setTries(0); setHost(''); mood('play');
    world.spotGame('geodes', { op: 'new', gem: s.gem, seed: Math.random(), k: cracks(s, 0), tools: s.tools.length === 2 ? HUNG : s.tools });
    later(() => audio.sfx('geodeDrop'), 330);
    later(() => tell(s), 420);
  };

  const hit = (by: number): void => {
    const n = now.current, s = n.stones[n.at];
    if (!s || n.phase !== 'stone' || n.state !== 'play' || (!n.hits.length && early())) return;
    const list = [...n.hits, by], sum = plus(list), k = cracks(s, sum), t = performance.now();
    const land = n.last.by === by && t - n.last.t < 300 ? AGAIN : LAND;
    n.last = { by, t };
    strike(list); setOver(null);
    world.spotGame('geodes', { op: 'hit', by, k });
    const name: SfxName = by >= 10 ? 'geodeBig' : by === 5 ? 'geodeMid' : 'geodeSmall';
    later(() => audio.sfx(name, { pitch: (by >= 1000 ? 0.7 : by === 100 ? 0.84 : 1) * (1 + 0.26 * Math.min(1, k)) }), land);
    const total = s.from + sum;
    if (total === s.target) opened(s, list, land);
    else if (total > s.target) tooMany(s, total, land);
  };

  const opened = (s: GeodeStone, list: number[], land: number): void => {
    mood('opening'); hush(app);
    const star = list.length <= fewest(s.target - s.from, s.tools).length;
    if (star) { now.current.stars++; setStars(now.current.stars); }
    const n = now.current, last = n.at === n.stones.length - 1;
    if (last) { const r = app.actions.winGeodes({ level: n.level, gems: n.stones.map(q => q.gem), stars: n.stars }); n.res = r.ok ? r.value : null; }
    setHost(one(s.fresh ? (last ? GEODES_SAY.fresh : GEODES_SAY.freshSmall) : GEODES_SAY.opened));
    later(() => audio.sfx('geodeCrack'), land + 60);
    later(() => world.spotGame('geodes', { op: 'open' }), land + BREATH);
    later(() => audio.sfx('geodeOpen'), land + BREATH + BLOOM);
    later(() => { audio.sfx('geodeGem'); mood('open'); if (aloud) sayGem(app, s.gem); }, land + BREATH + RISE);
    rest(land + BREATH + RISE + (star ? 3200 : 5600));
  };
  /** The next stone comes by itself after a while (later, if they are still listening). */
  const rest = (ms: number): void => { window.clearTimeout(next.current); next.current = later(() => (isMomentShowing() ? rest(900) : goOn()), ms); };

  const tooMany = (s: GeodeStone, had: number, land: number): void => {
    mood('over'); hush(app);
    const line = one(GEODES_SAY.over);
    setHost(line); setTries(n => n + 1);
    later(() => { world.spotGame('geodes', { op: 'over' }); audio.sfx('geodeOver'); }, land + 130);
    later(() => {
      setOver({ target: s.target, had }); strike([]); mood('play');
      if (s.from) world.spotGame('geodes', { op: 'back', k: cracks(s, 0) });
      if (aloud) app.say(`¡Uy! Era ${s.target} y llevábamos ${had}. Otra vez.`, 'es');
    }, land + 130 + 860);
  };

  const undo = (): void => {
    const n = now.current, s = n.stones[n.at];
    if (!s || n.state !== 'play' || !n.hits.length) return;
    uiSound('toggle');
    const list = n.hits.slice(0, -1);
    strike(list);
    // (a hammer still on its way lands first)
    later(() => { if (now.current.hits === list) world.spotGame('geodes', { op: 'back', k: cracks(s, plus(list)) }); }, Math.max(0, n.last.t + LAND + 20 - performance.now()));
    n.last = { by: 0, t: 0 };
  };

  const goOn = (): void => {
    const n = now.current;
    if (n.phase !== 'stone' || n.state !== 'open') return;
    n.state = 'opening'; // (one touch is enough)
    clear(); hush(app);
    world.spotGame('geodes', { op: 'keep' });
    audio.sfx('collect', { gain: 0.8 });
    later(() => (n.at + 1 < n.stones.length ? place(n.at + 1) : finish()), 640);
  };

  const skip = (): void => { if (!early()) goOn(); };

  const finish = (): void => {
    const n = now.current, got = n.res;
    n.phase = 'end'; fresh();
    const line = got?.all ? GEODES_SAY.all : one(GEODES_SAY.end);
    setRes(got); setHost(line); setPhase('end');
    audio.sfx(got?.all ? 'levelUp' : 'questDone');
    if (!prefersReducedMotion() && (got?.all || got?.levelUp || n.stars === 3)) confetti({ count: got?.all ? 140 : 60 });
    if (got?.all && !prefersReducedMotion()) { later(() => confetti({ count: 110 }), 1300); later(() => confetti({ count: 90 }), 2600); }
    if (aloud) cuarzo(line);
  };
  /** "Otra ronda" goes straight on, at the level that has just opened when one did. */
  const again = (): void => { if (!early()) begin(res?.levelUp ? res.next : level); };

  // the way back (Android's, or Escape) leaves, at any moment
  useEffect(() => {
    const mine = (): boolean => ui.top()?.id === 'geodes' && !isMomentShowing() && !now.current.gems && !document.querySelector('.k-sheet-root, .k-coach-root');
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !mine()) return;
      e.preventDefault(); e.stopImmediatePropagation(); close();
    };
    window.addEventListener('keydown', onKey, true);
    const off = onBack(() => { if (!mine()) return false; close(); return true; });
    return () => { window.removeEventListener('keydown', onKey, true); off(); };
  }, []);

  if (!info) return null;
  const s = stones[at];
  return (
    <div class="s-geodes" data-phase={phase} data-state={state}>
      {phase !== 'end' && <div class="s-geodes__out"><IconButton icon="close" label="Salir" hud onClick={close} /></div>}
      {phase === 'card' && (
        <GeodesCard innerRef={panel} info={info} stage={stage} level={level} hello={hello} onLevel={setLevel} onSay={() => cuarzo(hello)}
          onGems={() => { uiSound('open'); setGems(true); }} onGo={() => begin()} />
      )}
      {phase === 'stone' && s && (
        <>
          {state === 'open' && <button type="button" class="s-geodes__next" tabIndex={-1} aria-hidden="true" onClick={skip} />}
          <StonePlate innerRef={plate} stones={stones} at={at} state={state} onSay={() => tell(s, true)} />
          <StonePanel key={at} innerRef={panel} stone={s} hits={hits} state={state} help={tries >= CONFIG.geodes.help} first={!info.wins && at === 0} host={host} over={over}
            onHit={hit} onUndo={undo} onNext={skip} onGem={() => { rest(4200); sayGem(app, s.gem); }} onHost={() => { if (state === 'open') rest(4200); cuarzo(host); }} />
        </>
      )}
      {phase === 'end' && (
        <GeodesEnd innerRef={panel} stones={stones} stars={stars} res={res} host={host} onStar={() => audio.sfx('star', { gain: 0.8 })} onSay={() => cuarzo(host)}
          onGem={i => { audio.sfx('geodeGem', { gain: 0.5 }); sayGem(app, stones[i]!.gem); }} onAgain={again} onClose={() => { if (!early()) close(); }} />
      )}
      <GemsSheet open={gems} info={info} onClose={() => setGems(false)} />
      <span class="u-sr-only" aria-live="polite">{phase === 'stone' && s && state === 'open' ? `Se abrió con ${figures(s.target)}` : ''}</span>
    </div>
  );
}

defineScreen({ id: 'geodes', layout: 'bare', world: 'spotgame', ownsRewards: true, component: GeodesScreen });
