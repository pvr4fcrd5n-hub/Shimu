/**
 * Cristales que cantan (`chimes`, bare, world mode 'spotgame'): the eight crystals of the lagoon are a xylophone
 * (docs/GAME_DESIGN.md "Cristales que cantan"). They ring under a finger at any time.
 *   card   Cuarzo says hello; three things to do
 *   list   the songs, with their stars; "Escuchar" plays one
 *   play   the star says which crystal comes next, the words go along at the bottom
 *   show   the whole song by itself, in time, and the two dance (a touch goes on)
 *   end    the stars and the prize
 *   echo   Cuarzo plays, the player repeats: one more note each time
 *   free   to play, to write it down and to hear it again
 * The game is told as soon as a song is finished or an echo is repeated: leaving loses nothing.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { echoMelody, type SongResult } from '../../core/chimes';
import { chimes as chimesOf, readAloud } from '../../core/selectors';
import { stageOf } from '../../core/siblings';
import type { Reward } from '../../core/types';
import { createRng } from '../../core/util/rng';
import { CHIMES_HOST, CHIMES_SAY } from '../../data/chimes';
import { songById, songNotes, type SongNote } from '../../data/songs';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { Button, Icon, IconButton, Segmented, confetti, cx } from '../kit';
import { DailyLine, Got, Host, Ribbon, Stars, oneOf, useCover, useStarSounds, type Free } from './cuarzo/parts';
import { GameArt, Karaoke, Keys, Tags, hue, type Names } from './chimes/bits';
import { SongList } from './chimes/List';
import { evenTune, playTune, songTune, type TuneNote } from './chimes/tune';
import './Chimes.css';

const C = CONFIG.chimes;
type Phase = 'card' | 'list' | 'play' | 'show' | 'end' | 'echo' | 'echoEnd' | 'free';
interface Playing { id: string; also: boolean; lang: 'es' | 'en' | null; title: string; bpm: number; lines: SongNote[][]; flat: SongNote[] }
interface Echo { notes: number[]; /** Notes repeated so far. */ at: number; turn: 'cuarzo' | 'mine' | 'good'; /** Mistakes in this round. */ slips: number; /** The longest repeated in this game. */ got: number; record: boolean; reward: Reward | null }

/** Of the kind words, the ones for an echo that got tangled (nobody "reached the end"). */
const ECHO_KIND = [CHIMES_SAY.kind[0], CHIMES_SAY.kind[2]] as const;
/** A finger that was still playing the last notes must not skip the show (ms). */
const GRACE = 900;

const pay = (a: Reward | null, b: Reward): Reward | null => (Object.keys(b).length ? b : a);

