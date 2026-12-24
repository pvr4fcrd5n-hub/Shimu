/**
 * Pláticas en inglés (`chat`, bare, world 'dialogue' with that friend): a friend says something in English and the child answers
 * (docs/GAME_DESIGN.md, docs/CHATS.md). The words and their order are here; the two of them move in the world (`world.chat`).
 *   hello   what the friend says first; "¡Vamos!" goes on
 *   ask     the question, said once, and the answers: a sentence, a thing, a movement or words to put in order
 *   act     the player says it, hands it over or does it
 *   back    what the friend answers. A good one fills a little bubble; after another one the same question comes back without it
 *   bye     the goodbye, and then the stamp in the passport (chat/End.tsx)
 * Every step waits for a touch: nobody is hurried. The chat is told (`finishChat`) with its last good answer, so the stamp is
 * theirs even if they leave during the goodbye. Leaving before that keeps nothing and says nothing.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ChatResult } from '../../core/chats';
import { dressed } from '../../core/dye';
import { chats as chatsOf, friendChat } from '../../core/selectors';
import type { NpcId } from '../../core/types';
import { createRng } from '../../core/util/rng';
import type { ChatFeel, ChatLine } from '../../data/schema';
import type { ChatCue, ChatMoment } from '../../engine/api';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { Button, EmptyState, IconButton, cx, uiSound } from '../kit';
import { npcTone } from './shop/parts';
import { dealChat, sentence, unnamed, withName } from './chat/deal';
import { ChatEnd } from './chat/End';
import { enterChat } from './chat/enter';
import { chatInsets } from './chat/frame';
import { Answers, Build, CardOptions, FriendSays, Go, Hint, Progress, SayOptions, YouSay, type AnswerState } from './chat/parts';
import './Chat.css';

type Phase = 'hello' | 'ask' | 'act' | 'back' | 'bye' | 'end';

/** What was touched before the eye could see that something else is there now. */
const HURRY_MS = 320;
/** The world tells when a thing has arrived; a device that never does goes on by itself. */
const GIVEN_MS = 2500;
/** To enjoy the movement before the friend says something of it. */
const ACT_MS = 1400;
/** Wrong answers in a turn before the good one glows. */
const HELP_MISSES = 2;
/** Until they have this many stamps, each way of answering says in a few words what one does. */
const HINT_STAMPS = 3;
/** A question that nobody answers: the tab that says it in Spanish stirs a little. */
const IDLE_MS = 9000;
/** What one does with the answers, for those who are new to it. */
const WHAT_TO_DO = { say: 'Toca tu respuesta', give: 'Dale lo que te pide', do: 'Haz lo que te pide', build: 'Toca las palabras en orden' } as const;
/** How long somebody "says" a line that nobody hears. */
const readMs = (text: string): number => 800 + text.length * 34;

/** The voice of the chats, switched off here until the game is closed (Ajustes has the one of the whole game). */
let quiet = false;

