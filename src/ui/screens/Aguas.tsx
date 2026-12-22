/**
 * Puesto de Aguas Frescas (`aguas`, bare, world mode 'spotgame'): Nana Coco lends her drinks stand
 * (docs/GAME_DESIGN.md "Puesto de Aguas Frescas").
 *   card   her bubble, the ten levels, today's prize, three doors
 *   serve  one customer after the other: the order, the glass, the money (steps: come → pour → drink → pay → leave)
 *   end    hearts, the pesos into the piggy bank, what was missed, the prize
 *   shop   the pieces of the stand and the glasses
 *   mix    "Inventa tu agua", with the secret recipes
 * The world pours and says how many marks went in (`aguaPour`) and when somebody has come, drunk or gone (`aguaAt`); the
 * orders, the counting and the money are here, by the rules of src/core/aguas.ts. The game is told once, at the end.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { aguaLevel, aguaRound, emptyDrink, marksIn, missing, pourInto, type AguaRound, type AguasResult, type Drink, type FlavorId, type Miss, type Order, type Ticket } from '../../core/aguas';
import { aguas as aguasOf, friendList, otherProfiles, readAloud } from '../../core/selectors';
import type { Lang, NpcId } from '../../core/types';
import { createRng } from '../../core/util/rng';
import { AGUAS_HOST, AGUA_FLAVORS, AGUA_RECIPES, AGUA_SAY, AGUA_THANKS, AGUA_THANKS_ANY, AGUA_UI, missShort, missText, orderEn, orderEs, orderWords } from '../../data/aguas';
import type { AguaCue, AguaGuest, AguaMoment } from '../../engine/api';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { IconButton, confetti, prefersReducedMotion } from '../kit';
import type { HeartState } from './aguas/art';
import { EndCard, LevelCard, type Missed, type ShopTab } from './aguas/home';
import { MIX_PARTS, MixTable, inOrder, mixJars, type MixState } from './aguas/mix';
import { PayPanel } from './aguas/pay';
import { JarTags, OrderCard, Strip, Tray, type Bubble, type Person } from './aguas/serve';
import { ShopCard } from './aguas/shop';
import { oneOf, useCover } from './cuarzo/parts';
import './Aguas.css';

const C = CONFIG.aguas;
type Phase = 'card' | 'serve' | 'end' | 'shop' | 'mix';
type Step = 'come' | 'pour' | 'drink' | 'pay' | 'leave';
interface Game {
  round: AguaRound; people: Person[]; at: number; step: Step;
  drink: Drink; miss: Miss | null; bubble: (Bubble & { say: string; who?: NpcId }) | null; full: number; running: boolean;
  /** Of every customer: the drink and the money. */
  hearts: [HeartState, HeartState][];
  missed: Missed[];
}
/** The world owes a moment ('here', 'drunk', …). If it never comes, the game goes on by itself after this long (ms). */
const PATIENCE = 20000;
/** How long the thanks of a customer stay at least (ms). */
const THANKS = 1700;

