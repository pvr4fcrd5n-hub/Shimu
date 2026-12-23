/**
 * What the two screens of the wrapping table share (`gift` and `present`, bare over world mode 'gift'): the table's
 * sounds and moments, what of it is covered, the paper veil while it is being built, the line under the
 * present, and the small drawings. The world only draws: every rule is the screens' (docs/GAME_DESIGN.md "Regalos").
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { giftEmblem } from '../../../data/gifts';
import type { GiftWrap } from '../../../core/types';
import type { ProfileCard } from '../../../core/selectors';
import type { GiftCue, GiftLook, GiftMoment, ViewInsets } from '../../../engine/api';
import { onBack } from '../../app/back';
import { useApp, useThumb } from '../../app/context';
import { AvatarFrame, Icon, IconButton, cx, isIconName, type IconName, type Tone } from '../../kit';
import type { GiftGiver } from '../../../data/schema';
import { GIVER_TONE } from '../../hud/surpriseNotice';
import './gift.css';

/** The panel stands at the right (a phone on its side, a wide tablet) instead of at the bottom. Same query in gift.css. */
export const sideways = (w: number, h: number): boolean => w >= h * 0.9;
/** The line under the present, with its air. */
const LINE = 66;

/** Until the first measure: roughly what the panel covers. */
export const giftInsets = (w: number, h: number): Partial<ViewInsets> =>
  (sideways(w, h) ? { right: Math.round(Math.min(520, w * 0.48)), bottom: LINE, top: 12 } : { bottom: Math.round(h * 0.52) + LINE, top: 58 });

export interface Table {
  cue(c: GiftCue): void;
  /** What the wrapping table said last; for the waiting below. */
  wait(what: GiftMoment, ms: number, then: () => void): void;
  /** Nobody is waiting any more. */
  forget(): void;
}

/**
 * The table's cues, its sounds, and waiting for one of its moments: `then` runs once, when the world says it
 * or after `ms` (a device that fell asleep, no 3D), so a present never gets stuck half-way.
 */
export function useTable(): Table {
  const app = useApp();
  const waiting = useRef<{ what: GiftMoment; then: () => void; late: ReturnType<typeof setTimeout> } | null>(null);
  const table = useRef<Table | null>(null);
  table.current ??= {
    cue(c) { try { app.world.gift(c); } catch { /* the world only draws */ } },
    wait(what, ms, then) {
      table.current!.forget();
      waiting.current = { what, then, late: setTimeout(() => arrived(what), ms) };
    },
    forget() { if (waiting.current) clearTimeout(waiting.current.late); waiting.current = null; },
  };
  const arrived = (what: GiftMoment): void => {
    const w = waiting.current;
    if (!w || w.what !== what) return;
    table.current!.forget();
    w.then();
  };
  useEffect(() => {
    const offs = [app.world.on('giftMoment', arrived), app.world.on('giftSound', what => app.audio.gift(what))];
    return () => { offs.forEach(f => f()); table.current!.forget(); app.audio.stopSay(); };
  }, []);
  return table.current;
}

/**
 * Did the finger come down before `ms` had gone by since `shown`? By the touch's own clock: a busy device only gets to
 * it later. (And never deaf for long, whatever that clock says.)
 */
export function early(shown: number, ms: number): boolean {
  const now = performance.now(), touched = Math.min(now, window.event?.timeStamp || now);
  return touched < shown + ms && now < shown + 3 * ms;
}

/**
 * For a finger that touches twice: whatever stands under it after the first touch waits a moment. `when`: a new
 * panel came up (its buttons rest 450 ms). One action each 600 ms.
 */
export function useCalm(...when: unknown[]): <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => void {
  const shown = useRef(0), acted = useRef(-1e9);
  useLayoutEffect(() => { shown.current = performance.now(); }, when);
  return fn => (...a) => {
    if (early(shown.current, 450) || early(acted.current, 600)) return;
    acted.current = performance.now();
    fn(...a);
  };
}

/** Android's back and Escape take one step inside the screen first (`step` answers true when it took it). */
export function useStepBack(step: () => boolean): void {
  const ref = useRef(step);
  ref.current = step;
  useEffect(() => {
    const off = onBack(() => ref.current());
    const key = (e: KeyboardEvent): void => {
      // (a sheet over the screen closes by itself)
      if (e.key === 'Escape' && e.isTrusted && !e.defaultPrevented && !document.querySelector('.k-sheet-root') && ref.current()) e.preventDefault();
    };
    window.addEventListener('keydown', key, true);
    return () => { off(); window.removeEventListener('keydown', key, true); };
  }, []);
}

