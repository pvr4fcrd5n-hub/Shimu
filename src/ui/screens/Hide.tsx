/**
 * Escondidas (`hide`, bare over the island): hide-and-seek with Miss Robin (docs/GAME_DESIGN.md
 * "Escondidas").
 *   invite  her card: the level, today's prize, "¡A contar!"
 *   count   eyes covered: one … ten, each said in English; meanwhile everybody hides
 *   call    "Ready or not, here I come!"
 *   seek    the player walks about; portraits give the hints; the round button finds a friend in reach
 *   end     the party at the base, the place words of this game and the prize
 * The game told to core is only the won one, at the moment the last friend is found. Whatever way this
 * screen goes away, the friends go back to their places (`world.setHide(null)`).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AvatarSpec, NpcId, Reward } from '../../core/types';
import { CONFIG } from '../../core/config';
import { dealHide, hideCount, type Hidden, type PlaceWord } from '../../core/hide';
import type { GameResult } from '../../core/games';
import { hide as hideOf } from '../../core/selectors';
import { createRng } from '../../core/util/rng';
import { npcDef } from '../../data';
import { HIDERS, HIDE_BASE, HIDE_HOST, HIDE_LINES, HIDE_PLACES, PLACE_ES, type HidePlace } from '../../data/hide';
import type { HideShow } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb, useUi } from '../app/context';
import { ActionButton, Button, ConfirmDialog, Icon, IconButton, confetti, cx, prefersReducedMotion, uiSound, type IconName } from '../kit';
import { Joystick } from '../hud/Joystick';
import { HIDE_CALL, HIDE_COUNT as NUMBERS } from '../spoken';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import './Hide.css';

/** The paws close, and open again (ms). */
const CLOSE_MS = 520, OPEN_MS = 620;
/** How long a found friend's words stay, and how long after the last one the party starts. */
const LINE_MS = 4200, PARTY_MS = 2300;
/** The cloud curtain over the way back to the base. */
const CLOUD_IN_MS = 650, CLOUD_HOLD_MS = 420;

type Phase = 'invite' | 'count' | 'call' | 'seek' | 'end';
interface Round { level: number; hidden: Hidden<HidePlace>[] }
type Bubble = { kind: 'hint'; id: NpcId } | { kind: 'line'; id: NpcId; text: string } | { kind: 'start' } | null;

const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
const nameOf = (id: NpcId): string => npcDef(id)?.name ?? '';
/** Everybody giggles in their own voice. */
const voice = (id: NpcId): number => 0.86 + (HIDERS.indexOf(id) % 8) * 0.06;

