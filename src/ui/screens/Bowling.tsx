/**
 * Boliche de Cuarzo (`bowling`, bare, world mode 'spotgame'): he is the ball (docs/GAME_DESIGN.md
 * "Boliche de Cuarzo").
 *   card   his bubble, the ten levels, today's prize
 *   lane   the pins stand up, the arrow swings, he rolls; then a question about what fell; five turns
 *   end    pins, right answers, what was missed with its answer, the prize
 * The world rolls him and says what fell; the game is told once, when the five turns are over.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { PINS, bowlAsk, bowlLevel, bowlWorths, turnPins, turnPoints, type BowlAsk, type BowlResult, type BowlTurn, type BowlingInfo } from '../../core/bowling';
import { bowling as bowlingOf, readAloud } from '../../core/selectors';
import { createRng } from '../../core/util/rng';
import { BOWL_HOST, BOWL_LEVELS, BOWL_SAY } from '../../data/bowling';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { Button, Icon, IconButton, confetti, cx, prefersReducedMotion } from '../kit';
import { PinBoard, Turns } from './bowling/bits';
import { DailyLine, Got, Host, Ribbon, oneOf, useCover } from './cuarzo/parts';
import './Bowling.css';

const C = CONFIG.bowling;
type Step = 'set' | 'aim' | 'roll' | 'ask' | 'done';
interface Missed { prompt: string; answer: string; said: string }
interface Game {
  level: number; worths: number[]; turn: number; step: Step;
  up: boolean[]; fell: number[]; ask: BowlAsk | null; picked: number | null;
  /** Of the turns before this one. */
  points: number; pins: number; right: boolean[]; missed: Missed[];
}
const ALL_UP = (): boolean[] => Array.from({ length: PINS }, () => true);