/** The glass cannot be put right by pouring more: it has something that has to go. */
function mustEmpty(o: Order, d: Drink): boolean {
  return d.pours.some((p, i) => { const w = o.pours[i]; return !w || w.flavor !== p.flavor || p.marks > w.marks || (p.marks < w.marks && i < d.pours.length - 1); });
}
const wideNow = (): boolean => typeof matchMedia === 'function' && matchMedia('(min-aspect-ratio: 11/10)').matches;
/** The panel stands at the right (a tablet, a phone on its side). */
function useSide(): boolean {
  const [side, setSide] = useState(wideNow);
  useEffect(() => { const m = matchMedia('(min-aspect-ratio: 11/10)'), on = (): void => setSide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return side;
}

function AguasScreen({ close }: ScreenComponentProps<'aguas'>) {
  const app = useApp();
  const { world, audio, actions } = app;
  const pid = useProfileId(), side = useSide();
  const info = useSave((s, env) => (pid ? aguasOf(s, env, pid) : null), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  // who may come: the family's animals first, then the friends whose island is open
  const family = useSave(s => otherProfiles(s, pid).map((c): Person => ({ id: `sib:${c.id}`, name: c.name, look: c.avatar, outfit: c.outfit })), [pid]);
  const friends = useSave((s, env) => (pid ? friendList(s, env, pid).filter(f => f.reachable && f.npc !== AGUAS_HOST).map((f): Person => ({ id: `npc:${f.npc}`, name: f.name, npc: f.npc })) : []), [pid]);
  const [phase, setPhase] = useState<Phase>('card');
  const [game, setGame] = useState<Game | null>(null);
  const [mix, setMix] = useState<MixState | null>(null);
  const [res, setRes] = useState<AguasResult | null>(null);
  const [shop, setShop] = useState<{ tab: ShopTab; from: 'card' | 'end' }>({ tab: 'stand', from: 'card' });
  const [seen, setSeen] = useState(false), [reading, setReading] = useState(false);
  const [flight, setFlight] = useState<{ id: number; from: DOMRect } | null>(null);
  const panel = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null), root = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]), owed = useRef<{ what: AguaMoment; go(): void } | null>(null);
  const rng = useMemo(() => createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), []);
  // the world's events are heard once and read the newest state from here
  const now = useRef({ phase, game, mix, aloud });
  now.current = { phase, game, mix, aloud };

  const cue = (c: AguaCue): void => world.spotGame('aguas', c);
  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = (): void => { owed.current = null; for (const t of timers.current.splice(0)) window.clearTimeout(t); };
  const wait = (what: AguaMoment, go: () => void): void => { const w = { what, go }; owed.current = w; later(() => { if (owed.current === w) { owed.current = null; go(); } }, PATIENCE); };
  const put = (p: Partial<Game>): void => { const g = now.current.game; if (!g) return; const h = { ...g, ...p }; now.current.game = h; setGame(h); };
  const blend = (p: Partial<MixState>): void => { const m = now.current.mix; if (!m) return; const h = { ...m, ...p }; now.current.mix = h; setMix(h); };
  const go = (p: Phase): void => { now.current.phase = p; setPhase(p); };
  const coco = (text: string): void => { if (now.current.aloud) app.say(text, 'es', { who: AGUAS_HOST }); };
  const guestOf = (p: Person): AguaGuest => ('npc' in p ? { npc: p.npc } : { look: p.look, outfit: p.outfit });
  const jarsOf = (list: readonly FlavorId[]): { flavor: string; color: string; light: string }[] => list.map(f => ({ flavor: f, color: AGUA_FLAVORS[f].color, light: AGUA_FLAVORS[f].light }));
  const glass = info?.glasses.find(g => g.on)?.id ?? 'clasico';

  useLayoutEffect(() => () => { clear(); audio.stopSay(); audio.agua('close'); cue({ op: 'idle' }); }, []);
  const tall = game ? `${game.at} ${game.step} ${game.bubble?.text ?? ''} ${reading}` : '';
  useCover(panel, [phase, side, tall, mix?.step, shop.tab], { top: phase === 'serve' || phase === 'mix' ? head : undefined });

  // ───────────── a game ─────────────
  const ticket = (g: Game): Ticket => g.round.tickets[g.at]!;
  const iceMay = (g: Game): boolean => aguaLevel(g.round.stage, g.round.level).ice[1] > 0;
  const orderOf = (g: Game): { text: string; say: string; lang: Lang } => {
    const t = ticket(g);
    if (t.lang === 'en') { const text = orderEn(t.order, iceMay(g), g.at + g.round.level); return { text, say: text, lang: 'en' }; }
    return { ...orderEs(t.order, g.round.tell, iceMay(g), g.at + g.round.level), lang: 'es' };
  };
  const sayOrder = (): void => { const g = now.current.game; if (g) { const o = orderOf(g); app.say(o.say, o.lang); } };

  const start = (level: number): void => {
    if (!info) return;
    clear(); audio.stopSay(); setRes(null); setFlight(null);
    // one place of the line for each of the family, the rest for friends (nobody at all: Nana Coco's own islands always have some)
    const n = level >= CONFIG.games.maxLevel ? C.rush : C.clients, who = [...rng.shuffle(family), ...rng.shuffle(friends)].slice(0, n);
    const round = aguaRound(info.stage, level, who.map(w => w.id), rng), people = round.tickets.map(t => who.find(w => w.id === t.who) ?? who[0]!);
    cue({ op: 'set', jars: jarsOf(round.jars), guests: people.map(guestOf), glass }); cue({ op: 'hold', on: false });
    const g: Game = { round, people, at: 0, step: 'come', drink: emptyDrink(), miss: null, bubble: null, full: 0, running: false, hearts: people.map(() => ['todo', 'todo']), missed: [] };
    now.current.game = g; setGame(g); go('serve');
    later(call, 350);
  };
  /** The next one of the line walks up. */
  const call = (): void => {
    put({ step: 'come', drink: emptyDrink(), miss: null, bubble: null, running: false, full: 0 });
    wait('here', () => {
      const g = now.current.game;
      if (!g) return;
      audio.agua('bell'); cue({ op: 'glass', parts: ticket(g).order.parts, line: true }); cue({ op: 'hold', on: true });
      put({ step: 'pour' }); if (now.current.aloud) sayOrder();
    });
    cue({ op: 'come' });
  };
  /** One of the two hearts of who is served now: only the first time counts. */
  const heart = (which: 0 | 1, won: boolean, from?: Element | null): void => {
    const g = now.current.game;
    if (!g || g.hearts[g.at]![which] !== 'todo') return;
    const hearts = g.hearts.map((h, i): [HeartState, HeartState] => (i !== g.at ? h : which ? [h[0], won ? 'won' : 'lost'] : [won ? 'won' : 'lost', h[1]]));
    put({ hearts });
    if (!won) return;
    const r = from?.getBoundingClientRect();
    if (r && !prefersReducedMotion()) setFlight({ id: performance.now(), from: r });
    later(() => audio.agua('heart'), prefersReducedMotion() ? 0 : 620);
  };
  const serve = (): void => {
    const g = now.current.game;
    if (!g || g.step !== 'pour' || g.running || !marksIn(g.drink)) return;
    const t = ticket(g), person = g.people[g.at]!, m = missing(t.order, g.drink);
    audio.stopSay(); cue({ op: 'hold', on: false });
    if (m) {
      const text = missText(m, t.order, g.round.tell, t.lang), first = g.hearts[g.at]![0] === 'todo';
      put({ step: 'drink', bubble: null, ...(first ? { missed: [...g.missed, { who: person.name, what: 'drink', right: missShort(m, t.order, g.round.tell, t.lang) }] } : {}) });
      wait('back', () => {
        heart(0, false); cue({ op: 'hold', on: true });
        put({ step: 'pour', miss: m, bubble: { text: text.text, say: text.say, tone: 'miss', who: 'npc' in person ? person.npc : undefined } });
        if (now.current.aloud) app.say(text.say, 'es', 'npc' in person ? { who: person.npc } : undefined);
      });
      cue({ op: 'serve', ok: false });
      return;
    }
    const lines = ('npc' in person && AGUA_THANKS[person.npc]) || AGUA_THANKS_ANY, text = oneOf(lines), since = performance.now();
    heart(0, true, root.current?.querySelector('.s-agua__done'));
    put({ step: 'drink', miss: null, bubble: { text, say: text, tone: 'thanks', who: 'npc' in person ? person.npc : undefined } });
    if (now.current.aloud) app.say(text, 'es', 'npc' in person ? { who: person.npc } : undefined);
    wait('drunk', () => later(() => { audio.stopSay(); put({ step: 'pay', bubble: null }); }, Math.max(350, THANKS + (now.current.aloud ? 900 : 0) - (performance.now() - since))));
    cue({ op: 'serve', ok: true });
  };
  const first = (ok: boolean, how: string): void => {
    const g = now.current.game;
    if (!g) return;
    heart(1, ok, root.current?.querySelector('.s-agua__options .is-right, .s-agua__charge, .s-agua__bank, .s-agua__options button'));
    if (!ok) put({ missed: [...now.current.game!.missed, { who: g.people[g.at]!.name, what: 'money', right: how }] });
  };
  const paid = (n: number): void => {
    const g = now.current.game;
    if (!g || g.step !== 'pay') return;
    audio.stopSay(); put({ step: 'leave' }); cue({ op: 'pay', n });
    later(() => {
      wait('gone', () => { const h = now.current.game; if (!h) return; if (h.at + 1 < h.round.tickets.length) { put({ at: h.at + 1 }); call(); } else finish(); });
      cue({ op: 'leave' });
    }, 350 + n * 110);
  };
  const finish = (): void => {
    const g = now.current.game;
    if (!g) return;
    const hearts = g.hearts.flat().filter(h => h === 'won').length, pesos = g.round.tickets.reduce((n, t) => n + t.bill.total, 0);
    const r = app.ok(actions.finishAguas({ level: g.round.level, clients: g.round.tickets.length, hearts, pesos }));
    if (!r) { home(); return; }
    setRes(r); setSeen(false); go('end'); cue(r.won ? { op: 'party' } : { op: 'idle' });
    if (r.won) { audio.sfx('raceFinish', { gain: 0.8 }); confetti({ count: 70 }); }
  };

  // ───────────── the glass, in a game and at the inventing table ─────────────
  const poured = (jar: number, marks: number): void => {
    const g = now.current.game, m = now.current.mix;
    if (now.current.phase === 'mix' && m) { const n = Math.min(marks, MIX_PARTS - marksIn(m.drink)); blend({ running: false, ...(n > 0 ? { drink: pourInto(m.drink, m.jars[jar]!, n) } : {}) }); return; }
    if (now.current.phase !== 'serve' || !g) return;
    const n = Math.min(marks, ticket(g).order.parts - marksIn(g.drink));
    put({ running: false, ...(n > 0 && g.step === 'pour' ? { drink: pourInto(g.drink, g.round.jars[jar]!, n) } : {}) });
  };
  const runs = (): void => { if (now.current.phase === 'mix') blend({ running: true }); else if (now.current.phase === 'serve') put({ running: true }); };
  const tooFull = (): void => { if (now.current.phase === 'mix') blend({ running: false, full: (now.current.mix?.full ?? 0) + 1 }); else if (now.current.phase === 'serve') put({ running: false, full: (now.current.game?.full ?? 0) + 1 }); };
  const things = (d: Drink): void => { cue({ op: 'put', ice: d.ice, slices: d.slices, straw: d.straw, umbrella: d.umbrella }); if (now.current.phase === 'mix') blend({ drink: d }); else put({ drink: d }); };
  const empty = (): void => {
    const inMix = now.current.phase === 'mix';
    if (inMix) blend({ step: 'drink' }); else put({ step: 'drink' });
    cue({ op: 'hold', on: false });
    wait('clean', () => { cue({ op: 'hold', on: true }); if (inMix) blend({ step: 'pour', drink: emptyDrink(), full: 0 }); else put({ step: 'pour', drink: emptyDrink(), full: 0, miss: null }); });
    cue({ op: 'empty' });
  };

  // ───────────── inventing ─────────────
  const table = (): void => {
    if (!info) return;
    clear(); audio.stopSay();
    const jars = inOrder(mixJars(info.known)), who = (family.length ? rng.pick(family) : friends.length ? rng.pick(friends) : null);
    cue({ op: 'set', jars: jarsOf(jars), guests: who ? [guestOf(who)] : [], glass });
    const m: MixState = { drink: emptyDrink(), jars, step: 'come', full: 0, running: false, told: null };
    now.current.mix = m; setMix(m); go('mix'); coco(AGUA_SAY.mix);
    const ready = (): void => { cue({ op: 'glass', parts: MIX_PARTS, line: false }); cue({ op: 'hold', on: true }); blend({ step: 'pour' }); };
    if (who) { wait('here', ready); cue({ op: 'come' }); } else later(ready, 300);
  };
  /** Other fruits on the counter; who waits and what is in the glass stay (`set` with nobody in it). */
  const jars = (list: FlavorId[]): void => { const next = inOrder(list); cue({ op: 'set', jars: jarsOf(next), guests: [], glass }); audio.agua('slide'); blend({ jars: next }); };
  const taste = (): void => {
    const m = now.current.mix;
    if (!m || m.step !== 'pour' || m.running) return;
    audio.stopSay(); cue({ op: 'hold', on: false }); blend({ step: 'drink' });
    wait('drunk', () => {
      const r = app.ok(actions.tryRecipe(m.drink));
      if (!r) { again(); return; }
      const line = r.recipe ? (r.first ? AGUA_SAY.recipe : AGUA_RECIPES[r.recipe].line) : oneOf(AGUA_SAY.yum);
      blend({ step: 'told', told: { recipe: r.recipe, first: r.first, reward: r.reward, line } }); coco(line); world.npcEmote(AGUAS_HOST, 'cheer');
      if (r.recipe) { audio.sfx(r.first ? 'rare' : 'magic'); if (r.first) confetti({ count: 80 }); cue({ op: 'party' }); } else audio.agua('heart');
    });
    cue({ op: 'serve', ok: true });
  };
  const again = (): void => { cue({ op: 'glass', parts: MIX_PARTS, line: false }); cue({ op: 'hold', on: true }); blend({ step: 'pour', drink: emptyDrink(), told: null, full: 0 }); };

  // ───────────── the world ─────────────
  const heard = useRef({ poured, runs, tooFull }); heard.current = { poured, runs, tooFull };
  useEffect(() => {
    const off = [
      world.on('aguaPour', e => heard.current.poured(e.jar, e.marks)),
      world.on('aguaFull', () => heard.current.tooFull()),
      world.on('aguaAt', what => { const w = owed.current; if (w?.what === what) { owed.current = null; w.go(); } }),
      world.on('aguaSound', e => { audio.agua(e.what, Math.min(1, Math.max(0, e.hard))); if (e.what === 'open') heard.current.runs(); }),
    ];
    return () => { for (const f of off) f(); };
  }, []);

  // ───────────── ways out: from a game to the card, from the card to the island ─────────────
  const home = (): void => {
    clear(); audio.stopSay(); audio.agua('close');
    now.current.game = null; now.current.mix = null; setGame(null); setMix(null); setFlight(null);
    cue({ op: 'idle' }); go('card');
  };
  const step = (): boolean => {
    if (now.current.phase === 'card' || document.querySelector('.k-sheet-root')) return false; // (a question over the screen closes itself)
    audio.sfx('close');
    if (now.current.phase === 'shop' && shop.from === 'end') { audio.stopSay(); go('end'); } else home();
    return true;
  };
  const stepRef = useRef(step); stepRef.current = step;
  useEffect(() => {
    const off = onBack(() => stepRef.current()), key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && stepRef.current()) e.preventDefault(); };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);

  if (!info) return null;
  const toShop = (tab: ShopTab, from: 'card' | 'end'): void => { audio.stopSay(); setShop({ tab, from }); setSeen(from === 'end'); go('shop'); };
  const t = game && phase === 'serve' ? ticket(game) : null, L = game ? aguaLevel(game.round.stage, game.round.level) : null, who = game ? game.people[game.at]! : null;
  const has = L && { ice: L.ice[1] > 0, slices: L.slices[1] > 0, extras: L.extras > 0 };
  const inHand = game ? marksIn(game.drink) > 0 || game.drink.ice > 0 || game.drink.slices > 0 || game.drink.straw || game.drink.umbrella : false;
  const paying = !!game && (game.step === 'pay' || game.step === 'leave');
  const order = game && t && !paying && who && (
    <OrderCard key={game.at} who={who} text={game.step === 'come' ? null : orderOf(game).text} lang={t.lang} words={t.lang === 'en' ? orderWords(t.order, game.round.tell, iceMay(game)) : null} bubble={game.bubble} onSay={sayOrder} onWords={setReading}
      onSayBubble={() => { const b = now.current.game?.bubble; if (b) app.say(b.say, 'es', b.who ? { who: b.who } : undefined); }} />
  );
  const tray = game && t && !paying && has && (
    <Tray innerRef={side ? undefined : panel} has={has} drink={game.drink} on={game.step === 'pour'} ready={game.step === 'pour' && marksIn(game.drink) > 0 && !game.running} empty={game.step === 'pour' && inHand && !game.running} pulse={!!game.miss && mustEmpty(t.order, game.drink)}
      tip={game.at === 0 && !marksIn(game.drink) && !game.running && game.step !== 'drink' && info.served < 20 ? AGUA_UI.hold : null} done={AGUA_UI.serve} onPut={things} onEmpty={empty} onDone={serve} />
  );
  // for the scenarios: what is asked for, by jar, and what comes next
  const plan = t && game ? `${t.order.pours.map(p => `${game.round.jars.indexOf(p.flavor)}:${p.marks}`).join(',')}|${t.order.ice}|${t.order.slices}|${t.order.straw ? 1 : 0}|${t.order.umbrella ? 1 : 0}` : undefined;
  return (
    <div class="s-agua" ref={root} data-phase={phase} data-step={phase === 'mix' ? mix?.step : game?.step} data-at={game?.at} data-level={game?.round.level ?? info.game.level} data-order={plan} data-kind={t?.bill.kind} data-right={t?.bill.right} data-target={t?.bill.build?.target} data-marks={phase === 'mix' && mix ? marksIn(mix.drink) : game ? marksIn(game.drink) : undefined}>
      {phase === 'card' && <LevelCard innerRef={panel} info={info} onSay={coco} onPlay={start} onShop={tab => toShop(tab, 'card')} onMix={table} onClose={close} />}
      {phase === 'shop' && <ShopCard innerRef={panel} info={info} tab={shop.tab} onTab={tab => setShop({ ...shop, tab })} onSay={coco} onBack={() => step()} />}

      {phase === 'serve' && game && t && who && (
        <>
          <header class="s-agua__top" ref={head}>
            <div class="s-agua__bar"><Strip hearts={game.hearts} at={game.at} /><IconButton hud icon="close" label="Salir del juego" sound="close" onClick={home} /></div>
            {!side && order}
          </header>
          {!paying && <JarTags key={game.round.jars.join()} jars={game.round.jars} lang={t.lang} on={game.step === 'pour'} full={game.full} />}
          {side && !paying && <div class="cz-card s-agua__side" ref={panel}>{order}{tray}</div>}
          {!side && tray}
          {paying && <PayPanel key={game.at} innerRef={panel} side={side} who={who} ticket={t} round={game.round} glass={glass} aloud={aloud} onFirst={first} onPaid={paid} onSay={(text, lang) => app.say(text, lang)} />}
        </>
      )}
      {flight && <Flight key={flight.id} from={flight.from} root={root} onDone={() => setFlight(null)} />}

      {phase === 'mix' && mix && <MixTable info={info} m={mix} head={head} foot={panel} side={side} cue={cue} onPut={things} onEmpty={empty} onTaste={taste} onJars={jars} onAgain={again} onBack={() => step()} />}

      {phase === 'end' && game && res && <EndCard innerRef={panel} info={info} res={res} clients={game.round.tickets.length} hearts={game.hearts.flat().filter(h => h === 'won').length} missed={game.missed} seen={seen} onSay={coco} onAgain={() => start(res.game?.levelUp ? res.game.next : game.round.level)} onShop={() => toShop('stand', 'end')} onLeave={close} />}
    </div>
  );
}