function HideScreen({ props, close }: ScreenComponentProps<'hide'>) {
  const app = useApp();
  const { world, ui, audio } = app;
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? hideOf(s, env, pid) : null), [pid]);
  const avatar = useSave(s => (pid ? s.profiles[pid]?.avatar ?? null : null), [pid]);
  const near = useUi(s => s.near);
  const [phase, setPhase] = useState<Phase>('invite');
  const [round, setRound] = useState<Round | null>(null);
  const [found, setFound] = useState<NpcId[]>([]);
  const [bubble, setBubble] = useState<Bubble>(null);
  const [giggle, setGiggle] = useState<NpcId | null>(null);
  const [ask, setAsk] = useState(false);
  const [res, setRes] = useState<GameResult<'hide'> | null>(null);
  const [n, setN] = useState(0);
  const last = useRef<string[]>([]);
  const timers = useRef<number[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLElement>(null);
  // the world's events are heard once: they read the newest state from here
  const now = useRef({ phase, round, found });
  now.current = { phase, round, found };

  /** All the English of the game is Miss Robin's. */
  const robin = (en: string): void => app.say(en, 'en', { who: HIDE_HOST });
  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = (): void => { for (const t of timers.current.splice(0)) window.clearTimeout(t); };

  // however this screen goes away, the island is as it was
  useLayoutEffect(() => () => {
    clear();
    world.setHide(null);
    ui.set({ walk: false, cover: null, ...(ui.get().curtain === PARTY_TEXT ? { curtain: null } : {}) });
  }, []);

  // ── what of the island is covered ──
  useLayoutEffect(() => {
    if (phase === 'count' || phase === 'call') { ui.set({ cover: null }); return; }
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight;
      if (phase === 'seek') { ui.set({ cover: { top: Math.round((top.current?.getBoundingClientRect().bottom ?? 0) * 0.7) } }); return; }
      const r = panel.current?.getBoundingClientRect();
      if (!r) return;
      ui.set({ cover: r.left > w * 0.3 && r.height > h * 0.5 && w > h ? { right: Math.round(w - r.left) } : { bottom: Math.round(h - r.top) } });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase, round, !!res]);

  // ── counting ──
  const start = (level: number): void => {
    clear();
    const hidden = dealHide(level, createRng(newSeed()), HIDE_PLACES, HIDERS, last.current);
    last.current = hidden.map(h => h.place.id);
    audio.prepare([...NUMBERS, HIDE_CALL, ...hidden.map(h => h.place.en)].map(text => ({ text, lang: 'en', who: HIDE_HOST })));
    setRound({ level, hidden }); setFound([]); setBubble(null); setRes(null); setAsk(false); setN(0);
    ui.set({ walk: false });
    setPhase('count');
    // with the eyes closed, everybody runs to their place
    later(() => {
      world.setHide(null);
      world.teleport(HIDE_BASE.player);
      world.setHide(showOf(hidden));
      setN(1);
    }, prefersReducedMotion() ? 200 : CLOSE_MS);
  };
  useEffect(() => { if (props.level && info) start(Math.min(props.level, info.game.level)); }, []);

  useEffect(() => {
    if (phase !== 'count' || n < 1) return;
    robin(NUMBERS[n - 1]!);
    audio.sfx('tap', { pitch: 0.8 + n * 0.05, gain: 0.7 });
    // somebody cannot keep quiet
    const pip = n === 4 || n === 8 ? window.setTimeout(() => { audio.sfx('rustle', { gain: 0.5 }); audio.sfx('teehee', { gain: 0.45, pitch: n === 4 ? 1.1 : 0.9 }); }, 480) : 0;
    const t = window.setTimeout(next, CONFIG.hide.countMs);
    return () => { window.clearTimeout(t); window.clearTimeout(pip); };
  }, [phase, n]);
  const next = (): void => { if (n < NUMBERS.length) setN(n + 1); else setPhase('call'); };

  useEffect(() => {
    if (phase !== 'call') return;
    robin(HIDE_CALL);
    audio.sfx('success');
    const t = window.setTimeout(seek, CONFIG.hide.callMs);
    return () => window.clearTimeout(t);
  }, [phase]);
  const seek = (): void => {
    if (now.current.phase !== 'call') return;
    world.hide({ op: 'seek' });
    ui.set({ walk: true });
    setBubble({ kind: 'start' });
    setPhase('seek');
  };

  // ── seeking ──
  const find = (id: NpcId): void => {
    const g = now.current;
    if (g.phase !== 'seek' || !g.round?.hidden.some(h => h.friend === id) || g.found.includes(id)) return;
    const all = [...g.found, id];
    now.current = { ...g, found: all };
    setFound(all);
    world.hide({ op: 'found', id });
    audio.sfx('found');
    const lines = HIDE_LINES[id] ?? [], text = lines[Math.floor(Math.random() * lines.length)] ?? '';
    say(id, text);
    if (all.length < g.round.hidden.length) return;
    // everybody: the prize is told to the game at once, then the party
    const r = app.actions.winGame('hide', g.round.level);
    setRes(r.ok ? r.value : null);
    later(party, PARTY_MS);
  };
  const say = (id: NpcId, text: string): void => {
    const b: Bubble = { kind: 'line', id, text };
    setBubble(b);
    app.say(text, 'es', { who: id });
    later(() => setBubble(cur => (cur === b ? null : cur)), LINE_MS);
  };
  const party = (): void => {
    ui.set({ walk: false, curtain: PARTY_TEXT });
    later(() => {
      world.hide({ op: 'party', at: HIDE_BASE.party });
      setBubble(null);
      setPhase('end');
      later(() => {
        ui.set({ curtain: null });
        world.celebrate('confetti');
        audio.sfx('dayComplete', { gain: 0.8 });
        confetti({ count: 60 });
      }, CLOUD_HOLD_MS);
    }, CLOUD_IN_MS);
  };
  useEffect(() => {
    let shake = 0;
    const off = [
      world.on('interact', ({ target }) => { if (target.kind === 'hider') find(target.id); }),
      world.on('hideRustle', ({ id, near: k }) => {
        if (now.current.phase !== 'seek') return;
        audio.sfx('rustle', { gain: 0.15 + 0.75 * k * k });
        audio.sfx('teehee', { gain: 0.12 + 0.9 * k * k, pitch: voice(id) });
        if (k < 0.45) return;
        setGiggle(id);
        window.clearTimeout(shake);
        shake = window.setTimeout(() => setGiggle(null), 900);
      }),
    ];
    return () => { window.clearTimeout(shake); for (const f of off) f(); };
  }, []);

  /** A portrait: the hint; the same one again: its place sparkles too. */
  const hint = (id: NpcId): void => {
    const h = round?.hidden.find(q => q.friend === id);
    if (!h) return;
    uiSound('tap');
    if (found.includes(id)) { const l = HIDE_LINES[id] ?? []; say(id, l[Math.floor(Math.random() * l.length)] ?? ''); return; }
    robin(h.place.en);
    if (bubble?.kind === 'hint' && bubble.id === id) { world.hide({ op: 'spark', id, ms: CONFIG.hide.sparkMs }); audio.sfx('magic', { gain: 0.5 }); }
    else setBubble({ kind: 'hint', id });
  };

  const leave = (): void => { audio.sfx('close'); close(); };
  if (!info) return null;
  const reach = near?.target.kind === 'hider' ? near.target.id : null;
  const eyes = phase === 'count' || phase === 'call';

  return (
    <div class="s-hide" data-phase={phase} data-level={round?.level ?? info.game.level} data-found={found.length} data-of={round?.hidden.length ?? 0}>
      {phase === 'invite' && (
        <Invite innerRef={panel} level={info.game.level} best={info.game.best} max={info.game.max} paid={info.game.paidToday} daily={info.daily} first={info.wins === 0}
          onStart={() => start(info.game.level)} onClose={close} />
      )}

      {(eyes || phase === 'seek') && <Eyes avatar={avatar} open={phase === 'seek'} n={n} call={phase === 'call'} onTap={() => (phase === 'count' ? n > 0 && next() : seek())} />}

      {phase === 'seek' && round && (
        <>
          <header class="s-hide__top" ref={top}>
            <div class="s-hide__row" role="group" aria-label={`Encontraste a ${found.length} de ${round.hidden.length}`}>
              {round.hidden.map(h => (
                <Face key={h.friend} id={h.friend} found={found.includes(h.friend)} on={bubble?.kind === 'hint' && bubble.id === h.friend} giggle={giggle === h.friend} onClick={() => hint(h.friend)} />
              ))}
            </div>
            {bubble?.kind === 'hint' && <Hint place={round.hidden.find(h => h.friend === bubble.id)!.place} onSay={robin} />}
            {bubble?.kind === 'line' && <p class="s-hide__bubble s-hide__line" key={bubble.id + bubble.text} aria-live="polite"><b>{nameOf(bubble.id)}</b>{bubble.text}</p>}
            {bubble?.kind === 'start' && <p class="s-hide__bubble s-hide__line"><b>Busca a {round.hidden.length} amigos</b>Toca una carita y te digo una pista.</p>}
          </header>
          {!res && (
            <div class="s-hide__quit">
              <Button variant="secondary" icon="close" onClick={() => (found.length ? setAsk(true) : leave())}>Terminar</Button>
            </div>
          )}
          {reach && !ask && (
            <div class="s-hide__act" key={reach}>
              <ActionButton icon="eye" label="¡Te encontré!" tone="honey" pulse onClick={() => world.useNearest()} />
            </div>
          )}
          <Joystick />
        </>
      )}
      <ConfirmDialog open={ask} title="¿Terminar el juego?" message="Tus amigos vuelven a sus lugares. Puedes jugar otra vez cuando quieras." icon="flag" iconTone="honey"
        confirmLabel="Terminar" confirmVariant="secondary" cancelLabel="Seguir jugando" onConfirm={leave} onCancel={() => setAsk(false)} />

      {phase === 'end' && round && (
        <End innerRef={panel} round={round} res={res} onSay={robin} onAgain={() => start(res?.next ?? round.level)} onClose={close} />
      )}
    </div>
  );
}