/** The table is framed in what the panel and the line leave free. `phase`: measure again when it changes. No panel = all of it. */
export function useFree(phase: string, line: boolean) {
  const app = useApp();
  const panel = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight, el = panel.current, side = sideways(w, h), under = line ? LINE : 8;
      // where the panel will be: while it slides in, that does not count
      const free = !el || !el.offsetWidth ? { top: 12, bottom: 12, left: 0, right: 0 }
        : side ? { top: 12, bottom: under, left: 0, right: Math.round(w - el.offsetLeft + 4) }
        : { top: 58, bottom: Math.round(h - el.offsetTop + under), left: 0, right: 0 };
      root.current?.style.setProperty('--used', `${el?.offsetWidth ? Math.round(side ? w - el.offsetLeft : h - el.offsetTop) : 0}px`);
      if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(free)) app.ui.set({ cover: free });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [phase, line]);
  useEffect(() => () => { if (app.ui.get().cover) app.ui.set({ cover: null }); }, []);
  return { panel, root };
}

/** Wrapping paper over everything until the table is on the screen (it is built the first time). */
export function Veil() {
  const app = useApp();
  const [state, setState] = useState<'on' | 'out' | 'off'>('on');
  useEffect(() => {
    const lift = (): void => setState(s => (s === 'on' ? 'out' : s));
    const off = app.world.on('giftReady', lift), late = setTimeout(lift, 7000);
    return () => { off(); clearTimeout(late); };
  }, []);
  useEffect(() => {
    if (state !== 'out') return;
    const t = setTimeout(() => setState('off'), 420);
    return () => clearTimeout(t);
  }, [state]);
  if (state === 'off') return null;
  return <div class={cx('gf-veil', state === 'out' && 'is-out')} aria-hidden="true"><span><Icon name="gift" size={96} /></span></div>;
}

/** The line under the present: a name, its English word and a speaker. */
export function Line({ name, en, say, children, k }: { name: string; en?: string; /** What the speaker says (default: the English word). */ say?: { text: string; lang: 'es' | 'en' }; children?: ComponentChildren; k?: string | number }) {
  const app = useApp();
  const spoken = say ?? (en ? { text: en, lang: 'en' as const } : null);
  return (
    <div class={cx('gf-line', !spoken && 'is-plain')} key={k}>
      {children}
      <span class="gf-line__text" aria-live="polite"><b class={cx(name.length > 24 && 'is-long')}>{name}</b>{en && <span lang="en">{en}</span>}</span>
      {spoken && <IconButton icon="speaker" tone="sky" size="md" label={spoken.lang === 'en' ? `Escuchar “${spoken.text}” en inglés` : 'Escuchar la tarjeta'} onClick={() => app.say(spoken.text, spoken.lang)} />}
    </div>
  );
}

/** The panel: paper held with two strips of washi tape. */
export function Sheetlet({ title, onClose, extra, children, footer, innerRef, class: cls }: {
  title: ComponentChildren; onClose?: (() => void) | null; extra?: ComponentChildren; children?: ComponentChildren; footer?: ComponentChildren; innerRef: { current: HTMLDivElement | null }; class?: string;
}) {
  return (
    <div class={cx('gf-panel', cls)} ref={innerRef}>
      <i class="gf-tape gf-tape--a" aria-hidden="true" /><i class="gf-tape gf-tape--b" aria-hidden="true" />
      <header class="gf-head">
        <h2>{title}</h2>
        {extra}
        {onClose && <IconButton icon="close" label="Cerrar" size="sm" mono sound="close" class="gf-x" onClick={onClose} />}
      </header>
      <div class="gf-body">{children}</div>
      {footer && <footer class="gf-foot">{footer}</footer>}
    </div>
  );
}

/** What is chosen stays whole in sight inside the panel (the shelf gets shorter when "Envolver" comes up under it). */
export function useInSight(...when: unknown[]): void {
  const show = (): void => {
    const body = document.querySelector<HTMLElement>('.gf-body'), on = body?.querySelector<HTMLElement>('.gf-thing.is-on, .gf-cells .is-on');
    if (!body || !on) return;
    const b = body.getBoundingClientRect(), r = on.getBoundingClientRect(), top = b.top + 6 + (body.querySelector<HTMLElement>('.gf-tabs')?.offsetHeight ?? 0);
    if (r.top < top) body.scrollTop -= top - r.top; else if (r.bottom > b.bottom - 10) body.scrollTop += r.bottom - b.bottom + 10;
  };
  useLayoutEffect(show, when);
  // (and when the device is turned round)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const turned = (): void => { clearTimeout(t); t = setTimeout(show, 120); };
    window.addEventListener('resize', turned);
    return () => { clearTimeout(t); window.removeEventListener('resize', turned); };
  }, []);
}