function BowlingScreen({ close }: ScreenComponentProps<'bowling'>) {
  const app = useApp();
  const { world, audio, actions } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? bowlingOf(s, env, pid) : null), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const [phase, setPhase] = useState<'card' | 'lane' | 'end'>('card');
  const [game, setGame] = useState<Game | null>(null);
  const [res, setRes] = useState<BowlResult | null>(null);
  const [shout, setShout] = useState<{ id: number; text: string; tone: string } | null>(null);
  const [counted, setCounted] = useState<Map<number, string>>(new Map());
  const card = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);
  const rng = useMemo(() => createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), []);
  // the world's events are heard once and read the newest state from here
  const now = useRef({ phase, game, aloud });
  now.current = { phase, game, aloud };

  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); };
  const put = (g: Game | null): void => { now.current.game = g; setGame(g); };
  const cuarzo = (text: string): void => { if (now.current.aloud) app.say(text, 'es', { who: BOWL_HOST }); };
  const cheer = (text: string, tone: string): void => { const id = performance.now(); setShout({ id, text, tone }); later(() => setShout(x => (x?.id === id ? null : x)), 1750); };

  useLayoutEffect(() => () => { clear(); audio.stopSay(); world.spotGame('bowling', { op: 'idle' }); }, []);
  const asking = phase === 'lane' && !!game?.ask;
  useCover(phase === 'lane' && !asking ? foot : card, [phase, asking], { top: phase === 'lane' ? head : undefined });

  // ── a game ──
  const start = (level: number): void => {
    if (!info) return;
    clear(); audio.stopSay(); setRes(null); setShout(null);
    put({ level, worths: bowlWorths(info.stage, level, rng), turn: 0, step: 'set', up: ALL_UP(), fell: [], ask: null, picked: null, points: 0, pins: 0, right: [], missed: [] });
    setPhase('lane');
    stand();
  };
  /** The pins drop on their feet, and the arrow begins. */
  const stand = (): void => { world.spotGame('bowling', { op: 'set' }); later(aim, 1550); };
  const aim = (): void => { const g = now.current.game; if (!g) return; put({ ...g, step: 'aim' }); world.spotGame('bowling', { op: 'aim' }); };
  const roll = (): void => {
    const g = now.current.game;
    if (now.current.phase !== 'lane' || g?.step !== 'aim') return;
    put({ ...g, step: 'roll' }); world.spotGame('bowling', { op: 'roll' });
  };
  const rolled = (list: number[]): void => {
    const g = now.current.game;
    if (now.current.phase !== 'lane' || !g || g.step !== 'roll' || !info) return;
    const up = g.up.map((v, i) => v && !list.includes(i)), fell = [...g.fell, g.up.filter((v, i) => v && !up[i]).length], left = up.filter(Boolean).length;
    if (!left) {
      cheer(fell.length === 1 ? '¡Chuza!' : '¡Media chuza!', fell.length === 1 ? 'is-gold' : 'is-sky');
      audio.sfx('bowlAll'); confetti({ count: fell.length === 1 ? 90 : 45 }); world.spotGame('bowling', { op: 'party' });
      cuarzo(BOWL_SAY.feast[fell.length === 1 ? 0 : 1]);
    }
    if (left && fell.length < bowlLevel(info.stage, g.level).rolls) {
      put({ ...g, up, fell, step: 'set' });
      cheer(`¡${left} de pie! Otro tiro`, 'is-small');
      later(() => { world.spotGame('bowling', { op: 'clear' }); later(aim, 700); }, 900);
      return;
    }
    const turn = turnOf({ ...g, fell }), ask = bowlAsk(info.stage, g.level, turn, rng);
    if (ask.easy) { put({ ...g, up, fell, step: 'done' }); later(() => finishTurn(true), left ? 700 : 1900); return; }
    put({ ...g, up, fell, step: 'done' });
    later(() => {
      const h = now.current.game;
      if (!h) return;
      put({ ...h, ask, step: 'ask' }); setCounted(new Map());
      if (now.current.aloud) app.say(ask.prompt, ask.lang);
    }, left ? 750 : 1900);
  };
  const turnOf = (g: Game): BowlTurn => ({ fell: g.fell, worth: g.worths[g.turn]!, before: g.points });

  const answer = (i: number): void => {
    const g = now.current.game;
    if (!g?.ask || g.step !== 'ask') return;
    const { ask } = g, good = i === ask.right;
    audio.stopSay();
    put({ ...g, picked: i, step: 'done', missed: good ? g.missed : [...g.missed, { prompt: ask.prompt, answer: ask.answer, said: ask.lang === 'en' ? ask.options[ask.right] : '' }] });
    if (good) { audio.sfx('correct'); world.npcEmote(BOWL_HOST, 'cheer'); if (ask.lang === 'en') app.say(ask.options[ask.right], 'en'); later(() => finishTurn(true), 1350); return; }
    audio.sfx('wrong', { gain: 0.5 });
    // the pins are counted one by one, up the scale of the crystals
    const { count } = ask, m = new Map<number, string>();
    if (!count) return;
    const list = g.up.flatMap((v, k) => (v === (count.of === 'up') ? [k] : [])), gap = prefersReducedMotion() ? 200 : 380;
    list.forEach((k, n) => later(() => { m.set(k, `${Number((count.from + count.step * (n + 1)).toFixed(1))}`); setCounted(new Map(m)); audio.crystal(1 + (n % 8), { gain: 0.55, hold: 0.4 }); }, 650 + n * gap));
  };
  const finishTurn = (good: boolean): void => {
    const g = now.current.game;
    if (!g || g.step !== 'done') return;
    clear(); audio.stopSay();
    const t = turnOf(g), h: Game = { ...g, points: g.points + turnPoints(t), pins: g.pins + turnPins(t), right: [...g.right, good], turn: g.turn + 1, up: ALL_UP(), fell: [], ask: null, picked: null, step: 'set' };
    put(h); setCounted(new Map());
    if (h.turn < C.turns) { stand(); return; }
    const right = h.right.filter(Boolean).length, r = app.ok(actions.finishBowling({ level: h.level, right, pins: h.pins }));
    if (!r) { home(); return; }
    setRes(r); setPhase('end');
    world.spotGame('bowling', r.won ? { op: 'party' } : { op: 'idle' });
    if (r.won) { audio.sfx('raceFinish', { gain: 0.8 }); confetti({ count: 70 }); }
  };

  useEffect(() => {
    const off = [
      world.on('bowlGo', roll),
      world.on('bowlRolled', e => heard.current(e.fell)),
      world.on('bowlSound', e => {
        const x = Math.min(1, Math.max(0, e.hard)), any = Math.random();
        if (e.what === 'curl') audio.sfx('bowlCurl');
        else if (e.what === 'pin') audio.sfx('bowlPin', { gain: 0.35 + x * 0.65, pitch: 0.86 + any * 0.34 });
        else if (e.what === 'wall') audio.sfx('bowlWall', { gain: 0.4 + x * 0.6, pitch: 0.94 + any * 0.12 });
        else if (e.what === 'stop') audio.sfx('bowlStop', { gain: 0.5 + x * 0.5 });
        else if (now.current.phase === 'lane') audio.sfx('bowlStand');
      }),
    ];
    return () => { for (const f of off) f(); };
  }, []);
  const heard = useRef(rolled); heard.current = rolled;

  // ── ways out: from a game to the card, from the card to the island ──
  const home = (): void => {
    clear(); audio.stopSay(); put(null); setShout(null);
    // he may be half way down the lane: the pins and he go back to their places, in silence
    now.current.phase = 'card'; world.spotGame('bowling', { op: 'set' }); world.spotGame('bowling', { op: 'idle' });
    setPhase('card');
  };
  useEffect(() => {
    const step = (): boolean => { if (now.current.phase === 'card') return false; audio.sfx('close'); home(); return true; };
    const off = onBack(step), key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && step()) e.preventDefault();
      else if (e.key === ' ' && now.current.game?.step === 'aim') { e.preventDefault(); roll(); }
    };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);

  if (!info) return null;
  const level = game ? bowlLevel(info.stage, game.level) : null, worth = game && game.turn < C.turns ? game.worths[game.turn]! : 1;
  const points = !!level && (level.worth[0]! > 1 || level.ask === 'so_far' || level.ask === 'to_goal');
  const wrong = !!game?.ask && game.picked !== null && game.picked !== game.ask.right;
  return (
    <div class="s-bowl" data-phase={phase} data-step={game?.step} data-turn={game?.turn} data-level={game?.level ?? info.game.level} data-right={game?.ask?.right} data-kind={game?.ask?.kind} data-fell={game?.fell.join(' ')}>
      {phase === 'card' && <LevelCard innerRef={card} info={info} onSay={cuarzo} onPlay={start} onClose={close} />}

      {phase === 'lane' && game && (
        <>
          <header class="s-bowl__top" ref={head}>
            <div class="s-bowl__score">
              <Turns done={game.right} turn={game.turn} total={C.turns} />
              <b>Turno {Math.min(game.turn + 1, C.turns)} de {C.turns}</b>
              <span>{points ? <><Icon name="star" size={20} />{game.points} {game.points === 1 ? 'punto' : 'puntos'}</> : <><Icon name="bowl" size={20} />{game.pins} {game.pins === 1 ? 'bolo' : 'bolos'}</>}</span>
            </div>
            <IconButton hud icon="close" label="Salir del juego" sound="close" onClick={home} />
          </header>
          {!asking && worth > 1 && <p class="s-bowl__worth" key={game.turn}><Icon name="star" size={26} />Cada bolo vale <b>{worth}</b></p>}
          {shout && <p key={shout.id} class={cx('cz-shout', shout.tone)} aria-live="polite">{shout.text}</p>}
          {!asking && (
            <div class="s-bowl__foot" ref={foot}>
              {game.turn === 0 && !game.fell.length && <p class={cx('s-bowl__tip', game.step !== 'aim' && 'is-off')}>Mueve el dedo para apuntar</p>}
              <Button size="lg" icon="bowl" disabled={game.step !== 'aim'} sound={false} onClick={roll}>¡Rueda!</Button>
            </div>
          )}
          {asking && game.ask && (
            <div class={cx('cz-card s-bowl__ask', game.picked !== null && 'is-done')} ref={card}>
              <div class="s-bowl__scene">
                <PinBoard up={game.up} counted={counted} label={`${game.up.filter(Boolean).length} de pie, ${turnPins(turnOf(game))} en el suelo`} />
                <div>
                  <p class="s-bowl__cap">{game.ask.cap}</p>
                  <h1 lang={game.ask.lang}>{game.ask.prompt}</h1>
                </div>
                <IconButton class="s-bowl__say" icon="speaker" label="Oír la pregunta" sound={false} onClick={() => app.say(game.ask!.prompt, game.ask!.lang)} />
              </div>
              <div class="s-bowl__options">
                {game.ask.options.map((o, i) => (
                  <button key={i} type="button" lang={game.ask!.lang} disabled={game.picked !== null} class={cx(game.picked !== null && i === game.ask!.right && 'is-right', game.picked === i && i !== game.ask!.right && 'is-wrong')} onClick={() => answer(i)}>
                    {o}{game.picked !== null && i === game.ask!.right && <Icon name="check" size={28} />}
                  </button>
                ))}
              </div>
              {wrong && <div class="s-bowl__help"><p><b>{game.ask.answer}</b>{game.ask.help && <span>{game.ask.help}</span>}</p><Button size="md" iconRight="next" onClick={() => finishTurn(false)}>Seguir</Button></div>}
            </div>
          )}
        </>
      )}

      {phase === 'end' && game && res && <EndCard innerRef={card} info={info} game={game} res={res} points={points} onSay={cuarzo} onSpeak={(t, l) => app.say(t, l)} onAgain={() => start(res.game?.levelUp ? res.game.next : game.level)} onLeave={close} />}
    </div>
  );
}