const PARTY_TEXT = '¡Todos a la base!';

function showOf(hidden: Hidden<HidePlace>[]): HideShow {
  return {
    hiders: hidden.map(({ friend, place: p }) => ({
      id: friend, x: p.at.x, z: p.at.z, face: p.face, up: p.up, y: p.y, sit: p.sit, bob: p.bob, peek: p.peek, reach: CONFIG.hide.reach, fx: p.fx, prop: p.prop,
    })),
    host: { id: HIDE_HOST, ...HIDE_BASE.host },
    wiggleS: CONFIG.hide.wiggleS,
    calm: prefersReducedMotion(),
  };
}

function Pips({ best, max }: { best: number; max: number }) {
  return (
    <span class="s-hide__pips" role="img" aria-label={`${best} de ${max} niveles logrados`}>
      {Array.from({ length: max }, (_, i) => <i key={i} class={i < best ? 'is-on' : undefined} />)}
    </span>
  );
}

function Invite({ innerRef, level, best, max, paid, daily, first, onStart, onClose }: { innerRef: { current: HTMLDivElement | null }; level: number; best: number; max: number; paid: boolean; daily: Reward; first: boolean; onStart(): void; onClose(): void }) {
  const robin = useThumb({ kind: 'npc', npc: HIDE_HOST, size: 160 });
  return (
    <div class="s-hide__card" ref={innerRef} role="dialog" aria-label="Escondidas">
      <div class="s-hide__x"><IconButton icon="close" label="Ahora no" onClick={onClose} /></div>
      <div class="s-hide__host">
        <span class="s-hide__host-face">{robin ? <img src={robin} alt="" draggable={false} /> : <Icon name="eye" size={40} />}</span>
        <p class="s-hide__say"><b>Let's play hide and seek!</b>{first ? 'Tapa tus ojos y cuenta en inglés. ¡Tus amigos se van a esconder!' : '¡Juguemos a las escondidas!'}</p>
      </div>
      <div class="s-hide__facts">
        <span class="s-hide__level">Nivel {level}<Pips best={best} max={max} /></span>
        <span class="s-hide__who"><Icon name="paw" size={20} />Se esconden {hideCount(level)} amigos</span>
        <span class={cx('s-hide__prize', paid && 'is-paid')}>
          {paid ? <><Icon name="check" size={18} />Premio de hoy: listo</>
            : <>Premio de hoy&nbsp;<Icon name="pearl" size={18} />+{daily.pearls ?? 0}&nbsp;<Icon name="xp" size={18} />+{daily.xp ?? 0}</>}
        </span>
      </div>
      <Button variant="primary" size="lg" icon="eyeOff" block onClick={onStart}>¡A contar!</Button>
    </div>
  );
}

