/**
 * What the two games of Cuarzo that share a look are made of (Cristales que cantan, Boliche): his bubble, the
 * line that says what is paid, the ribbon and the prizes of the end, and telling the world what a card covers.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect } from 'preact/hooks';
import type { NpcId, Reward } from '../../../core/types';
import { useApp, useThumb } from '../../app/context';
import { Icon, cx, prefersReducedMotion, type IconName } from '../../kit';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import './cuarzo.css';

/** One of a list, and never the one that was said last time. */
const said = new Map<readonly string[], string>();
export function oneOf(list: readonly string[]): string {
  const rest = list.filter(x => x !== said.get(list)), x = rest[Math.floor(Math.random() * rest.length)] ?? list[0]!;
  said.set(list, x);
  return x;
}

export function Host({ text, small, npc = 'cuarzo' }: { text: ComponentChildren; small?: boolean; npc?: NpcId }) {
  const face = useThumb({ kind: 'npc', npc, size: 160 });
  return (
    <div class={cx('cz-host', small && 'is-small')}>
      <span class="cz-host__face">{face && <img src={face} alt="" draggable={false} />}</span>
      <p class="cz-host__say">{text}</p>
    </div>
  );
}

/** Today's prize, told before playing. (XP is written out: on this island its picture would be taken for a gem.) */
export function DailyLine({ paid, daily, children }: { paid: boolean; daily: Reward; children?: ComponentChildren }) {
  return (
    <p class={cx('cz-prize', paid && 'is-paid')}>
      {paid ? <><Icon name="check" size={20} />Premio de hoy: listo</> : <>Premio de hoy&nbsp;<Icon name="pearl" size={20} />+{daily.pearls ?? 0}{!!daily.xp && <b class="cz-xp">+{daily.xp} XP</b>}</>}
      {children}
    </p>
  );
}

export function Stars({ n, size = 24, pop }: { n: number; size?: number; pop?: boolean }) {
  return (
    <span class={cx('cz-stars', pop && 'is-pop')} role="img" aria-label={`${n} de 3 estrellas`}>
      {[1, 2, 3].map(i => <i key={i} class={cx(i <= n && 'is-on')} style={{ '--i': i }}><Icon name="star" size={size} /></i>)}
    </span>
  );
}

export function Ribbon({ children, tone }: { children: ComponentChildren; tone?: 'gold' | 'pink' | 'sky' }) {
  return <h2 class={cx('cz-ribbon', `is-${tone ?? 'gold'}`)}><span>{children}</span></h2>;
}

/** Exactly what was paid. */
export function Got({ reward }: { reward: Reward | null }) {
  const parts: { icon?: IconName; text: string }[] = [];
  if (reward?.pearls) parts.push({ icon: 'pearl', text: `+${reward.pearls}` });
  if (reward?.xp) parts.push({ text: `+${reward.xp} XP` });
  for (const b of reward?.boxes ?? []) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja' });
  return parts.length ? <div class="cz-got">{parts.map((p, i) => <span key={i}>{p.icon && <Icon name={p.icon} size={26} />}{p.text}</span>)}</div> : null;
}

export interface Free { bottom: number; right: number; top: number }
/**
 * The covered part of the picture, measured where the card will be (it is still sliding in): a card at the bottom,
 * or at the right of a wide screen. `onFree` hears it too (the stand-in keys of the world without 3D).
 */
export function useCover(ref: { current: HTMLElement | null }, deps: readonly unknown[], o: { top?: { current: HTMLElement | null }; onFree?(f: Free): void } = {}): void {
  const { ui } = useApp();
  useLayoutEffect(() => {
    const measure = (): void => {
      const w = window.innerWidth, h = window.innerHeight, el = ref.current, side = !!el && w > h && el.classList.contains('cz-card') && el.offsetLeft > w * 0.3;
      const top = o.top?.current ? Math.round(o.top.current.offsetTop + o.top.current.offsetHeight) : 0;
      const f: Free = { top, right: side ? w - el.offsetLeft : 0, bottom: el && !side ? h - el.offsetTop : 0 };
      ui.set({ cover: { ...(f.top ? { top: f.top } : {}), ...(f.right ? { right: f.right } : {}), ...(f.bottom ? { bottom: f.bottom } : {}) } });
      o.onFree?.(f);
    };
    measure();
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (ref.current) seen?.observe(ref.current);
    window.addEventListener('resize', measure);
    return () => { seen?.disconnect(); window.removeEventListener('resize', measure); };
  }, deps);
  useEffect(() => () => ui.set({ cover: null }), []);
}

/** The stars of an end card sound one by one. */
export function useStarSounds(n: number): void {
  const { audio } = useApp();
  useEffect(() => {
    const calm = prefersReducedMotion(), t = Array.from({ length: calm ? Math.min(1, n) : n }, (_, i) => window.setTimeout(() => audio.sfx('star', { gain: 0.8 }), calm ? 100 : 560 + i * 360));
    return () => { for (const x of t) window.clearTimeout(x); };
  }, []);
}