/** A member of the family: their picture in a round frame. */
export function Face({ card, size, tone = 'berry' }: { card: Pick<ProfileCard, 'name' | 'avatar' | 'outfit'> | null; size: number; tone?: Tone }) {
  const thumb = useThumb(card ? { kind: 'avatar', avatar: card.avatar, outfit: card.outfit, pose: 'bust', size: Math.round(size * 2) } : null);
  return <AvatarFrame src={thumb} label={card?.name} size={size} tone={tone}>{!thumb && <Icon name="hug" size={size * 0.5} />}</AvatarFrame>;
}

/** Whoever a parent's present comes from (Santa, the Reyes…): a round seal with their drawing, where a sibling shows a face. */
export function Seal({ by, size }: { by: Pick<GiftGiver, 'id' | 'icon' | 'name'>; size: number }) {
  return <AvatarFrame label={by.name} size={size} tone={GIVER_TONE[by.id] ?? 'berry'} class="gf-seal"><Icon name={isIconName(by.icon) ? by.icon : 'gift'} size={size * 0.62} /></AvatarFrame>;
}

/** The gift tag on a string, over the table: who it is for, or who sent it. */
export function Tag({ card, small, name, onClick }: { card: ProfileCard | null; small: string; name: string; onClick?: () => void }) {
  const body = <><Face card={card} size={44} /><span class="gf-tag__text"><small>{small}</small><b class={cx(name.length > 8 && 'is-long')}>{name}</b></span></>;
  return onClick
    ? <button type="button" class="gf-tag" onClick={onClick} aria-label={`${small} ${name}. Cambiar`}>{body}<Icon name="swap" size={22} mono /></button>
    : <div class="gf-tag">{body}</div>;
}

/** A roll, a spool, a bow or the whole present, as the world draws it. */
export function GiftPic({ part, look, size, class: cls }: { part: 'paper' | 'ribbon' | 'bow' | 'present'; look: GiftLook; size: number; class?: string }) {
  // (only what changes the picture: the same roll whatever the ribbon is)
  const seen: GiftLook = part === 'paper' ? { paper: look.paper, ribbon: 'rosa', bow: 'mono' } : part === 'ribbon' ? { paper: 'fresa', ribbon: look.ribbon, bow: 'mono' }
    : part === 'bow' ? { paper: 'fresa', ribbon: look.ribbon, bow: look.bow } : { paper: look.paper, ribbon: look.ribbon, bow: look.bow };
  const thumb = useThumb({ kind: 'gift', part, look: seen, size: Math.round(size * 1.6) });
  return <span class={cx('gf-pic', cls)} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">{thumb ? <img src={thumb} alt="" draggable={false} /> : <i class="gf-pic__wait" />}</span>;
}

/** The little drawing of a card (GIFT_EMBLEMS); the birthday cake is only here. */
export function Emblem({ card, size }: { card: number; size: number }) {
  const e = giftEmblem(card);
  if (e !== 'cake') return <Icon name={e satisfies IconName} size={size} />;
  return (
    <svg class="k-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path class="s" d="M12 9.6V6.8" /><path class="fl" d="M12 1.2c1.6 1.8 2.1 2.9 2.1 3.7a2.1 2.1 0 0 1-4.2 0c0-.8.5-1.9 2.1-3.7Z" fill="#f7b94c" />
      <path class="s" d="M3 14v6.2c0 .9.7 1.6 1.6 1.6h14.8c.9 0 1.6-.7 1.6-1.6V14" fill="#fff6e4" />
      <path class="s" d="M3 13.6c0-2.4 1.5-4 3.8-4h10.4c2.3 0 3.8 1.6 3.8 4 0 3-4.5 3.4-4.5.6 0 3.6-9 3.6-9 0 0 2.8-4.5 2.4-4.5-.6Z" fill="#ff9cc0" />
    </svg>
  );
}

/** A postcard with its drawing and what it says; the words lean a little, as written by hand. */
export function Postcard({ card, text, on, onClick, tone }: { card?: number; text: string; on?: boolean; onClick?: () => void; tone?: Tone }) {
  const body = <><span class="gf-card__art" aria-hidden="true">{card === undefined ? <Icon name="heart" size={30} /> : <Emblem card={card} size={32} />}</span><span class="gf-card__text">{text}</span></>;
  return onClick
    ? <button type="button" class={cx('gf-card', tone && `tone-${tone}`, on && 'is-on')} aria-pressed={on} onClick={onClick}>{body}</button>
    : <p class="gf-card is-read">{body}</p>;
}

export const lookOf = (w: GiftWrap): GiftLook => ({ paper: w.paper, ribbon: w.ribbon, bow: w.bow });