/** The player's own paws over their eyes, and the numbers. A tap brings the next one. */
function Eyes({ avatar, open, n, call, onTap }: { avatar: AvatarSpec | null; open: boolean; n: number; call: boolean; onTap(): void }) {
  const [gone, setGone] = useState(false);
  useEffect(() => { if (!open) { setGone(false); return; } const t = window.setTimeout(() => setGone(true), OPEN_MS); return () => window.clearTimeout(t); }, [open]);
  if (gone) return null;
  const tone = { '--fur': avatar?.fur ?? '#FFD9A8', '--pad': avatar?.accent ?? '#FF9CC0' };
  return (
    <button type="button" class={cx('s-hide__eyes', open && 'is-open')} style={tone} onClick={open ? undefined : onTap} aria-label={call ? '¡Listos o no, allá voy!' : 'Siguiente número'} disabled={open}>
      <span class="s-hide__dark" />
      <span class="s-hide__lights" aria-hidden="true">{LIGHTS.map(([x, y, d, c], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, '--d': `${d}vmin`, '--c': c, animationDelay: `${-i * 1.7}s` }} />)}</span>
      <Paw side="l" /><Paw side="r" />
      {!open && !call && n > 0 && (
        <span class="s-hide__num" key={n}>
          <span class="s-hide__digit">{n}</span>
          <span class="s-hide__word" lang="en">{NUMBERS[n - 1]}</span>
        </span>
      )}
      {!open && (n === 4 || n === 8) && !call && <span class={cx('s-hide__ji', n === 8 && 'is-right')} aria-hidden="true">¡ji, ji!</span>}
      {!open && !call && <span class="s-hide__dots" aria-hidden="true">{NUMBERS.map((_, i) => <i key={i} class={i < n ? 'is-on' : undefined} />)}</span>}
      {!open && call && <span class="s-hide__call"><span lang="en">Ready or not,<br />here I come!</span><small>¡Listos o no, allá voy!</small></span>}
    </button>
  );
}