/** A heart on its way from where it was won to its place in the row of customers. */
function Flight({ from, root, onDone }: { from: DOMRect; root: { current: HTMLDivElement | null }; onDone(): void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current, to = [...(root.current?.querySelectorAll('.s-agua__strip .is-at .is-won') ?? [])].pop()?.getBoundingClientRect();
    if (!el || !to) { onDone(); return; }
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, x1 = to.left + to.width / 2, y1 = to.top + to.height / 2, mx = (x0 + x1) / 2 + (x1 < x0 ? 60 : -60), my = Math.min(y0, y1) + Math.abs(y0 - y1) * 0.25;
    const at = (t: number): string => `translate(${(1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1}px, ${(1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1}px)`;
    const a = el.animate([{ transform: `${at(0)} scale(0.3)`, opacity: 0 }, { transform: `${at(0)} translateY(-22px) scale(1.5)`, opacity: 1, offset: 0.24 }, ...[0.2, 0.4, 0.6, 0.8, 1].map(t => ({ transform: `${at(t)} scale(${1.5 - t * 1.05})`, opacity: 1, offset: 0.24 + t * 0.76 }))], { duration: 720, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'both' });
    a.onfinish = onDone;
    return () => { a.onfinish = null; a.cancel(); };
  }, []);
  return <span class="s-agua__flight" ref={ref} aria-hidden="true"><svg viewBox="0 0 32 32" width="44" height="44"><path d="M16 28C16 28 3.5 20.5 3.5 11.500C3.5 7 6.8 4 10.5 4C13 4 15 5.5 16 7.500C17 5.5 19 4 21.5 4C25.2 4 28.5 7 28.5 11.500C28.5 20.5 16 28 16 28Z" fill="#ff7fae" stroke="#fff" stroke-width="2.6" /><path d="M8 12C8 9.5 9.3 8.2 11.3 8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" /></svg></span>;
}

defineScreen({ id: 'aguas', layout: 'bare', world: 'spotgame', ownsRewards: true, component: AguasScreen });
