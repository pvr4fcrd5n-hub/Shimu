/**
 * Pesca (`fishing`, bare over the live world): the child stands at a fishing spot with a rod.
 * The screen owns every rule and every timer; the world only draws the cues it is sent
 * (`world.fishing`), so it plays the same with the real scene or the stub.
 *
 *   ready  "Lanzar" (big round button), "Salir", the place and today's fish as pips
 *   cast   the float flies out to a random fish still in the water (`feel.castMs`)
 *   wait   a few nibbles, then the bite (`feel.wait`); a tap now pulls in too early → ready
 *   bite   "¡Jala!" pulses: `feel.bite[rarity]` ms (× the assist factor) to tap. Too late: the fish
 *          lets go, the next bite gives more time, and the line stays in (→ wait)
 *   reel   `feel.reel[rarity]` taps in all (the first one counts), a ring fills; no timer, no fail
 *   card   after the catch (`catchFish`, once) and `feel.catchMs`: picture, name, English word (said
 *          once), rarity, fact, what was paid, "Pesca: N de M"; "¡Otra vez!" or "Listo"
 *   empty  nothing left here today
 * At the pier where El secreto del Faro has a `catch` step, the first bite is the story's fish: no card,
 * the scene follows.
 * Taps on the scene and Space/Enter do what the big button does. Leaving never loses anything.
 * A fish's name is never shown before it is caught.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { campaignNow, fishing as fishingOf } from '../../core/selectors';
import { CONFIG } from '../../core/config';
import type { CatchResult } from '../../core/fishing';
import type { Rarity, Reward } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, RARITY_NAMES, cx, prefersReducedMotion, uiSound, type IconName } from '../kit';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import './Fishing.css';

export type FishPhase = 'ready' | 'cast' | 'wait' | 'bite' | 'reel' | 'card' | 'empty';

const FEEL = CONFIG.fishing.feel;
const RARITY_TONE: Record<Rarity, 'sky' | 'leaf' | 'lilac' | 'honey'> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

export const HINTS = {
  ready: 'Toca Lanzar para pescar.',
  tale: 'Algo brilla allá abajo. ¡Toca Lanzar!',
  cast: '¡Allá va!',
  wait: 'Espera a que el flotador se hunda…',
  early: 'Todavía no picaba. ¡Lanza otra vez!',
  bite: '¡Ahora!',
  miss: '¡Se soltó! No pasa nada, sigue ahí.',
  reel: '¡Sigue jalando!',
  landed: '¡Lo sacaste!',
  empty: 'Ya pescaste todo aquí por hoy. ¡Mañana habrá más!',
  again: 'Ese pez ya salió del agua. ¡Lanza otra vez!',
  newDay: '¡Ya es otro día! Lanza otra vez.',
} as const;

const between = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);
const intBetween = ([a, b]: readonly [number, number]): number => a + Math.floor(Math.random() * (b - a + 1));

/** A screen held sideways (the same tests as Fishing.css). */
const sideways = (w: number, h: number): boolean => w > h;
/** ...and a short one (a phone): the hint and the button in a right column, the card across the screen. */
const short = (h: number): boolean => h < 560;