/** The soft lights one sees with the eyes shut: x %, y %, size, colour. */
const LIGHTS: [number, number, number, string][] = [[14, 16, 26, '#ff9cc8'], [80, 12, 34, '#7fd8e6'], [50, 24, 22, '#ffd98a'], [30, 36, 18, '#b9a2ff'], [90, 40, 20, '#ffb38a'], [66, 34, 14, '#9ee8b4'], [6, 46, 20, '#8fc4ff']];

const PAW = 'M30 430 L34 330 C30 262 14 214 12 150 C10 108 16 62 38 48 C52 39 64 47 68 62 C70 34 82 12 104 12 C124 12 133 32 134 56 C141 38 156 32 170 44 C190 62 192 112 186 158 C180 214 166 262 164 330 L168 430 Z';

function Paw({ side }: { side: 'l' | 'r' }) {
  return (
    <svg class={`s-hide__paw s-hide__paw--${side}`} viewBox="0 0 200 430" aria-hidden="true">
      <defs>
        <radialGradient id={`s-hide-shade-${side}`} gradientUnits="userSpaceOnUse" cx="100" cy="110" r="225">
          <stop offset="0" stop-color="#fff" stop-opacity="0.22" /><stop offset="0.42" stop-color="#3a2456" stop-opacity="0.08" /><stop offset="1" stop-color="#2d1f45" stop-opacity="0.78" />
        </radialGradient>
      </defs>
      <path class="s-hide__paw-fur" d={PAW} />
      <path d={PAW} fill={`url(#s-hide-shade-${side})`} />
      <path class="s-hide__paw-rim" d={PAW} />
      <ellipse class="s-hide__paw-pad" cx="100" cy="172" rx="46" ry="38" />
      <ellipse class="s-hide__paw-pad" cx="45" cy="96" rx="16" ry="22" transform="rotate(-14 45 96)" />
      <ellipse class="s-hide__paw-pad" cx="101" cy="68" rx="17" ry="25" />
      <ellipse class="s-hide__paw-pad" cx="158" cy="96" rx="16" ry="22" transform="rotate(14 158 96)" />
    </svg>
  );
}

function Face({ id, found, on, giggle, onClick }: { id: NpcId; found: boolean; on: boolean; giggle: boolean; onClick(): void }) {
  const src = useThumb({ kind: 'npc', npc: id, size: 128 });
  return (
    <button type="button" class={cx('s-hide__face', found && 'is-found', on && 'is-on', giggle && !found && 'is-giggle')} data-friend={id} onClick={onClick}
      aria-label={found ? `${nameOf(id)}: ya está contigo` : `Pista para encontrar a ${nameOf(id)}`} aria-pressed={on}>
      {src && <img src={src} alt="" draggable={false} />}
      {found && <span class="s-hide__ok"><Icon name="check" size={16} mono /></span>}
    </button>
  );
}