type PanelRef = { current: HTMLDivElement | null };
function LevelCard({ innerRef, info, onSay, onPlay, onClose }: { innerRef: PanelRef; info: BowlingInfo; onSay(t: string): void; onPlay(level: number): void; onClose(): void }) {
  const { audio } = useApp(), { level, best, max, paidToday } = info.game;
  const [at, setAt] = useState(level);
  const hello = useMemo(() => (info.wins || info.best ? oneOf(BOWL_SAY.hello) : BOWL_SAY.first), []);
  useEffect(() => onSay(hello), []);
  return (
    <div class="cz-card" ref={innerRef}>
      <IconButton class="cz-x" icon="close" label="Volver a la isla" sound="close" onClick={onClose} />
      <Host text={hello} />
      <div class="s-bowl__levels" role="radiogroup" aria-label="Niveles">
        {Array.from({ length: max }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" role="radio" aria-checked={n === at} aria-label={`Nivel ${n}${n > level ? ', cerrado' : n <= best ? ', ganado' : ''}`} disabled={n > level} class={cx(n === at && 'is-at', n <= best && 'is-won', n > level && 'is-locked')} onClick={() => { audio.sfx('tap'); setAt(n); }}>
            {n > level ? <Icon name="lock" size={22} /> : n}{n <= best && <i><Icon name="star" size={22} /></i>}
          </button>
        ))}
      </div>
      <p class="s-bowl__about"><b>Nivel {at}</b>{BOWL_LEVELS[info.stage][at - 1]}</p>
      <Button size="lg" icon="play" block onClick={() => onPlay(at)}>¡A jugar!</Button>
      <DailyLine paid={paidToday} daily={info.daily}>{!paidToday && <span class="s-bowl__how">al ganar un nivel</span>}</DailyLine>
    </div>
  );
}