function FishingScreen({ props, close }: ScreenComponentProps<'fishing'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? fishingOf(s, env, pid, props.spot) : null), [pid, props.spot]);
  const reduced = prefersReducedMotion();
  const left = info?.slots.filter(s => !s.caught) ?? [];
  // the story's own fish: at that pier it is what bites first, whatever was caught today
  const tale = useSave((s, env) => {
    const n = pid ? campaignNow(s, env, pid) : null;
    return n?.goal === 'catch' && !n.scene && !!n.place && 'spot' in n.place && n.place.spot === props.spot;
  }, [pid]);
  const taleRef = useRef(tale);
  taleRef.current = tale;

  const [phase, setPhaseState] = useState<FishPhase>(() => (left.length || tale ? 'ready' : 'empty'));
  const [hint, setHint] = useState<string>(() => (tale ? HINTS.tale : left.length ? HINTS.ready : HINTS.empty));
  const [pulls, setPulls] = useState(0);
  const [need, setNeed] = useState(1);
  const [result, setResult] = useState<CatchResult | null>(null);

  const phaseRef = useRef<FishPhase>(phase);
  const slotRef = useRef<{ slot: number; rarity: Rarity } | null>(null);
  const assist = useRef(1);
  const pullsRef = useRef(0);
  const catching = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const infoRef = useRef(info);
  infoRef.current = info;

  const setPhase = (p: FishPhase): void => { phaseRef.current = p; setPhaseState(p); };
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = (): void => { timers.current.forEach(clearTimeout); timers.current = []; };
  const cue = (c: Parameters<typeof app.world.fishing>[0]): void => { try { app.world.fishing(c); } catch { /* the world only draws */ } };

  // leaving at any time: the line comes in, every timer stops (also when closed by the back button)
  useEffect(() => () => { clearTimers(); cue({ op: 'idle' }); }, []);

  const leave = (): void => { clearTimers(); cue({ op: 'idle' }); close(); };

  const toReadyOrEmpty = (text?: string): void => {
    const now = infoRef.current;
    const any = taleRef.current || (!!now && now.slots.some(s => !s.caught));
    setPhase(any ? 'ready' : 'empty');
    setHint(any ? text ?? (taleRef.current ? HINTS.tale : HINTS.ready) : HINTS.empty);
    slotRef.current = null;
  };

  /** Wait for the bite: a few nibbles, then the float goes under. */
  const startWait = (keepHint = false): void => {
    setPhase('wait');
    if (!keepHint) setHint(HINTS.wait);
    else later(1800, () => { if (phaseRef.current === 'wait') setHint(HINTS.wait); });
    const total = between(FEEL.wait);
    let at = total;
    for (let i = intBetween(FEEL.nibbles); i > 0; i--) {
      at -= between(FEEL.nibbleGap);
      if (at < 350) break;
      later(at, () => {
        if (phaseRef.current !== 'wait') return;
        cue({ op: 'nibble' });
        app.audio.sfx('water', { gain: 0.35, pitch: 1.3 });
      });
    }
    later(total, bite);
  };

  const bite = (): void => {
    if (phaseRef.current !== 'wait' || !slotRef.current) return;
    setPhase('bite');
    setHint(HINTS.bite);
    cue({ op: 'bite' });
    app.audio.sfx('splash');
    const ms = (FEEL.bite[slotRef.current.rarity] ?? 2000) * assist.current;
    later(ms, () => {
      if (phaseRef.current !== 'bite') return;
      cue({ op: 'miss' });
      app.audio.sfx('water', { gain: 0.5 });
      assist.current = Math.min(FEEL.assistMax, assist.current * FEEL.assist);
      setHint(HINTS.miss);
      startWait(true);
    });
  };

  const cast = (): void => {
    const now = infoRef.current;
    const pool = now?.slots.filter(s => !s.caught) ?? [];
    if (!pool.length && !taleRef.current) { toReadyOrEmpty(); return; }
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? { slot: 0, rarity: 1 as Rarity };
    slotRef.current = { slot: pick.slot, rarity: taleRef.current ? 2 : pick.rarity };
    setResult(null);
    setPhase('cast');
    setHint(HINTS.cast);
    cue({ op: 'cast', slot: pick.slot });
    app.audio.sfx('whoosh');
    later(FEEL.castMs, () => {
      if (phaseRef.current !== 'cast') return;
      app.audio.sfx('water', { gain: 0.45 });
      startWait();
    });
  };

  const landed = (): void => {
    const s = slotRef.current;
    if (!s || catching.current) return;
    catching.current = true;
    if (taleRef.current && app.actions.storyReach('catch').ok) {
      cue({ op: 'idle' });
      app.audio.sfx('splash');
      later(450, () => app.ui.replace('scene', {}));
      return;
    }
    const r = app.actions.catchFish(props.spot, s.slot);
    if (!r.ok) {
      catching.current = false;
      cue({ op: 'idle' });
      app.audio.sfx('hint');
      toReadyOrEmpty(r.error === 'already_done' ? HINTS.again : HINTS.newDay);
      return;
    }
    assist.current = 1;
    setResult(r.value);
    setHint(HINTS.landed);
    cue({ op: 'catch', item: r.value.item });
    app.audio.sfx(s.rarity >= 3 ? 'rare' : 'collect');
    later(FEEL.catchMs, () => {
      catching.current = false;
      setPhase('card');
      app.audio.sfx('success', { gain: 0.6 });
    });
  };

  const pull = (): void => {
    if (catching.current || !slotRef.current) return;
    const needed = FEEL.reel[slotRef.current.rarity] ?? 3;
    const n = Math.min(needed, pullsRef.current + 1);
    pullsRef.current = n;
    setPulls(n);
    cue({ op: 'reel', pull: n / needed });
    app.audio.sfx('typewriter', { pitch: 2 ** ((n * 2) / 12), gain: 1 });
    if (n >= needed) landed();
  };

  /** The big button, a tap on the scene, Space / Enter. */
  const act = (): void => {
    switch (phaseRef.current) {
      case 'ready': cast(); break;
      case 'wait':
        clearTimers();
        cue({ op: 'idle' });
        app.audio.sfx('water', { gain: 0.3 });
        toReadyOrEmpty(HINTS.early);
        break;
      case 'bite': {
        clearTimers();
        const needed = FEEL.reel[slotRef.current?.rarity ?? 1] ?? 3;
        setNeed(needed);
        pullsRef.current = 0;
        setPulls(0);
        setPhase('reel');
        setHint(HINTS.reel);
        pull(); // the first tap counts
        break;
      }
      case 'reel': pull(); break;
      default: break; // cast: the float is flying; card / empty: their own buttons
    }
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.repeat) { e.preventDefault(); return; }
      const t = e.target as HTMLElement | null;
      if (t && t.closest('button, a, input, textarea, select')) return; // a focused button clicks itself
      if (!['ready', 'wait', 'bite', 'reel'].includes(phaseRef.current)) return;
      e.preventDefault();
      actRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // opened with nothing left (or every fish got caught elsewhere while on ready): the empty state
  useEffect(() => {
    if (phase === 'ready' && !tale && info && !info.slots.some(s => !s.caught)) toReadyOrEmpty();
  }, [info, phase]);

  const again = (): void => {
    uiSound('tap');
    cue({ op: 'idle' });
    setResult(null);
    toReadyOrEmpty();
  };

  // the card covers more of the scene than the controls did: say so, and the world frames the catch in what is left
  const cardRef = useRef<HTMLDivElement>(null);
  const showCard = phase === 'card' && !!result;
  useLayoutEffect(() => {
    if (!showCard) return;
    const measure = (): void => {
      const el = cardRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
      // upright: a sheet at the bottom; a tablet sideways: a panel on the right; a phone sideways: the card is the whole picture
      const cover = !sideways(w, h) ? { bottom: Math.round(h - r.top + 10) } : short(h) ? null : { right: Math.round(w - r.left + 16) };
      const cur = app.ui.get().cover ?? null;
      if (JSON.stringify(cur) !== JSON.stringify(cover)) app.ui.set({ cover });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (cardRef.current) ro?.observe(cardRef.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); if (app.ui.get().cover) app.ui.set({ cover: null }); };
  }, [showCard]);

  if (!pid || !info) return null;
  const label = phase === 'ready' ? 'Lanzar' : phase === 'bite' || phase === 'reel' ? '¡Jala!' : 'Espera…';
  const icon: IconName = phase === 'ready' ? 'fish' : phase === 'bite' || phase === 'reel' ? 'hand' : 'water';
  const showButton = phase === 'ready' || phase === 'cast' || phase === 'wait' || phase === 'bite' || phase === 'reel';
  const ring = phase === 'reel' ? pulls / Math.max(1, need) : 0;
  const R = 62, C = 2 * Math.PI * R;
  const nLeft = info.slots.filter(s => !s.caught).length;

  return (
    <div class={cx('s-fish', `is-${phase}`, reduced && 'is-reduced')} data-state={phase} data-left={nLeft}>
      {/* the scene: a tap anywhere does what the big button does */}
      <div class="s-fish__scene" onClick={() => act()} aria-hidden="true" />

      <div class="s-fish__top">
        <IconButton icon="back" label="Salir" hud onClick={leave} class="s-fish__exit" />
        <div class="s-fish__chip k-hud" aria-label={`${info.label}. Quedan ${nLeft} de ${info.slots.length}`}>
          <span class="s-fish__place"><span class="s-fish__place-ic"><Icon name="fish" size={26} /></span>{info.label}</span>
          <span class="s-fish__pips">
            {info.slots.map(s => (
              <span key={s.slot} class={cx('s-fish__pip', s.caught && 'is-caught')} data-caught={s.caught ? '' : undefined}>
                <Icon name={s.caught ? 'check' : 'fish'} size={s.caught ? 16 : 20} mono={s.caught} />
              </span>
            ))}
            <span class="s-fish__left">{nLeft > 0 ? `Quedan ${nLeft}` : 'Ya no quedan'}</span>
          </span>
        </div>
      </div>

      {phase !== 'card' && (
        <div class="s-fish__controls">
          <p class="s-fish__hint" aria-live="polite" key={hint}>{hint}</p>
          {showButton && (
            <button
              type="button"
              class={cx('s-fish__btn k-act k-hud', `tone-${phase === 'bite' || phase === 'reel' ? 'berry' : phase === 'ready' ? 'sky' : 'paper'}`, phase === 'bite' && 'is-bite', (phase === 'cast' || phase === 'wait') && 'is-waiting')}
              onClick={() => act()}
              aria-label={label}
            >
              <svg class="s-fish__ring" viewBox="0 0 140 140" aria-hidden="true">
                <circle class="s-fish__ring-track" cx="70" cy="70" r={R} />
                <circle class="s-fish__ring-fill" cx="70" cy="70" r={R} stroke-dasharray={`${C} ${C}`} stroke-dashoffset={C * (1 - ring)} transform="rotate(-90 70 70)" />
              </svg>
              <span class="k-act__face">
                <Icon name={icon} size={44} />
                <span class="k-act__label">{label}</span>
              </span>
            </button>
          )}
          {phase === 'empty' && (
            <Button variant="primary" size="lg" icon="check" onClick={leave} class="s-fish__done">Listo</Button>
          )}
        </div>
      )}

      {showCard && result && (
        <CatchCard r={result} total={info.speciesTotal} more={nLeft > 0} onAgain={again} onLeave={leave} cardRef={cardRef} />
      )}
    </div>
  );
}