function ChimesScreen({ close }: ScreenComponentProps<'chimes'>) {
  const app = useApp();
  const { world, audio, actions } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? chimesOf(s, env, pid) : null), [pid]);
  const stage = useSave(s => (pid && s.profiles[pid] ? stageOf(s.profiles[pid]!) : 'peque'), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const [phase, setPhase] = useState<Phase>('card');
  const [song, setSong] = useState<Playing | null>(null);
  const [at, setAt] = useState(0);
  const [idle, setIdle] = useState(false);
  const [res, setRes] = useState<SongResult | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [echo, setEcho] = useState<Echo | null>(null);
  const [names, setNames] = useState<Names>('num');
  const [rec, setRec] = useState<'off' | 'on' | 'play'>('off');
  const [taped, setTaped] = useState<TuneNote[]>([]);
  const [lit, setLit] = useState<number[]>([]);
  const [no, setNo] = useState<number | null>(null);
  const [free, setFree] = useState<Free>({ top: 0, right: 0, bottom: 0 });
  const panel = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  const flat = useMemo(() => !('camera' in world) && 'fire' in world, []); // the world without 3D: its crystals are drawn here

  const timers = useRef<number[]>([]);
  const stopTune = useRef<(() => void) | null>(null);
  /** Notes of the song in which the player slipped (each counts once, however many times). */
  const slips = useRef(new Set<number>());
  const showAt = useRef(0);
  /** When the last right note and the last wrong one were touched. */
  const hand = useRef({ right: 0, wrong: 0 });
  const tape = useRef<{ notes: TuneNote[]; last: number }>({ notes: [], last: 0 });
  // events are heard once and read the newest state from here
  const now = useRef({ phase, song, at, echo, rec, heard, aloud });
  now.current = { phase, song, at, echo, rec, heard, aloud };

  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const quiet = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); stopTune.current?.(); stopTune.current = null; setHeard(null); setLit([]); };
  const shake = (n: number): void => { world.spotGame('chimes', { op: 'no', n }); setNo(n); window.setTimeout(() => setNo(x => (x === n ? null : x)), 420); };
  const cuarzo = (text: string): void => { if (now.current.aloud) app.say(text, 'es', { who: CHIMES_HOST }); };

  useLayoutEffect(() => {
    audio.hush('chimes', true);
    return () => { quiet(); audio.stopSay(); audio.hush('chimes', false); world.spotGame('chimes', { op: 'idle' }); };
  }, []);
  useCover(panel, [phase, !!song], { top: head, onFree: setFree });

  /** A crystal lights up. */
  const ring = (n: number): void => {
    world.spotGame('chimes', { op: 'ring', n });
    if (flat) { setLit(l => [...l.filter(x => x !== n), n]); later(() => setLit(l => l.filter(x => x !== n)), 260); }
  };
  const touch = (n: number, gain = 1): void => { audio.crystal(n, { gain }); ring(n); };
  const perform = (notes: TuneNote[], step: (i: number) => void, end: () => void): void => {
    stopTune.current?.();
    stopTune.current = playTune(notes, { ahead: (x, delay) => audio.crystal(x.n, { delay, hold: x.hold, gain: (x.gain ?? 1) * 0.92 }), now: (x, i) => { ring(x.n); step(i); }, end: () => { stopTune.current = null; end(); } });
  };
  const star = (n: number | null): void => world.spotGame('chimes', { op: 'next', n });

  // ── songs ──
  const load = (id: string, also: boolean): Playing | null => {
    const d = songById(id);
    if (!d) return null;
    const words = also && d.also ? d.also : null, lines = d.lines.map((x, i) => songNotes(x, words ? words.words[i] ?? null : x.words));
    return { id, also: !!words, lang: words ? words.lang : d.lang, title: d.es, bpm: d.bpm, lines, flat: lines.flat() };
  };
  const listen = (id: string): void => {
    const was = now.current.heard, d = load(id, false);
    quiet(); audio.stopSay();
    if (was === id || !d) return;
    setHeard(id);
    perform(songTune(d.lines, d.bpm), () => undefined, () => setHeard(null));
  };
  const start = (id: string, also: boolean): void => {
    const d = load(id, also);
    if (!d) return;
    quiet(); audio.stopSay();
    slips.current.clear(); hand.current = { right: 0, wrong: 0 };
    setSong(d); setAt(0); setRes(null); setIdle(false); setPhase('play');
    world.spotGame('chimes', { op: 'idle' });
    star(d.flat[0]!.n);
  };
  const played = (d: Playing): void => {
    // it is told now: whatever happens next, the stars and the prize are theirs
    const r = app.ok(actions.finishSong({ song: d.id, misses: slips.current.size }));
    star(null);
    if (!r) { go('list'); return; }
    setRes(r); setFresh(r.opened[0] ?? null);
    later(() => {
      audio.stopSay(); showAt.current = performance.now(); setPhase('show'); setAt(0);
      const tune = songTune(d.lines, d.bpm);
      perform(tune, i => { setAt(i); if (i === tune.length - 1) { world.spotGame('chimes', { op: 'party' }); confetti({ count: 60 }); } }, () => { setAt(d.flat.length); later(() => setPhase('end'), 1500); });
    }, 1100);
  };
  const skipShow = (): void => { if (performance.now() - showAt.current < GRACE) return; quiet(); world.spotGame('chimes', { op: 'party' }); setPhase('end'); };

  // after a while without a touch, the star hops in its place
  useEffect(() => {
    setIdle(false);
    if (phase !== 'play' || !song || at >= song.flat.length) return;
    const n = song.flat[at]!.n;
    let t = window.setTimeout(function again() { setIdle(true); star(n); t = window.setTimeout(again, 2600); }, C.idleMs);
    return () => window.clearTimeout(t);
  }, [phase, song, at]);

  // ── the echo ──
  const rng = useMemo(() => createRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0), []);
  const cuarzoPlays = (e: Echo, wait: number): void => {
    quiet();
    setEcho({ ...e, at: 0, turn: 'cuarzo' });
    const step = C.echo.stepMs * (e.slips ? C.echo.slower : 1);
    later(() => {
      world.npcEmote(CHIMES_HOST, 'nod');
      perform(evenTune(e.notes, step), i => setEcho(x => x && { ...x, at: i + 1 }), () => { audio.sfx('bubble', { gain: 0.6 }); setEcho(x => x && { ...x, at: 0, turn: 'mine' }); });
    }, wait);
  };
  const startEcho = (): void => {
    audio.stopSay(); setPhase('echo');
    cuarzoPlays({ notes: echoMelody(C.echo.from, [], stage, rng), at: 0, turn: 'cuarzo', slips: 0, got: 0, record: false, reward: null }, 900);
  };
  const echoTap = (n: number, slide: boolean): void => {
    const e = now.current.echo;
    if (!e || e.turn !== 'mine') return;
    const want = e.notes[e.at];
    if (n !== want) {
      touch(n, slide ? 0.25 : 0.4);
      if (slide || performance.now() - hand.current.right < C.togetherMs) return; // (a finger on its way to another crystal, or two at once)
      shake(n);
      const next = { ...e, slips: e.slips + 1 };
      now.current.echo = { ...next, turn: 'cuarzo' };
      if (next.slips > C.echo.again) { setEcho({ ...next, turn: 'good' }); later(() => setPhase('echoEnd'), 900); } else cuarzoPlays(next, 1300);
      return;
    }
    touch(n); hand.current.right = performance.now();
    const done = e.at + 1, next: Echo = { ...e, at: done };
    now.current.echo = next; setEcho(next);
    if (done < e.notes.length) return;
    const len = e.notes.length, r = app.ok(actions.finishEcho(len));
    const won: Echo = { ...next, turn: 'good', slips: 0, got: len, record: e.record || !!r?.record, reward: r ? pay(e.reward, r.reward) : e.reward };
    now.current.echo = won; setEcho(won);
    later(() => { audio.sfx('chime', { gain: 0.5 }); world.npcEmote(CHIMES_HOST, 'cheer'); }, 420);
    if (len >= C.echo.to) { later(() => { world.spotGame('chimes', { op: 'party' }); confetti({ count: 80 }); }, 700); later(() => setPhase('echoEnd'), 2600); } else later(() => cuarzoPlays({ ...won, notes: echoMelody(len + 1, e.notes, stage, rng) }, 500), 1300);
  };

  // ── free play ──
  const record = (): void => {
    audio.stopSay();
    if (rec === 'on') { setRec('off'); audio.sfx('toggle'); return; }
    quiet(); tape.current = { notes: [], last: 0 }; setTaped([]); setRec('on'); audio.sfx('toggle');
  };
  const tapeNote = (n: number): void => {
    const t = tape.current, ms = performance.now(), gap = t.notes.length ? Math.min(C.record.gapMs, ms - t.last) : 0, prev = t.notes[t.notes.length - 1];
    if (prev) prev.hold = Math.max(0.15, gap / 1000);
    t.notes.push({ n, at: (prev?.at ?? 0) + gap, hold: 1 }); t.last = ms;
    setTaped([...t.notes]);
    if (t.notes.length >= C.record.notes) { setRec('off'); audio.sfx('toggle'); }
  };
  const mine = (): void => {
    if (rec === 'play') { quiet(); setRec('off'); return; }
    if (!taped.length) return;
    quiet(); setRec('play');
    world.npcEmote(CHIMES_HOST, 'dance');
    perform(taped, () => undefined, () => { setRec('off'); world.npcEmote(CHIMES_HOST, 'cheer'); audio.sfx('chime', { gain: 0.6 }); });
  };

  // ── a finger on a crystal ──
  const tap = (n: number, slide: boolean): void => {
    const g = now.current;
    if (g.phase === 'show') { if (!slide) skipShow(); return; }
    if (g.phase === 'echo') { echoTap(n, slide); return; }
    if (g.phase === 'free') { if (g.rec === 'play') { quiet(); setRec('off'); } touch(n); if (g.rec === 'on') tapeNote(n); return; }
    if (g.phase !== 'play' || !g.song) { if (g.heard) quiet(); touch(n); return; }
    const want = g.song.flat[g.at]?.n;
    if (want === undefined) { touch(n, 0.6); return; } // (the song is over, the show is about to begin)
    if (n !== want) {
      touch(n, 0.3);
      if (slide || performance.now() - hand.current.right < C.togetherMs) return; // (a finger that slides to the next one goes over others; two fingers at once)
      if (!slips.current.has(g.at)) { slips.current.add(g.at); hand.current.wrong = performance.now(); }
      shake(n);
      return;
    }
    touch(n);
    const t = performance.now();
    if (t - hand.current.wrong < C.togetherMs) slips.current.delete(g.at);
    hand.current = { right: t, wrong: 0 };
    const done = g.at + 1;
    now.current = { ...g, at: done }; setAt(done);
    if (done >= g.song.flat.length) played(g.song); else star(g.song.flat[done]!.n);
  };
  useEffect(() => world.on('chimeTap', e => tap(e.n, e.slide)), []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { const n = Number(e.key); if (!e.repeat && n >= 1 && n <= 8 && !e.ctrlKey && !e.metaKey && !e.altKey) tap(n, false); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // ── ways out: one step back, and from the card to the island ──
  const go = (p: Phase): void => { quiet(); audio.stopSay(); setRec('off'); world.spotGame('chimes', { op: 'idle' }); setPhase(p); };
  const back = (): boolean => {
    const p = now.current.phase;
    if (p === 'card') return false;
    audio.sfx('close');
    go(p === 'play' || p === 'show' || p === 'end' ? 'list' : 'card');
    return true;
  };
  useEffect(() => {
    const off = onBack(back), key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && back()) e.preventDefault(); };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);

  const first = !!info && info.done === 0 && info.echo === 0;
  const hello = useMemo(() => (first ? CHIMES_SAY.first : oneOf(CHIMES_SAY.hello)), []);
  useEffect(() => cuarzo(hello), []);

  if (!info) return null;
  const next = info.songs.find(s => s.open && !s.stars)?.id ?? null;
  return (
    <div class="s-chimes" data-phase={phase} data-song={song?.id} data-at={at} data-want={phase === 'play' ? song?.flat[at]?.n : undefined} data-turn={phase === 'echo' ? echo?.turn : undefined} data-notes={phase === 'echo' ? echo?.notes.join(' ') : undefined}>
      {flat && <Keys free={free} next={phase === 'play' ? song?.flat[at]?.n ?? null : null} idle={idle} lit={lit} no={no} names={phase === 'free' ? names : 'num'} onTap={tap} />}
      {phase === 'free' && !flat && <Tags names={names} />}
      {phase === 'show' && <button type="button" class="s-chimes__skip" aria-label="Seguir" onClick={skipShow} />}

      {phase === 'card' && (
        <div class="cz-card" ref={panel}>
          <IconButton class="cz-x" icon="close" label="Volver a la isla" sound="close" onClick={close} />
          <Host text={hello} />
          <div class="s-chimes__games">
            <Game game="songs" title="Sigue la estrella" text={`${info.done} de ${info.songs.length} canciones`} onClick={() => go('list')} />
            <Game game="echo" title="Escucha y repite" text={info.echo ? `Tu mejor: ${info.echo} notas` : 'Repite lo que toca Cuarzo'} onClick={startEcho} />
            <Game game="free" title="Tocar libre" text="Inventa tu música" onClick={() => go('free')} />
          </div>
          <DailyLine paid={info.paidToday} daily={info.daily}>{!info.paidToday && <span class="s-chimes__how">al terminar una canción</span>}</DailyLine>
        </div>
      )}

      {phase === 'list' && <SongList innerRef={panel} info={info} next={next} fresh={fresh} heard={heard} last={song?.id ?? null} onListen={listen} onPlay={start} onBack={back} />}

      {(phase === 'play' || phase === 'show') && song && (
        <>
          <Top innerRef={head} title={song.title} onBack={back} />
          <div class="s-chimes__panel" ref={panel}>
            <span class="s-chimes__bar" role="progressbar" aria-label="Lo que va de la canción" aria-valuemin={0} aria-valuemax={song.flat.length} aria-valuenow={at}><i style={{ width: `${(at / song.flat.length) * 100}%` }} /></span>
            <Karaoke lines={song.lines} at={at} lang={song.lang} idle={idle} show={phase === 'show'}>
              {song.lang && phase === 'play' && <IconButton class="s-chimes__read" icon="speaker" label="Oír la letra" sound={false} onClick={() => app.say(lineText(song.lines, at), song.lang!)} />}
            </Karaoke>
          </div>
        </>
      )}

      {phase === 'end' && song && res && (
        <SongEnd innerRef={panel} title={song.title} res={res} onSay={cuarzo} onAgain={() => start(song.id, song.also)} onList={() => go('list')} />
      )}

      {phase === 'echo' && echo && (
        <>
          <Top innerRef={head} title="Escucha y repite" onBack={back} />
          <div class="s-chimes__panel is-echo" ref={panel}>
            <p class={cx('s-chimes__turn', `is-${echo.turn}`)} key={`${echo.turn}${echo.slips}`} aria-live="polite">
              {echo.turn === 'mine' ? '¡Te toca!' : echo.turn === 'good' ? (echo.slips ? 'Hasta aquí llegó el eco' : '¡Eso es!') : echo.slips ? 'Otra vez, despacito' : 'Escucha…'}
            </p>
            <div class="s-chimes__beads" role="img" aria-label={`${echo.notes.length} notas`}>
              {echo.notes.map((n, i) => <i key={i} class={cx(i < echo.at && (echo.turn === 'cuarzo' ? 'is-heard' : 'is-done'), echo.turn === 'mine' && i === echo.at && 'is-now')} style={hue(n)} />)}
            </div>
            <Button class="s-chimes__again" variant="secondary" size="md" icon="refresh" sound={false} disabled={echo.turn !== 'mine'} onClick={() => cuarzoPlays(echo, 250)}>Oír otra vez</Button>
          </div>
        </>
      )}

      {phase === 'echoEnd' && echo && (
        <EchoEnd innerRef={panel} got={echo.got} best={info.echo} record={echo.record} reward={echo.reward} onSay={cuarzo} onAgain={startEcho} onOther={() => go('card')} />
      )}

      {phase === 'free' && (
        <>
          <Top innerRef={head} title="Tocar libre" onBack={back} />
          <div class="s-chimes__panel is-free" ref={panel}>
            <Segmented<Names> block label="Nombres de los cristales" value={names} onChange={setNames} options={[{ value: 'num', label: '1 2 3' }, { value: 'do', label: 'do re mi' }, { value: 'abc', label: 'C D E' }]} />
            <div class="s-chimes__tape">
              <Button variant={rec === 'on' ? 'primary' : 'secondary'} tone={rec === 'on' ? 'berry' : undefined} size="lg" sound={false} onClick={record} disabled={rec === 'play'}>
                <i class={cx('s-chimes__dot', rec === 'on' && 'is-on')} />{rec === 'on' ? `Listo · ${taped.length}` : 'Grabar'}
              </Button>
              <Button variant={taped.length && rec !== 'on' ? 'primary' : 'secondary'} size="lg" icon={rec === 'play' ? 'pause' : 'play'} sound={false} disabled={!taped.length || rec === 'on'} onClick={mine}>{rec === 'play' ? 'Parar' : 'Escuchar lo mío'}</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const lineText = (lines: SongNote[][], at: number): string => {
  let row = 0, first = 0;
  while (row < lines.length - 1 && at >= first + lines[row]!.length) first += lines[row++]!.length;
  return lines[row]!.map(x => x.word + (x.joins ? '' : ' ')).join('').trim();
};

function Top({ innerRef, title, onBack }: { innerRef: { current: HTMLElement | null }; title: string; onBack(): void }) {
  return <header class="s-chimes__top" ref={innerRef}><IconButton hud icon="back" label="Volver" sound={false} onClick={onBack} /><h1>{title}</h1></header>;
}

function Game({ game, title, text, onClick }: { game: 'songs' | 'echo' | 'free'; title: string; text: string; onClick(): void }) {
  const { audio } = useApp();
  return (
    <button type="button" class={`s-chimes__game is-${game}`} onClick={() => { audio.sfx('tap'); onClick(); }}>
      <GameArt game={game} />
      <span><b>{title}</b><small>{text}</small></span>
    </button>
  );
}

type PanelRef = { current: HTMLDivElement | null };
function SongEnd({ innerRef, title, res, onSay, onAgain, onList }: { innerRef: PanelRef; title: string; res: SongResult; onSay(t: string): void; onAgain(): void; onList(): void }) {
  const line = useMemo(() => oneOf(res.stars === 3 ? CHIMES_SAY.feast : res.stars === 2 ? CHIMES_SAY.praise : CHIMES_SAY.kind), []);
  const opened = res.opened.map(id => songById(id)?.es).filter(Boolean);
  useStarSounds(res.stars);
  useEffect(() => { const t = window.setTimeout(() => onSay(line), 1900); return () => window.clearTimeout(t); }, []);
  return (
    <div class="cz-card cz-end" ref={innerRef}>
      <Ribbon tone={res.stars === 3 ? 'gold' : 'pink'}>{res.stars === 3 ? '¡Sin un error!' : '¡Canción completa!'}</Ribbon>
      <Stars n={res.stars} size={50} pop />
      <p class="cz-note"><b>{title}</b></p>
      <Host small text={line} />
      <Got reward={res.reward} />
      {!!opened.length && <p class="s-chimes__opened"><Icon name="unlock" size={24} /><span>Canción nueva: <b>{opened.join(', ')}</b></span></p>}
      <div class="cz-actions">
        <Button size="lg" icon="music" block onClick={onList}>Otra canción</Button>
        <Button size="md" variant="secondary" icon="refresh" block onClick={onAgain}>Tocarla otra vez</Button>
      </div>
    </div>
  );
}

function EchoEnd({ innerRef, got, best, record, reward, onSay, onAgain, onOther }: { innerRef: PanelRef; got: number; best: number; record: boolean; reward: Reward | null; onSay(t: string): void; onAgain(): void; onOther(): void }) {
  const line = useMemo(() => oneOf(got >= C.echo.to ? CHIMES_SAY.feast : got >= C.echo.prizeAt ? CHIMES_SAY.end : ECHO_KIND), []);
  useEffect(() => { const t = window.setTimeout(() => onSay(line), 700); return () => window.clearTimeout(t); }, []);
  return (
    <div class="cz-card cz-end" ref={innerRef}>
      <Ribbon tone={record && got ? 'gold' : 'sky'}>{got >= C.echo.to ? '¡El eco completo!' : record && got ? '¡Tu eco más largo!' : got ? '¡Qué buen oído!' : '¡Casi, casi!'}</Ribbon>
      {got ? <p class="s-chimes__got"><b>{got}</b>notas de memoria</p> : <p class="cz-note">Escucha primero, mira qué cristal brilla y luego toca igual.</p>}
      {!record && best > 0 && <p class="cz-note">Tu eco más largo: {best} notas</p>}
      <Host small text={line} />
      <Got reward={reward} />
      <div class="cz-actions">
        <Button size="lg" icon="refresh" block onClick={onAgain}>Otra vez</Button>
        <Button size="md" variant="secondary" icon="music" block onClick={onOther}>Otro juego</Button>
      </div>
    </div>
  );
}

defineScreen({ id: 'chimes', layout: 'bare', world: 'spotgame', ownsRewards: true, component: ChimesScreen });