function EndCard({ innerRef, info, game, res, points, onSay, onSpeak, onAgain, onLeave }: { innerRef: PanelRef; info: BowlingInfo; game: Game; res: BowlResult; points: boolean; onSay(t: string): void; onSpeak(t: string, l: 'es' | 'en'): void; onAgain(): void; onLeave(): void }) {
  const right = game.right.filter(Boolean).length, line = useMemo(() => oneOf(!res.won ? BOWL_SAY.kind : right === C.turns ? BOWL_SAY.praise : BOWL_SAY.end), []);
  const next = res.game?.levelUp && res.game.next !== res.game.level ? res.game.next : null;
  useEffect(() => { const t = window.setTimeout(() => onSay(line), 900); return () => window.clearTimeout(t); }, []);
  return (
    <div class="cz-card cz-end s-bowl__end" ref={innerRef}>
      <Ribbon tone={res.won ? 'gold' : 'sky'}>{res.won ? '¡Nivel ganado!' : '¡Buen juego!'}</Ribbon>
      <div class={cx('s-bowl__sum', points && 'is-three')}>
        <span><b>{right}<small> de {C.turns}</small></b>respuestas</span>
        <span><b>{game.pins}</b>{game.pins === 1 ? 'bolo' : 'bolos'}{res.record && game.pins > 0 && <em>¡Tu mejor!</em>}</span>
        {points && <span><b>{game.points}</b>{game.points === 1 ? 'punto' : 'puntos'}</span>}
      </div>
      {!res.won && <p class="cz-note">Con {C.pass} respuestas ganas el nivel</p>}
      <Host small text={line} />
      {!!game.missed.length && (
        <ul class="s-bowl__missed">
          {game.missed.map((m, i) => <li key={i}><span lang={m.said ? 'en' : 'es'}>{m.prompt}</span><b>{m.answer}</b>{m.said && <IconButton icon="speaker" size="sm" label={`Oír ${m.said}`} sound={false} onClick={() => onSpeak(m.said, 'en')} />}</li>)}
        </ul>
      )}
      {res.game && (next || !!Object.keys(res.game.reward).length) && (
        <div class="s-bowl__won">
          <Got reward={res.game.reward} />
          {next && <p class="s-bowl__new"><Icon name="unlock" size={24} /><span>Nivel {next}: <b>{BOWL_LEVELS[info.stage][next - 1]}</b></span></p>}
        </div>
      )}
      <div class="cz-actions">
        <Button size="lg" icon={next ? 'next' : 'refresh'} block onClick={onAgain}>{next ? 'Siguiente nivel' : 'Otra partida'}</Button>
        <Button size="md" variant="secondary" icon="home" block onClick={onLeave}>Salir</Button>
      </div>
    </div>
  );
}

defineScreen({ id: 'bowling', layout: 'bare', world: 'spotgame', ownsRewards: true, component: BowlingScreen });
