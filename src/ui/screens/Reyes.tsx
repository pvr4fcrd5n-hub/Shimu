/**
 * La Rosca de Reyes (`reyes`, bare, world mode 'spotgame'): the long table on the plaza from Jan 5 to Jan 10
 * (docs/GAME_DESIGN.md "La Rosca de Reyes").
 *   hello   Nana Coco's card, what will happen in three little drawings
 *   adorn   eight toppings, sixteen places; a pattern that goes all the way round is noticed
 *   hide    three dolls hop into the dough · bake: under its dome
 *   cut     so many people, so many equal parts · name: what each part is called · and again as more arrive
 *   choose  the player's piece · bite: one by one, whoever finds a doll is cheered
 *   prize   what it paid
 * The world shows and says when (`reyesAt`), what a finger touched (`reyesTouch`) and what is heard; the asking, the counting
 * and the words are here, by the rules of src/core/rosca.ts. Nothing is lost by leaving: a bread left half-way waits for them.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { cutOk, patternOf, roscaRound, surprise, type RoscaResult, type RoscaRound } from '../../core/rosca';
import { friendList, otherProfiles, readAloud, rosca as roscaOf } from '../../core/selectors';
import { stageOf } from '../../core/siblings';
import type { DayKey, NpcId, ProfileId } from '../../core/types';
import { createRng } from '../../core/util/rng';
import {
  ROSCA_BITES, ROSCA_BITES_ANY, ROSCA_HINT, ROSCA_HOST, ROSCA_NAME, ROSCA_PARTS, ROSCA_SAY, roscaAsk, roscaDone, roscaFew, roscaIs, roscaMany, roscaManyIs, roscaPattern, roscaShare, roscaUneven,
  type RoscaPart,
} from '../../data/rosca';
import type { RoscaTop } from '../../data/schema';
import type { RoscaCue, RoscaMoment, RoscaTouch } from '../../engine/api';
import { onBack } from '../app/back';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { IconButton, confetti, toast } from '../kit';
import { oneOf, useCover } from './cuarzo/parts';
import { Picado, RingParts, Uneven } from './reyes/art';
import { Hello, Prize } from './reyes/cards';
import { Adorn, Answer, Choose, Cut, LEAST, Many, MyBite, Names, Same } from './reyes/panels';
import { Bubble, Pattern, Say, Spark, topOf, useFaces, type Person } from './reyes/parts';
import './Reyes.css';

const C = CONFIG.rosca;
type Phase = 'hello' | 'adorn' | 'hide' | 'bake' | 'cut' | 'name' | 'choose' | 'bite' | 'prize';
type Tops = (RoscaTop | null)[];
interface Game {
  tops: Tops; round: RoscaRound; /** Everybody but the player, in the order of their seats. */ guests: Person[];
  /** The step of the cutting, every cut that is made (the first one is Nana Coco's), and those who have come (with the player). */
  step: number; made: number[]; here: number;
  /** The player finds a doll; today's prize was already paid when it began. */
  mine: boolean; free: boolean;
}
type Quiz = { is: 'part'; part: RoscaPart; options: RoscaPart[]; no: number[]; right: boolean } | { is: 'many'; small: RoscaPart; big: RoscaPart; options: number[]; no: number[]; right: boolean };
type Talk = { text: string; soft?: boolean; uneven?: { from: number; a: number; b: number; of: number }; whole?: RoscaPart };
interface Biting { at: number; seat: number; /** Null: chewing. */ text: string | null; found: boolean; bites: number; busy: boolean }

/** A bread left half-way waits here for its player while the game is open. */
const kept = new Map<ProfileId, { day: DayKey; game: Game; phase: Phase }>();
/** The world owes a moment: after this long the party goes on by itself (a device that slept). */
const PATIENCE = 15000;
/** Time to read a line (ms), and to hear it. */
const reading = (text: string, aloud: boolean): number => (700 + text.length * 42) * (aloud ? 1.4 : 1);
/** A second tap in the same place, this soon after the buttons changed, does nothing. */
const TWICE = { ms: 420, px: 48, of: 700 };
const EMPTY: Tops = Array.from({ length: C.places }, () => null);
const PARTS = Object.keys(ROSCA_PARTS) as RoscaPart[];