function CatchCard({ r, total, more, onAgain, onLeave, cardRef }: { r: CatchResult; total: number; more: boolean; onAgain: () => void; onLeave: () => void; cardRef: { current: HTMLDivElement | null } }) {
  const app = useApp();
  const def = app.game.data.items[r.item];
  const thumb = useThumb({ kind: 'item', item: r.item, size: 256 });
  const rarity = (def?.rarity ?? 1) as Rarity;
  const said = useRef(false);
  useEffect(() => {
    if (!r.english || said.current) return;
    said.current = true;
    const t = setTimeout(() => app.say(r.english!, 'en'), 450);
    return () => clearTimeout(t);
  }, []);
  return (
    <div class="s-fish__cardwrap">
      <div ref={cardRef} class={cx('s-fish__card', `tone-${RARITY_TONE[rarity]}`)} role="dialog" aria-label={`Pescaste: ${def?.name ?? ''}`}>
        <div class="s-fish__pic">
          {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="fish" size={72} />}
          {r.first && <span class="s-fish__new"><Icon name="sparkle" size={20} />¡Nuevo!</span>}
        </div>
        <div class="s-fish__text">
          <div class="s-fish__body">
            <p class="s-fish__name">{def?.name ?? ''}</p>
            <div class="s-fish__tags">
              <span class={cx('s-fish__pill', `tone-${RARITY_TONE[rarity]}`)}><Icon name="star" size={20} />{RARITY_NAMES[rarity]}</span>
              {r.english && (
                <button type="button" class="s-fish__en" lang="en" onClick={() => { uiSound('tap'); app.say(r.english!, 'en'); }} aria-label={`En inglés: ${r.english}. Escuchar`}>
                  <span class="s-fish__en-ic"><Icon name="speaker" size={24} mono /></span>
                  <span>{r.english}</span>
                </button>
              )}
            </div>
            {def?.desc && <p class="s-fish__fact">{def.desc}</p>}
            <RewardRow reward={r.reward} species={r.species} total={total} />
          </div>
          <div class="s-fish__actions">
            {more ? (
              <>
                <Button variant="primary" size="lg" icon="refresh" onClick={onAgain} class="s-fish__main">¡Otra vez!</Button>
                <Button variant="secondary" icon="back" onClick={onLeave} class="s-fish__leave">Salir</Button>
              </>
            ) : (
              <Button variant="primary" size="lg" icon="check" onClick={onLeave} class="s-fish__main">Listo</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardRow({ reward, species, total }: { reward: Reward; species: number; total: number }) {
  const parts: { icon: IconName; text: string; key: string }[] = [];
  if (reward.xp) parts.push({ icon: 'xp', text: `+${reward.xp}`, key: 'x' });
  if (reward.pearls) parts.push({ icon: 'pearl', text: `+${reward.pearls}`, key: 'p' });
  for (const [k, b] of (reward.boxes ?? []).entries()) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja', key: `b${k}` });
  return (
    <div class="s-fish__rewards">
      {parts.map(p => <span key={p.key} class="s-fish__reward"><Icon name={p.icon} size={26} />{p.text}</span>)}
      {total > 0 && <span class="s-fish__count"><Icon name="book" size={22} />Pesca: {species} de {total}</span>}
    </div>
  );
}

defineScreen({
  id: 'fishing',
  layout: 'bare',
  world: 'fishing',
  ownsRewards: true,
  // the area the controls cover. Upright: the top chip and the bottom bar. A phone sideways: the right
  // column. A tablet sideways: the hint along the bottom; the round button sits in the corner, over open water.
  insets: (w, h) => (!sideways(w, h) ? { top: 84, bottom: Math.round(Math.min(250, Math.max(220, h * 0.26))) }
    : short(h) ? { top: 64, right: 176 } : { top: 84, bottom: 84, right: 64 }),
  component: FishingScreen,
});