/** A sentence with its place word standing out. */
function Marked({ text, word }: { text: string; word: string }) {
  const i = text.toLowerCase().indexOf(` ${word} `) + 1;
  if (!i) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + word.length)}</mark>{text.slice(i + word.length)}</>;
}

function Hint({ place, onSay }: { place: HidePlace; onSay(en: string): void }) {
  return (
    <div class="s-hide__bubble s-hide__hint" key={place.id} aria-live="polite">
      <p><b lang="en"><Marked text={place.en} word={place.word} /></b><span><Marked text={place.es} word={PLACE_ES[place.word].split(' ')[0]!} /></span></p>
      <IconButton icon="speaker" label="Escuchar otra vez" tone="sky" onClick={() => onSay(place.en)} />
    </div>
  );
}

function End({ innerRef, round, res, onSay, onAgain, onClose }: { innerRef: { current: HTMLDivElement | null }; round: Round; res: GameResult<'hide'> | null; onSay(word: string): void; onAgain(): void; onClose(): void }) {
  const words = useMemo(() => [...new Set(round.hidden.map(h => h.place.word))] as PlaceWord[], [round]);
  const parts = res ? rewardParts(res.reward) : [];
  const sub = !res?.levelUp ? `Nivel ${round.level}` : res.next > round.level ? `¡Nivel ${round.level} logrado! Se abrió el ${res.next}.` : '¡Lograste todos los niveles!';
  return (
    <div class={cx('s-hide__card s-hide__end', words.length > 3 && 'is-full')} ref={innerRef} role="dialog" aria-label="¡Encontraste a todos!">
      <h2 class="s-hide__title">¡Encontraste a todos!</h2>
      <p class="s-hide__sub">{sub}</p>
      <div class="s-hide__friends">{round.hidden.map(h => <Small key={h.friend} id={h.friend} />)}</div>
      <div class="s-hide__words">
        {words.map(w => (
          <button key={w} type="button" class="s-hide__chip" onClick={() => { uiSound('tap'); onSay(w); }} aria-label={`Escuchar ${w}`}>
            <Icon name="speaker" size={22} /><span><b lang="en">{w}</b><small>{PLACE_ES[w]}</small></span>
          </button>
        ))}
      </div>
      {parts.length > 0
        ? <div class="s-hide__reward">{parts.map(p => <span key={p.key}><Icon name={p.icon} size={26} />{p.text}</span>)}</div>
        : <p class="s-hide__note">El premio de hoy ya es tuyo. ¡Mañana hay otro!</p>}
      <div class="s-hide__actions">
        <Button variant="primary" size="lg" icon="refresh" block onClick={onAgain}>Otra vez</Button>
        <Button variant="secondary" size="lg" icon="check" block onClick={onClose}>Listo</Button>
      </div>
    </div>
  );
}

function Small({ id }: { id: NpcId }) {
  const src = useThumb({ kind: 'npc', npc: id, size: 128 });
  return <span class="s-hide__small" title={nameOf(id)}>{src && <img src={src} alt={nameOf(id)} draggable={false} />}</span>;
}

function rewardParts(r: Reward): { icon: IconName; text: string; key: string }[] {
  const parts: { icon: IconName; text: string; key: string }[] = [];
  if (r.pearls) parts.push({ icon: 'pearl', text: `+${r.pearls}`, key: 'p' });
  if (r.xp) parts.push({ icon: 'xp', text: `+${r.xp}`, key: 'x' });
  for (const [k, b] of (r.boxes ?? []).entries()) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja', key: `b${k}` });
  return parts;
}

defineScreen({ id: 'hide', layout: 'bare', world: 'explore', ownsRewards: true, component: HideScreen });