function ReyesScreen({ close }: ScreenComponentProps<'reyes'>) {
  const app = useApp();
  const { world, audio, actions } = app;
  const pid = useProfileId(), me = useProfile();
  const info = useSave((s, env) => (pid ? roscaOf(s, env, pid) : null), [pid]);
  const older = useSave(s => (pid && s.profiles[pid] ? stageOf(s.profiles[pid]!) : 'peque'), [pid]) === 'grande';
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  // who may come: Nana Coco, who is there already, the brothers and sisters, then the friends whose island is open, then anybody
  const family = useSave(s => otherProfiles(s, pid).map((c): Person => ({ id: `sib:${c.id}`, name: c.name, look: c.avatar, outfit: c.outfit })), [pid]);
  const friends = useSave((s, env) => (pid ? friendList(s, env, pid).map(f => ({ id: `npc:${f.npc}`, name: f.name, npc: f.npc, near: f.reachable })) : []), [pid]);
  const [phase, setPhase] = useState<Phase>('hello');
  const [game, setGame] = useState<Game | null>(null);
  const [half, setHalf] = useState<Phase | null>(null);
  const [talk, setTalk] = useState<Talk>({ text: '' });
  const [same, setSame] = useState(false);
  const [pick, setPick] = useState<RoscaTop | null>('cherry');
  const [unit, setUnit] = useState<RoscaTop[] | null>(null);
  const [asked, setAsked] = useState(false), [glow, setGlow] = useState(false), [touched, setTouched] = useState(0);
  const [spark, setSpark] = useState<{ at: number; of: number; good: boolean; key: number } | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [biting, setBiting] = useState<Biting | null>(null);
  const [shout, setShout] = useState<{ text: string; who?: string } | null>(null);
  const [res, setRes] = useState<{ res: RoscaResult; title: string; text: string } | null>(null), [worn, setWorn] = useState(false);
  const panel = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  const timers = useRef(new Set<number>());
  const rng = useMemo(() => createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), []);
  // the world's events are heard once and read the newest state from here
  const now = useRef({ phase, game, aloud, info, asked, same, pick, quiz, biting });
  now.current = { ...now.current, aloud, info };
  /** One thing at a time: the world owes a moment, the words want to be read; a tap means that they were. */
  const beat = useRef<{ what: RoscaMoment | null; came: boolean; read: boolean; since: number; /** Not even a tap hurries it before this (ms). */ hold: number; go(): void } | null>(null);
  /** The mark touched while the knife was still in the bread. */
  const early = useRef<number | null>(null), cutting = useRef(false), misses = useRef(0), helped = useRef(false), wrongs = useRef(0);
  /** Places filled by «Sorpréndeme», the patterns already cheered, and what was already said. */
  const lucky = useRef(new Set<number>()), cheered = useRef(new Set<string>()), told = useRef(new Set<string>());
  /** What it paid and nobody has shown yet. */
  const unseen = useRef<RoscaResult | null>(null);

  const cue = (c: RoscaCue): void => world.spotGame('reyes', c);
  const later = (fn: () => void, ms: number): number => { const t = window.setTimeout(() => { timers.current.delete(t); fn(); }, ms); timers.current.add(t); return t; };
  const quiet = (): void => { beat.current = null; cutting.current = false; early.current = null; for (const t of timers.current) window.clearTimeout(t); timers.current.clear(); setSpark(null); setShout(null); setUnit(null); };
  const put = (p: Partial<Game>): Game => { const g = { ...now.current.game!, ...p }; now.current.game = g; setGame(g); return g; };
  const putAsked = (on: boolean): void => { now.current.asked = on; setAsked(on); };
  const putQuiz = (q: Quiz | null): void => { now.current.quiz = q; setQuiz(q); };
  const putBiting = (b: Biting | null): void => { now.current.biting = b; setBiting(b); };
  const fresh = useRef(0), spot = useRef({ x: -99, y: -99, t: -9999 });
  const go = (p: Phase): void => { fresh.current = performance.now(); now.current.phase = p; setPhase(p); };
  const twice = (e: MouseEvent): void => {
    const t = performance.now(), near = e.detail > 0 && t - spot.current.t < TWICE.of && Math.hypot(e.clientX - spot.current.x, e.clientY - spot.current.y) < TWICE.px;
    spot.current = { x: e.clientX, y: e.clientY, t };
    if (near && t - fresh.current < TWICE.ms) { e.stopPropagation(); e.preventDefault(); }
  };
  const speak = (text: string, lang: 'es' | 'en' = 'es', who?: string): void => app.say(text, lang, who ? { who } : undefined);
  /** Nana Coco says it on her card, and aloud to who wants it read. */
  const coco = (t: Talk | string): void => { const x = typeof t === 'string' ? { text: t } : t; setTalk(x); if (now.current.aloud) speak(x.text, 'es', ROSCA_HOST); };
  const again = (): void => speak(talk.text, 'es', ROSCA_HOST);

  const settle = (force?: boolean): void => {
    const b = beat.current;
    if (!b || !b.came || !(b.read || force)) return;
    beat.current = null; b.go();
  };
  /** Then `next`: once the world has said `what` (null: it owes nothing) and `ms` have passed, or a tap hurries the words. */
  const after = (what: RoscaMoment | null, ms: number, next: () => void, hold = 350): void => {
    const b = { what, came: !what, read: false, since: performance.now(), hold, go: next };
    beat.current = b;
    later(() => { b.read = true; if (beat.current === b) settle(); }, ms);
    if (what) later(() => { if (beat.current === b) { b.came = b.read = true; settle(); } }, Math.max(ms, PATIENCE));
  };

  useLayoutEffect(() => () => {
    keep(); quiet(); audio.stopSay(); cue({ op: 'idle' });
    // (who left before the prize card still hears what it was)
    const r = unseen.current, item = r && (r.doll ?? (r.crown ? app.game.data.rosca?.crown : null)), name = item ? app.game.data.items[item]?.name : null, pearls = r?.reward.pearls ?? 0;
    if (r && (name || pearls)) toast({ text: name ? `Ganaste: ${name}` : `Ganaste ${pearls} perlas`, icon: name ? 'gift' : 'pearl', tone: 'honey' });
  }, []);
  /** Out, a moment after the touch: its second tap would press what is under the button on the island. */
  const leave = (): void => { fresh.current = performance.now(); later(close, 280); };
  useCover(panel, [phase, same, !!info, (game?.here ?? 0) > 1, quiz?.is, quiz?.right, biting?.seat === 0], { top: phase === 'hello' || phase === 'prize' ? undefined : head });

  // ───────────── hello ─────────────
  const keep = (): void => {
    const { game: g, phase: p, info: i } = now.current, day = app.game.env().day;
    if (!pid || !g || !i || p === 'hello') return;
    // (once it is paid there is nothing to keep, nor in an empty ring)
    if (p === 'prize' || unseen.current || (p === 'adorn' && !g.tops.some(Boolean))) { kept.delete(pid); return; }
    kept.set(pid, { day, game: g, phase: p === 'hide' || p === 'bake' ? 'adorn' : p === 'bite' ? 'choose' : p });
  };
  const waiting = (): { game: Game; phase: Phase } | null => { const k = pid ? kept.get(pid) : undefined; return k && k.day === app.game.env().day && k.game.free === !!now.current.info?.today ? k : null; };
  const hello = (): void => {
    keep(); quiet(); audio.stopSay(); cue({ op: 'idle' });
    now.current.game = null; setGame(null); putQuiz(null); putBiting(null); putAsked(false); setSame(false); now.current.same = false;
    const i = now.current.info, w = waiting();
    setHalf(w?.phase ?? null); go('hello');
    coco(w ? ROSCA_SAY.half : i?.today ? ROSCA_SAY.again : i?.first ? ROSCA_SAY.hello : ROSCA_SAY.day);
  };
  useEffect(hello, []);

  // ───────────── the raw dough ─────────────
  const begin = (): void => {
    if (pid) kept.delete(pid);
    quiet(); audio.stopSay();
    const i = now.current.info; if (!i) return;
    const mine = i.today ? rng.chance(C.luck) : i.lucky;
    const round = roscaRound({ first: i.first, days: i.days, mine, doll: i.next }, rng), seats = Math.max(...round.steps.map(s => s.people)) - 1;
    const others = friends.filter(f => f.npc !== ROSCA_HOST);
    const guests = [...friends.filter(f => f.npc === ROSCA_HOST), ...family, ...rng.shuffle(others.filter(f => f.near)), ...rng.shuffle(others.filter(f => !f.near))].slice(0, seats);
    const last = i.tops?.some(Boolean) ? i.tops : null, g: Game = { tops: last ?? EMPTY, round, guests, step: 0, made: [], here: 1, mine, free: i.today };
    now.current.game = g; setGame(g); unseen.current = null; setRes(null); setWorn(false); cheered.current.clear(); told.current.clear(); lucky.current.clear();
    choosePick('cherry', true);
    cue({ op: 'dough', tops: g.tops }); now.current.same = !!last; setSame(!!last); go('adorn');
    coco(last ? ROSCA_SAY.same : ROSCA_SAY.adorn);
  };
  const resume = (): void => {
    const w = waiting(); if (!w) { begin(); return; }
    const g = w.game;
    quiet(); audio.stopSay(); now.current.game = g; setGame(g); misses.current = 0; helped.current = false;
    if (w.phase === 'adorn') { choosePick('cherry', true); cue({ op: 'dough', tops: g.tops }); go('adorn'); coco(ROSCA_SAY.adorn); return; }
    const of = g.round.steps[0]!.of;
    cue({ op: 'bread', tops: g.tops, cuts: g.made.length ? g.made : [0], of }); if (!g.made.length) put({ made: [0] });
    if (w.phase === 'choose') { go('choose'); seat(g.round.steps.length - 1, choosing); return; }
    putAsked(false); go('cut');
    const s = g.round.steps[g.step]!;
    seat(g.step, () => (s.cuts.every(c => now.current.game!.made.includes(c)) ? name() : ask()));
  };
  const choosePick = (t: RoscaTop | null, silent?: boolean): void => {
    now.current.pick = t; setPick(t);
    if (silent) return;
    audio.stopSay();
    if (t) speak(topOf(t).en, 'en'); else if (!told.current.has('off')) { told.current.add('off'); coco(ROSCA_SAY.off); }
  };
  const place = (at: number): void => {
    const g = now.current.game!, sel = now.current.pick, had = g.tops[at] ?? null;
    if (now.current.same || at < 0 || at >= g.tops.length) return;
    const top = sel === had ? null : sel;
    if (!top && !had) return;
    const tops = g.tops.map((t, i) => (i === at ? top : t));
    lucky.current.delete(at); cue({ op: 'top', at, top }); setUnit(null); put({ tops }); adorned(tops);
  };
  /** Something to say about the ring as it is now: a pattern, that it is full, that it could go into the oven. Each once. */
  const adorned = (tops: Tops): void => {
    const u = patternOf(tops), n = tops.filter(Boolean).length;
    if (u) {
      const turns = u.map((_, i) => [...u.slice(i), ...u.slice(0, i)].join()).sort()[0]!; // (the same one, wherever it begins)
      if (cheered.current.has(turns)) return;
      cheered.current.add(turns); told.current.add('full');
      later(() => { if (now.current.phase !== 'adorn') return; setUnit(u); audio.sfx('success'); confetti({ count: 40 }); coco(roscaPattern(u)); later(() => setUnit(x => (x === u ? null : x)), 7000); }, 380);
      return;
    }
    const say = n === C.places ? 'full' : n >= LEAST ? 'eight' : null;
    if (say && !told.current.has(say)) { told.current.add(say); told.current.add('eight'); coco(ROSCA_SAY[say]); }
  };
  const fill = (): void => {
    const g = now.current.game!;
    // (once more: other ones where the last surprise put its own)
    const free = g.tops.some(t => !t), base = free ? g.tops : g.tops.map((t, i) => (lucky.current.has(i) ? null : t));
    if (!base.some(t => !t)) { audio.sfx('hint'); coco({ text: ROSCA_SAY.noRoom, soft: true }); return; }
    let tops = surprise(base, rng);
    for (let i = 0; i < 6 && !free && tops.every((t, k) => t === g.tops[k]); i++) tops = surprise(base, rng);
    const put16 = tops.map((t, i) => i).filter(i => !base[i]);
    lucky.current = new Set([...(free ? lucky.current : []), ...put16]);
    setUnit(null); put({ tops }); audio.sfx('magic', { gain: 0.6 });
    put16.forEach((at, k) => later(() => cue({ op: 'top', at, top: now.current.game!.tops[at] ?? null }), 60 * k));
    later(() => { if (now.current.phase === 'adorn') adorned(now.current.game!.tops); }, 60 * put16.length + 250);
  };
  const oven = (): void => {
    const g = now.current.game!, n = g.tops.filter(Boolean).length;
    if (n < LEAST) { audio.sfx('hint'); coco({ text: roscaFew(LEAST - n), soft: true }); return; }
    quiet(); audio.sfx('tap'); audio.stopSay();
    // (nothing of a surprise is still on its way)
    cue({ op: 'dough', tops: g.tops }); go('hide'); coco(ROSCA_SAY.hide); cue({ op: 'hide', dolls: 3 });
    after('hidden', reading(ROSCA_SAY.hide, now.current.aloud), () => {
      go('bake'); coco(ROSCA_SAY.bake); cue({ op: 'bake' });
      after('baked', reading(ROSCA_SAY.bake, now.current.aloud), firstCut);
    });
  };

  // ───────────── equal parts ─────────────
  const firstCut = (): void => {
    const of = now.current.game!.round.steps[0]!.of;
    put({ step: 0, made: [0], here: 1 }); putAsked(false); go('cut'); coco(ROSCA_SAY.first);
    later(() => { cue({ op: 'cut', at: 0, of, ok: true }); }, 500);
    after('cut', reading(ROSCA_SAY.first, now.current.aloud), () => arrive(0));
  };
  /** Those of step `k` sit down. */
  const seat = (k: number, then: () => void, ms = 700): void => {
    const g = now.current.game!, n = g.round.steps[k]!.people;
    put({ step: Math.min(k, g.round.steps.length - 1), here: n });
    cue({ op: 'guests', who: g.guests.slice(0, n - 1).map(p => ('npc' in p ? { npc: p.npc } : { look: p.look, outfit: p.outfit })) });
    after('seated', ms, then);
  };
  const arrive = (k: number): void => { putAsked(false); go('cut'); coco(ROSCA_SAY.coming); seat(k, ask, now.current.aloud ? 1900 : 900); };
  const ask = (): void => {
    const g = now.current.game!, s = g.round.steps[g.step]!;
    misses.current = 0; helped.current = false; early.current = null; setGlow(false);
    cue({ op: 'marks', of: s.of }); go('cut'); putAsked(true); setTouched(t => t + 1); coco(roscaAsk(s.people, g.step > 0));
  };
  const missing = (g: Game): number[] => g.round.steps[g.step]!.cuts.filter(c => !g.made.includes(c));
  const help = (): void => { const g = now.current.game!; helped.current = true; setGlow(true); cue({ op: 'marks', of: g.round.steps[g.step]!.of, glow: missing(g) }); };
  const hint = (): void => { const g = now.current.game!; if (!now.current.asked) return; audio.sfx('hint'); audio.stopSay(); coco(ROSCA_HINT[g.round.steps[g.step]!.people] ?? ROSCA_SAY.adorn); help(); setTouched(t => t + 1); };
  const knife = (at: number): void => {
    const g = now.current.game!, s = g.round.steps[g.step]!;
    if (!now.current.asked) return;
    if (cutting.current) { early.current = at; return; }
    setTouched(t => t + 1);
    if (g.made.includes(at)) { audio.sfx('hint', { gain: 0.6 }); coco({ text: ROSCA_SAY.taken, soft: true }); return; }
    const good = cutOk(s, g.made, at);
    cutting.current = true;
    cue({ op: 'cut', at, of: s.of, ok: good });
    if (good) put({ made: [...g.made, at].sort((a, b) => a - b) });
    after(good ? 'cut' : 'healed', 0, () => { cutting.current = false; if (good) opened(at); else closed(at, g, s.of, s.people); });
  };
  const burst = (at: number, of: number, good: boolean): void => { const key = performance.now(); setSpark({ at, of, good, key }); later(() => setSpark(x => (x?.key === key ? null : x)), 900); };
  const opened = (at: number): void => {
    const g = now.current.game!, s = g.round.steps[g.step]!, left = missing(g);
    burst(at, s.of, true); misses.current = 0;
    try { navigator.vibrate?.(18); } catch { /* not here */ }
    if (left.length) {
      if (helped.current) cue({ op: 'marks', of: s.of, glow: left });
      coco(oneOf(ROSCA_SAY.right)); nextTouch(); return;
    }
    putAsked(false); early.current = null; setGlow(false); cue({ op: 'marks', of: 0 });
    audio.sfx('success'); confetti({ count: 50 }); coco(roscaDone(s.people));
    after(null, reading(roscaDone(s.people), now.current.aloud), name);
  };
  const nextTouch = (): void => { const e = early.current; early.current = null; if (e !== null) later(() => knife(e), 60); };
  /** Why not there: the two pieces it would have left. */
  const closed = (at: number, g: Game, of: number, people: number): void => {
    const made = g.made, from = [...made].reverse().find(c => c < at) ?? made[made.length - 1]! - of, to = made.find(c => c > at) ?? made[0]! + of;
    const a = at - from, b = to - at, each = of / people, ring = { from: (from + of) % of, a, b, of }, near = missing(g).some(c => Math.abs(c - at) === 1 || Math.abs(c - at) === of - 1);
    burst(at, of, false); misses.current++;
    const text = a + b === each ? ROSCA_SAY.enough : near && misses.current % 2 ? ROSCA_SAY.near : a === b ? ROSCA_SAY.two : people === 3 ? roscaShare(each, Math.min(a, b)) : roscaUneven(a, b, wrongs.current++);
    coco({ text, soft: true, ...(a + b === each ? {} : { uneven: ring }) });
    if (misses.current >= C.hint.misses) help();
    nextTouch();
  };
  // a while without a touch: the right marks shine
  useEffect(() => {
    if (phase !== 'cut' || !asked || glow) return;
    const t = window.setTimeout(help, C.hint.seconds * 1000);
    return () => window.clearTimeout(t);
  }, [phase, asked, glow, touched]);

  // ───────────── what each part is called ─────────────
  const name = (): void => {
    const g = now.current.game!, part = g.round.steps[g.step]!.part, near = PARTS.filter(p => p !== part).sort((a, b) => Math.abs(PARTS.indexOf(a) - PARTS.indexOf(part)) - Math.abs(PARTS.indexOf(b) - PARTS.indexOf(part)));
    putQuiz({ is: 'part', part, options: rng.shuffle([part, ...rng.shuffle(near.slice(0, 3)).slice(0, 2)]), no: [], right: false });
    go('name'); coco(ROSCA_NAME);
  };
  const many = (small: RoscaPart, big: RoscaPart): void => {
    const n = roscaManyIs(small, big).n;
    putQuiz({ is: 'many', small, big, options: rng.shuffle([n, n + 1, n + 2]), no: [], right: false });
    go('name'); coco({ text: roscaMany(small, big), whole: big });
  };
  const answer = (i: number): void => {
    const q = now.current.quiz; if (!q || q.right || q.no.includes(i)) return;
    const good = q.is === 'part' ? q.options[i] === q.part : q.options[i] === roscaManyIs(q.small, q.big).n;
    if (!good) {
      audio.sfx('wrong', { gain: 0.6 }); putQuiz({ ...q, no: [...q.no, i] });
      coco(q.is === 'part' ? { text: oneOf(ROSCA_SAY.noName), soft: true } : { text: oneOf(ROSCA_SAY.noMany), soft: true, whole: q.big }); return;
    }
    audio.sfx('correct'); audio.stopSay(); fresh.current = performance.now(); putQuiz({ ...q, right: true });
    const es = q.is === 'part' ? roscaIs(q.part) : roscaManyIs(q.small, q.big).es, en = english(q);
    coco(es); later(() => speak(en, 'en'), now.current.aloud ? 700 + es.length * 72 : 350);
    after(null, now.current.aloud ? 2400 + es.length * 72 + en.length * 50 : 3400, named);
  };
  const english = (q: Quiz): string => (q.is === 'part' ? ROSCA_PARTS[q.part].en : roscaManyIs(q.small, q.big).en);
  const named = (): void => {
    const g = now.current.game!, q = now.current.quiz, last = g.step >= g.round.steps.length - 1;
    beat.current = null;
    // (the older ones, once: two of these are one of those)
    if (last && older && q?.is === 'part') { many(q.part, g.round.steps[g.step - 1]!.part); return; }
    if (!last) { putQuiz(null); arrive(g.step + 1); return; }
    choosing();
  };

  // ───────────── a piece for everybody ─────────────
  const choosing = (): void => { putQuiz(null); putAsked(true); go('choose'); cue({ op: 'choose' }); coco(ROSCA_SAY.choose); };
  const take = (piece: number): void => {
    if (!now.current.asked || piece < 0 || piece >= now.current.game!.made.length) return;
    putAsked(false); audio.sfx('collect'); cue({ op: 'mine', piece }); go('bite'); coco(ROSCA_SAY.served);
    after('served', reading(ROSCA_SAY.served, now.current.aloud), () => bite(0));
  };
  const bite = (i: number): void => {
    const g = now.current.game!, who = g.round.order[i];
    if (who === undefined) { finish(); return; }
    setShout(null);
    if (who === 0) { fresh.current = performance.now(); putBiting({ at: i, seat: 0, text: null, found: false, bites: 0, busy: false }); cue({ op: 'turn', seat: 0 }); coco(ROSCA_SAY.mine); return; }
    const p = g.guests[who - 1]!, doll = g.round.dolls[who] ?? null, npc = 'npc' in p ? p.npc as NpcId : null, own = npc ? ROSCA_BITES[npc] : undefined;
    putBiting({ at: i, seat: who, text: null, found: false, bites: 0, busy: true });
    cue({ op: 'bite', seat: who, doll });
    after('bitten', 450, () => {
      const text = doll !== null ? own?.found ?? ROSCA_BITES_ANY.found : own?.none ?? ROSCA_BITES_ANY.none[(who - 1) % ROSCA_BITES_ANY.none.length]!;
      putBiting({ at: i, seat: who, text, found: doll !== null, bites: 0, busy: false });
      if (now.current.aloud) { if (npc) speak(text, 'es', npc); else speak(text); }
      if (doll !== null) { setShout({ text: ROSCA_SAY.found, who: p.name }); confetti({ count: 70 }); }
      after(null, Math.max(doll !== null ? 2800 : 1900, now.current.aloud ? 700 + text.length * 70 : 0), () => bite(i + 1));
    });
  };
  const eager = useRef(false);
  const myBite = (): void => {
    const g = now.current.game!, b = now.current.biting;
    if (!b || b.seat !== 0 || b.bites >= 2) return;
    if (b.busy) { eager.current = b.bites === 1; return; } // (the second bite was asked for with the mouth full: it comes next)
    const last = b.bites === 1, doll = last && g.mine ? g.round.dolls[0] ?? null : null;
    audio.stopSay(); putBiting({ ...b, bites: b.bites + 1, busy: true });
    if (last) pay();
    cue({ op: 'bite', seat: 0, doll });
    after('bitten', 350, () => {
      putBiting({ ...now.current.biting!, busy: false, found: doll !== null });
      if (!last) { if (eager.current) { eager.current = false; myBite(); } else coco(ROSCA_SAY.notYet); return; }
      if (doll === null) { const line = g.round.order.slice(b.at + 1).some(w => (g.round.dolls[w] ?? null) !== null) ? ROSCA_SAY.crumbs : ROSCA_SAY.onlyBread; coco(line); after(null, reading(line, now.current.aloud), () => bite(b.at + 1)); return; }
      // everything stops for a moment
      later(() => {
        setShout({ text: ROSCA_SAY.found }); audio.sfx('rare'); confetti({ count: 160 }); speak(ROSCA_SAY.found, 'es', ROSCA_HOST); setTalk({ text: ROSCA_SAY.found });
        try { navigator.vibrate?.([30, 60, 30]); } catch { /* not here */ }
        // (first their face with the doll over it, then everybody)
        after(null, 2700, () => { setShout(null); cue({ op: 'party' }); after(null, 2600, () => bite(b.at + 1), 900); }, 1300);
      }, 420);
    });
  };

  // ───────────── the prize ─────────────
  const paid = useRef<RoscaResult | null>(null);
  const pay = (): void => {
    const g = now.current.game!, r = app.ok(actions.shareRosca({ tops: g.tops, found: g.mine }));
    paid.current = r; unseen.current = r && (r.reward.pearls || r.reward.items?.length) ? r : null;
  };
  const finish = (): void => {
    const g = now.current.game!, r = paid.current;
    if (pid) kept.delete(pid);
    if (!r) { now.current.game = null; hello(); return; } // (the season ended while they were eating)
    quiet(); audio.stopSay();
    const text = g.free ? (g.mine ? ROSCA_SAY.funFound : ROSCA_SAY.fun) : r.doll ? ROSCA_SAY.invite : g.mine ? ROSCA_SAY.keep : ROSCA_SAY.others;
    if (!g.mine) cue({ op: 'party' });
    unseen.current = null; putBiting(null); setRes({ res: r, title: r.doll ? '¡Un muñequito!' : '¡Qué rica rosca!', text }); go('prize'); audio.sfx(r.doll || r.crown ? 'rare' : 'success');
    if (now.current.aloud) later(() => speak(text, 'es', ROSCA_HOST), 500);
  };
  const wear = (): void => { const crown = app.game.data.rosca?.crown; if (!crown || !app.ok(actions.equip(crown))) return; audio.sfx('equip'); setWorn(true); confetti({ count: 50 }); };

  // ───────────── the world and the finger ─────────────
  const at = (what: RoscaMoment): void => { const b = beat.current; if (b?.what === what && !b.came) { b.came = true; settle(); } };
  /** This finger came down to hurry the words: what it lifts from is not an answer to the question that came up under it. */
  const spent = useRef(false);
  const touch = (t: RoscaTouch): void => {
    const p = now.current.phase; if (spent.current) return;
    if (p === 'adorn' && t.what === 'place') place(t.at);
    else if (p === 'cut' && t.what === 'mark') knife(t.at);
    else if (p === 'choose' && t.what === 'piece') take(t.at);
  };
  const heard = useRef({ at, touch }); heard.current = { at, touch };
  useEffect(() => {
    const off = [world.on('reyesAt', what => heard.current.at(what)), world.on('reyesTouch', t => heard.current.touch(t)), world.on('reyesSound', e => audio.reyes(e.what, e.at, e.hard))];
    // a tap anywhere hurries what is only being read
    const hurry = (e: PointerEvent): void => { spent.current = false; const b = beat.current; if (!b || performance.now() - b.since < b.hold || (e.target as Element | null)?.closest?.('button')) return; if (now.current.phase === 'cut' && now.current.asked) return; b.read = true; settle(true); spent.current = beat.current !== b; };
    window.addEventListener('pointerdown', hurry, true);
    return () => { for (const f of off) f(); window.removeEventListener('pointerdown', hurry, true); };
  }, []);

  // ───────────── ways out: to the card, and from it to the island ─────────────
  const back = (): boolean => { if (now.current.phase === 'hello' || now.current.phase === 'prize' || unseen.current) return false; audio.sfx('close'); hello(); return true; };
  const backRef = useRef(back); backRef.current = back;
  useEffect(() => {
    const off = onBack(() => backRef.current()), key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && backRef.current()) e.preventDefault(); };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);

  const table = useMemo((): Person[] => (me && game ? [{ id: 'me', name: me.name, look: me.avatar, outfit: me.outfit }, ...game.guests] : []), [me?.avatar, me?.outfit, game?.guests]);
  useFaces(table);
  if (!info) return null;
  const g = game, step = g?.round.steps[g.step], left = g && step ? step.cuts.filter(c => !g.made.includes(c)).length : 0;
  const playing = phase !== 'hello' && phase !== 'prize', b = biting, who = b && b.seat > 0 ? g?.guests[b.seat - 1] : null;
  return (
    <div class="s-reyes" data-phase={phase} data-step={g?.step} data-people={g?.here} data-made={g?.made.join(' ')} data-want={phase === 'cut' && asked && g && step ? step.cuts.filter(c => !g.made.includes(c)).join(' ') : undefined}
      data-ready={asked ? 1 : 0} data-glow={glow ? 1 : 0} data-tops={g?.tops.filter(Boolean).length} data-same={same ? 1 : 0} data-seat={b?.seat} data-bites={b?.bites} data-quiz={quiz ? (quiz.right ? 'right' : quiz.is) : undefined} data-mine={g ? (g.mine ? 1 : 0) : undefined} onClickCapture={twice}>
      {!playing && <Picado />}
      {phase === 'hello' && <Hello innerRef={panel} info={info} text={talk.text} half={!!half} onPlay={half ? resume : begin} onNew={begin} onClose={leave} />}
      {playing && (
        <header class="s-reyes__top" ref={head}>
          <IconButton hud icon="back" label="Volver" sound={false} onClick={() => { if (!back()) leave(); }} />
          <Say text={talk.text} soft={talk.soft} art={talk.uneven ? <Uneven {...talk.uneven} /> : talk.whole ? <RingParts n={ROSCA_PARTS[talk.whole].n} /> : undefined} onSay={again} />
        </header>
      )}
      {phase === 'adorn' && g && (same
        ? <Same innerRef={panel} onYes={() => { now.current.same = false; setSame(false); fresh.current = performance.now(); told.current.add('eight').add('full'); coco(ROSCA_SAY.full); }} onNo={() => { now.current.same = false; setSame(false); fresh.current = performance.now(); put({ tops: EMPTY }); cue({ op: 'dough', tops: EMPTY }); coco(ROSCA_SAY.adorn); }} />
        : <Adorn innerRef={panel} pick={pick} count={g.tops.filter(Boolean).length} onPick={choosePick} onSurprise={fill} onOven={oven} />)}
      {phase === 'adorn' && unit && <Pattern unit={unit} />}
      {phase === 'cut' && g && step && g.here > 1 && <Cut innerRef={panel} people={table} n={g.here} left={left} all={step.cuts.length} busy={!asked} onHint={hint} />}
      {phase === 'cut' && spark && <Spark key={spark.key} at={spark.at} of={spark.of} good={spark.good} />}
      {phase === 'name' && quiz && !quiz.right && (quiz.is === 'part'
        ? <Names innerRef={panel} options={quiz.options} no={quiz.no} english={older} onPick={answer} />
        : <Many innerRef={panel} small={quiz.small} options={quiz.options} no={quiz.no} onPick={answer} />)}
      {phase === 'name' && quiz?.right && (quiz.is === 'part'
        ? <Answer innerRef={panel} n={ROSCA_PARTS[quiz.part].n} on={1} big es={ROSCA_PARTS[quiz.part].es} en={ROSCA_PARTS[quiz.part].en} onSay={() => speak(english(quiz), 'en')} onNext={named} />
        : <Answer innerRef={panel} n={ROSCA_PARTS[quiz.small].n} on={roscaManyIs(quiz.small, quiz.big).n} big={false} es={`${roscaManyIs(quiz.small, quiz.big).n} ${ROSCA_PARTS[quiz.small].many} = ${ROSCA_PARTS[quiz.big].es.replace(' ', '\u00a0')}`} en={english(quiz)} onSay={() => speak(english(quiz), 'en')} onNext={named} />)}
      {phase === 'choose' && asked && g && <Choose innerRef={panel} onAny={() => take(rng.int(0, g.made.length - 1))} />}
      {phase === 'bite' && b?.seat === 0 && g && !b.found && <MyBite innerRef={panel} tops={g.tops} bites={b.bites} busy={b.busy} onBite={myBite} />}
      {phase === 'bite' && b && who && <Bubble seat={b.seat} who={who} text={b.text} found={b.found} />}
      {phase === 'bite' && shout && <p class={shout.who ? 's-reyes__shout is-theirs' : 's-reyes__shout'} key={shout.who ?? 'me'}>{shout.who && <span>¡{shout.who}</span>}<b>{shout.who ? 'encontró un muñequito!' : shout.text}</b></p>}
      {phase === 'prize' && res && <Prize innerRef={panel} title={res.title} text={res.text} res={res.res} dolls={info.dolls.length} worn={worn} onWear={wear} onAgain={begin} onDone={leave} />}
    </div>
  );
}

defineScreen({ id: 'reyes', layout: 'bare', world: 'spotgame', ownsRewards: true, component: ReyesScreen });