function ChatScreen({ props, close }: ScreenComponentProps<'chat'>) {
  const app = useApp(), { world, audio } = app;
  const pid = useProfileId();
  const npc = props.npc as NpcId, friend = app.game.data.npcs[npc];
  const me = useSave(s => { const p = pid ? s.profiles[pid] : undefined; return p ? { name: p.name, avatar: p.avatar, outfit: dressed(s, p.id) } : null; }, [pid]);
  const voice = useSave(s => s.settings.voice, []);
  // chosen when it begins: finishing it would already show the next one
  const [def] = useState(() => {
    const id = props.id ?? (pid ? friendChat(app.game.store.get(), app.game.env(), pid, npc)?.chat.id : undefined);
    return app.game.data.chats?.list.find(c => c.id === id && c.npc === npc) ?? null;
  });
  const orders = useMemo(() => (def ? dealChat(def, createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0)) : []), [def]);

  const [stamps] = useState(() => (pid ? chatsOf(app.game.store.get(), app.game.env(), pid)?.stamps ?? 0 : 0));

  const [phase, setPhaseState] = useState<Phase>('hello');
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(0);
  const [line, setLine] = useState<ChatLine>(def?.hello ?? { en: '', es: '' });
  const [mine, setMine] = useState<{ en: string; es: string } | null>(null);
  const [out, setOut] = useState<number[]>([]);
  const [missed, setMissed] = useState(0);
  const [good, setGood] = useState(false);
  const [spanish, setSpanish] = useState(false);
  const [said, setSaid] = useState<{ who: 'friend' | 'you'; word: number } | null>(null);
  const [hearing, setHearing] = useState<number | null>(null);
  const [mute, setMute] = useState(quiet);
  const [res, setRes] = useState<ChatResult | null>(null);
  const [idle, setIdle] = useState(false), [putting, setPutting] = useState(false);

  // fingers are faster than the drawing: what happens is kept here first
  const now = useRef({ phase: 'hello' as Phase, at: 0, misses: 0, since: 0 });
  const gone = useRef(false), timers = useRef<number[]>([]), voices = useRef(0), given = useRef<(() => void) | null>(null);
  const later = (ms: number, fn: () => void): void => { if (!gone.current) timers.current.push(window.setTimeout(() => { if (!gone.current) fn(); }, ms)); };
  const cue = (c: ChatCue): void => { try { world.chat(c); } catch { /* the world only draws */ } };
  const feel = (who: 'friend' | 'you', how: ChatFeel): void => cue({ op: 'feel', who, feel: how });
  const setPhase = (p: Phase): void => { now.current.phase = p; now.current.since = performance.now(); setPhaseState(p); };
  const hurried = (): boolean => performance.now() - now.current.since < HURRY_MS;
  const you = me?.name ?? '';

  // ── voices ──
  const hush = (): void => { voices.current++; audio.stopSay(); setSaid(null); setHearing(null); };
  /** Says it, and then `next` (also with no voice at all: after the time it takes to read it). */
  const speak = (text: string, who: 'friend' | 'you', next?: () => void, lang: 'en' | 'es' = 'en', o: { silent?: boolean; hear?: number } = {}): void => {
    hush();
    const id = voices.current, full = withName(text, you), t0 = performance.now(), aloud = !o.silent && voice && !quiet && !document.hidden, least = aloud ? 750 : readMs(full);
    let over = false;
    const end = (): void => {
      if (over || gone.current || id !== voices.current) return;
      over = true; setSaid(null); setHearing(null);
      if (next) later(Math.max(0, least - (performance.now() - t0)), () => { if (id === voices.current) next(); });
    };
    if (!aloud) { if (next) end(); return; }
    if (o.hear !== undefined) setHearing(o.hear);
    audio.say(full, lang, { who: who === 'you' ? 'you' : npc, plain: unnamed(text), onEnd: end, ...(o.hear === undefined ? { onWord: (w: number) => { if (id === voices.current && !gone.current) setSaid({ who, word: w }); } } : {}) });
    later(2600 + full.length * 150, end); // (a voice that never says that it ended)
  };
  const sayLine = (l: ChatLine, how: ChatFeel = 'talk', silent = false): void => { setLine(l); setSpanish(false); feel('friend', l.feel ?? how); speak(l.en, 'friend', undefined, 'en', { silent }); };

  // ── the chat ──
  const ask = (n: number, again = false): void => {
    const t = def!.turns[n]!;
    now.current.at = n; setAt(n); setMine(null);
    if (!again) { now.current.misses = 0; setMissed(0); setOut([]); }
    setPhase('ask');
    sayLine(t.ask, 'talk', again);
    // what comes next is ready before it is asked for
    const ready = (text: string, who: string): Parameters<typeof audio.prepare>[0][number] => ({ text: withName(text, you), plain: unnamed(text), lang: 'en', who });
    if (voice && !quiet) audio.prepare(t.kind === 'build' ? [ready(sentence(t.words, t.end), 'you'), ready(t.back.en, npc)] : [...(t.kind === 'say' ? t.options.map(o => ready(o.en, 'you')) : []), ...t.options.map(o => ready(o.back.en, npc))]);
  };
  /** What the friend answers to it. */
  const react = (ok: boolean, l: ChatLine, i?: number): void => {
    setGood(ok);
    if (ok) {
      audio.sfx('correct', { gain: 0.8 });
      const n = now.current.at + 1;
      setDone(n);
      if (n === def!.turns.length) { const r = app.actions.finishChat(def!.id, total.current); if (r.ok) setRes(r.value); }
    } else {
      total.current++; now.current.misses++; setMissed(now.current.misses);
      if (i !== undefined) setOut(o => [...o, i]);
      audio.sfx('hint', { gain: 0.5 });
    }
    setPhase('back');
    sayLine(l, ok ? 'cheer' : 'laugh');
  };
  const total = useRef(0);

  const pick = (i: number): void => {
    const t = def?.turns[now.current.at];
    if (!t || t.kind === 'build' || now.current.phase !== 'ask' || out.includes(i) || hurried()) return;
    hush(); uiSound('tap'); setPhase('act');
    if (t.kind === 'say') {
      const o = t.options[i]!;
      setMine({ en: withName(o.en, you), es: withName(o.es, you) });
      feel('you', 'talk');
      speak(o.en, 'you', () => react(!!o.ok, o.back, i));
    } else if (t.kind === 'give') {
      const o = t.options[i]!, go = (): void => { if (given.current !== go) return; given.current = null; react(!!o.ok, o.back, i); if (!o.ok && o.back.feel) later(1500, () => { if (now.current.phase === 'back') feel('friend', o.back.feel!); }); };
      given.current = go;
      audio.sfx('whoosh', { gain: 0.5 });
      cue({ op: 'give', thing: o.thing, ok: !!o.ok });
      later(GIVEN_MS, go);
    } else {
      const o = t.options[i]!;
      cue({ op: 'act', act: o.act });
      later(ACT_MS, () => react(!!o.ok, o.back, i));
    }
  };
  const built = (words: string[]): void => {
    const t = def?.turns[now.current.at];
    if (t?.kind !== 'build' || now.current.phase !== 'ask') return;
    const en = sentence(words, t.end);
    hush(); setPhase('act');
    setMine({ en: withName(en, you), es: withName(t.es, you) });
    feel('you', 'talk');
    speak(en, 'you', () => react(true, t.back));
  };
  const goOn = (): void => {
    const n = now.current;
    if (!def || hurried()) return;
    if (n.phase === 'hello') { uiSound('tap'); ask(0); return; }
    if (n.phase === 'bye') { uiSound('tap'); hush(); cue({ op: 'rest' }); setPhase('end'); return; }
    if (n.phase !== 'back') return;
    uiSound('tap');
    cue({ op: 'rest' });
    if (!good) ask(n.at, true);
    else if (n.at + 1 < def.turns.length) ask(n.at + 1);
    else { setMine(null); setPhase('bye'); sayLine(def.bye, 'wave'); }
  };
  /** The bubble was touched: once more, in the language it shows. */
  const again = (): void => {
    if (now.current.phase === 'act') return;
    if (spanish) speak(line.es, 'friend', undefined, 'es'); else { feel('friend', 'talk'); speak(line.en, 'friend'); }
  };

  useLayoutEffect(() => { world.meet(npc); }, []);
  useEffect(() => {
    if (def) { now.current.since = performance.now(); audio.sfx('talkOpen'); later(420, () => { if (now.current.phase === 'hello') sayLine(def.hello, 'wave'); }); }
    const off = world.on('chatMoment', (m: ChatMoment) => { if (m === 'given') { audio.sfx('bubble', { gain: 0.6 }); given.current?.(); } });
    // another tab, a call, the screen going dark: nobody goes on talking there
    const away = (): void => { if (document.hidden) hush0.current(); };
    document.addEventListener('visibilitychange', away); window.addEventListener('pagehide', away);
    return () => {
      gone.current = true; off(); audio.stopSay();
      for (const t of timers.current) window.clearTimeout(t);
      document.removeEventListener('visibilitychange', away); window.removeEventListener('pagehide', away);
    };
  }, []);
  // (what was waiting for the end of a voice goes on all the same, only without it)
  const hush0 = useRef((): void => undefined);
  hush0.current = () => { audio.stopSay(); setSaid(null); setHearing(null); };
  // somebody else plays now: this chat was not theirs
  const whose = useRef(pid);
  useEffect(() => { if (pid !== whose.current) { gone.current = true; audio.stopSay(); close(); } }, [pid]);

  useEffect(() => {
    setIdle(false);
    if (phase !== 'ask' || spanish) return;
    const t = window.setTimeout(() => setIdle(true), IDLE_MS);
    return () => window.clearTimeout(t);
  }, [phase, at, spanish, missed]);
  useEffect(() => { setPutting(false); }, [at]);

  // the tail of each bubble points at who says it
  const friendBox = useRef<HTMLDivElement>(null), youBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const point = (): void => {
      const heads = world.chatHeads();
      for (const [el, h] of [[friendBox.current, heads?.friend], [youBox.current, heads?.you]] as const) {
        if (!el || !h) continue;
        const r = el.getBoundingClientRect(), put = (k: string, v: number, max: number): void => el.style.setProperty(k, `${Math.round(Math.min(max - 40, Math.max(40, v)))}px`);
        put('--tail-x', h.x - r.left, r.width); el.dataset.side = h.x < r.left + r.width / 2 ? 'left' : 'right'; put('--tail-y', h.y - r.top, r.height);
      }
    };
    point();
    const t = window.setInterval(point, 260);
    return () => window.clearInterval(t);
  }, [phase === 'act' || phase === 'back', phase === 'end']);

  if (!def || !friend || !me) {
    return <div class="s-chat"><div class="s-chat__lost k-hud"><EmptyState icon="ingles" title="Hoy no hay plática aquí" action={<Button onClick={close} icon="back">Volver</Button>} /></div></div>;
  }
  if (phase === 'end') {
    return (
      <div class="s-chat" data-phase="end" data-toast-under="">
        <ChatEnd chat={def} res={res} onClose={close} onPassport={() => app.ui.replace('passport', { npc, stamp: def.id })} onNext={c => enterChat(app, { npc: c.npc, id: c.id }, true)} />
      </div>
    );
  }

  const turn = def.turns[at]!, asking = phase === 'ask';
  const state: AnswerState = { order: orders[at]!, out, locked: !asking, onPick: pick, glow: missed >= HELP_MISSES || (turn.kind !== 'build' && out.length > 0 && turn.options.every((o, i) => o.ok || out.includes(i))) };
  return (
    <div class="s-chat" data-phase={phase} data-at={at} data-kind={turn.kind} data-putting={putting ? '' : undefined} data-toast-under="">
      <div class="s-chat__bar">
        <IconButton icon="close" label="Salir de la plática" hud sound="close" onClick={close} />
        <Progress n={def.turns.length} done={done} />
        <IconButton icon={mute || !voice ? 'mute' : 'speaker'} label={mute || !voice ? 'Voz apagada' : 'Voz encendida'} aria-pressed={!mute && voice} hud disabled={!voice} sound="toggle" onClick={() => { quiet = !mute; setMute(!mute); if (!mute) hush0.current(); }} />
      </div>
      <div class="s-chat__col">
        <FriendSays box={friendBox} name={friend.name} tone={npcTone(npc)} line={line} you={you} spanish={spanish} nudge={idle} now={said?.who === 'friend' ? said.word : -1} onSay={again}
          onTurn={() => { if (now.current.phase !== 'act') hush(); /* (the player is speaking: what comes after waits for that voice) */ uiSound('tap'); setSpanish(!spanish); }} />
        <Answers>
          {mine && phase !== 'ask' && phase !== 'bye' && <YouSay box={youBox} name={you} en={mine.en} es={mine.es} now={said?.who === 'you' ? said.word : -1} />}
          {phase === 'hello' && stamps === 0 && <Hint icon="ingles">¡Contéstale en inglés!</Hint>}
          {phase === 'ask' && stamps < HINT_STAMPS && <Hint key={`h${at}`}>{WHAT_TO_DO[turn.kind]}</Hint>}
          {phase === 'ask' && (
            <div class={cx('s-chat__ways')} key={`${at}`}>
              {turn.kind === 'say' ? <SayOptions turn={turn} you={you} s={state} hearing={hearing} onHear={i => speak(turn.options[i]!.en, 'you', undefined, 'en', { hear: i })} />
                : turn.kind === 'build' ? <Build turn={turn} order={orders[at]!} you={you} help={missed >= HELP_MISSES} onWord={() => { hush(); uiSound('tap'); setPutting(true); }} onDone={built}
                  onMiss={() => { total.current++; now.current.misses++; setMissed(now.current.misses); audio.sfx('hint', { gain: 0.5 }); feel('friend', 'think'); }} />
                  : <CardOptions turn={turn} s={state} avatar={me.avatar} outfit={me.outfit} />}
            </div>
          )}
          {(phase === 'hello' || phase === 'back' || phase === 'bye') && <Go key={phase} first={phase === 'hello'} again={phase === 'back' && !good} onClick={goOn} />}
        </Answers>
      </div>
    </div>
  );
}

defineScreen({ id: 'chat', layout: 'bare', world: 'dialogue', ownsRewards: true, insets: chatInsets, component: ChatScreen });
