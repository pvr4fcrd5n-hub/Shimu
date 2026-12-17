import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { cx, formatNumber, prefersReducedMotion, useMountedRef } from './motion';
import { uiSound } from './sound';
import './fx.css';

export type FxPoint = { x: number; y: number };
/** A point, an element, or a fx key matching [data-fx-target="key"] (e.g. 'pearl'). */
export type FxAnchor = FxPoint | Element | string;

function resolve(a: FxAnchor | undefined): FxPoint | null {
  if (!a || typeof document === 'undefined') return null;
  let el: Element | null = null;
  if (typeof a === 'string') el = document.querySelector(`[data-fx-target="${a}"]`);
  else if (a instanceof Element) el = a;
  else return a;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  // aim at the chip's icon (left part) when it is a chip
  const icon = el.querySelector('.k-chip__icon');
  if (icon) {
    const ri = icon.getBoundingClientRect();
    return { x: ri.left + ri.width / 2, y: ri.top + ri.height / 2 };
  }
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function targetEl(a: FxAnchor | undefined): Element | null {
  if (!a || typeof document === 'undefined') return null;
  if (typeof a === 'string') return document.querySelector(`[data-fx-target="${a}"]`);
  return a instanceof Element ? a : null;
}

/* ── RewardBurst ─────────────────────────────────────────────────────────── */
export interface RewardBurstProps {
  /** Where the reward pops out (a point, an element or a fx key). */
  from: FxAnchor;
  /** Where the icons fly to (usually a fx key such as 'pearl'). */
  to?: FxAnchor;
  icon: IconName;
  amount: number;
  /** Flying icons (default min(amount, 6), at least 1). */
  count?: number;
  /** First icon reached the target (update the wallet here for a nice sync). */
  onArrive?: () => void;
  /** Everything finished (unmount here). */
  onDone?: () => void;
  /** Lift the "+12" label by this many px (FxHost stacks concurrent bursts). */
  labelOffset?: number;
}

/** "+12" pops at `from`, then a few icons arc into `to`, which bumps on arrival. */
export function RewardBurst({ from, to, icon, amount, count, onArrive, onDone, labelOffset = 0 }: RewardBurstProps) {
  const root = useRef<HTMLDivElement>(null);
  const mounted = useMountedRef();
  const [start] = useState(() => resolve(from) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const n = Math.max(1, Math.min(count ?? Math.min(amount, 6), 12));
  const cb = useRef({ onArrive, onDone });
  cb.current = { onArrive, onDone };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const anims: Animation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const end = resolve(to);
    const reduced = prefersReducedMotion() || typeof el.animate !== 'function';
    let arrived = false;
    const arrive = () => {
      if (arrived) return;
      arrived = true;
      uiSound('success');
      cb.current.onArrive?.();
      const t = targetEl(to);
      if (t && !reduced && typeof (t as HTMLElement).animate === 'function') {
        anims.push((t as HTMLElement).animate([{ scale: '1' }, { scale: '1.16' }, { scale: '1' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' }));
      }
    };
    const finish = () => {
      if (mounted.current) cb.current.onDone?.();
    };

    const label = el.querySelector<HTMLElement>('.k-fx__label');
    if (reduced || !end) {
      if (label && !reduced && label.animate) {
        anims.push(label.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.85)' }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-110%) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-130%) scale(1)' }], { duration: 1100, easing: 'ease-out', fill: 'both' }));
      }
      timers.push(setTimeout(arrive, reduced ? 0 : 400));
      timers.push(setTimeout(finish, reduced ? 900 : 1150));
      return () => {
        timers.forEach(clearTimeout);
        anims.forEach((a) => a.cancel());
      };
    }

    if (label) {
      anims.push(
        label.animate(
          [
            { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' },
            { opacity: 1, transform: 'translate(-50%,-95%) scale(1.12)', offset: 0.18 },
            { opacity: 1, transform: 'translate(-50%,-100%) scale(1)', offset: 0.3 },
            { opacity: 1, transform: 'translate(-50%,-125%) scale(1)', offset: 0.75 },
            { opacity: 0, transform: 'translate(-50%,-150%) scale(.95)' },
          ],
          { duration: 1300, easing: 'ease-out', fill: 'both' },
        ),
      );
    }
    const parts = Array.from(el.querySelectorAll<HTMLElement>('.k-fx__p'));
    let done = 0;
    parts.forEach((p, i) => {
      const ang = (i / parts.length) * Math.PI * 2 + Math.random() * 0.8;
      const rad = 34 + Math.random() * 26;
      const s1 = { x: start.x + Math.cos(ang) * rad, y: start.y + Math.sin(ang) * rad * 0.8 - 18 };
      const ctrl = { x: (s1.x + end.x) / 2 + (Math.random() - 0.5) * 80, y: Math.min(s1.y, end.y) - 90 - Math.random() * 60 };
      const frames: Keyframe[] = [
        { transform: `translate(${start.x}px,${start.y}px) translate(-50%,-50%) scale(.3)`, opacity: 0, offset: 0 },
        { transform: `translate(${s1.x}px,${s1.y}px) translate(-50%,-50%) scale(1.15)`, opacity: 1, offset: 0.22, easing: 'ease-in' },
      ];
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const x = (1 - t) * (1 - t) * s1.x + 2 * (1 - t) * t * ctrl.x + t * t * end.x;
        const y = (1 - t) * (1 - t) * s1.y + 2 * (1 - t) * t * ctrl.y + t * t * end.y;
        frames.push({ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1.1 - t * 0.5})`, opacity: 1, offset: 0.22 + t * 0.78 });
      }
      const a = p.animate(frames, { duration: 900, delay: 220 + i * 70, fill: 'both', easing: 'cubic-bezier(.45,0,.55,1)' });
      a.onfinish = () => {
        p.style.visibility = 'hidden';
        arrive();
        if (++done === parts.length) timers.push(setTimeout(finish, 250));
      };
      anims.push(a);
    });
    return () => {
      timers.forEach(clearTimeout);
      anims.forEach((a) => {
        a.onfinish = null;
        a.cancel();
      });
    };
  }, []);

  return (
    <div ref={root} class="k-fx" aria-hidden="true">
      <span class="k-fx__label" style={{ left: `${start.x}px`, top: `${start.y - labelOffset}px` }}>
        <Icon name={icon} size={30} />
        <span>+{formatNumber(amount)}</span>
      </span>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} class="k-fx__p">
          <Icon name={icon} size={34} />
        </span>
      ))}
    </div>
  );
}

/* ── Confetti ────────────────────────────────────────────────────────────── */
const CONFETTI_COLORS = ['#ff9cc0', '#e86a9e', '#ffe27a', '#f7b94c', '#a8ddf5', '#6fd3d8', '#b6ecc4', '#7fd494', '#c9b4f4', '#ff9e8a'];

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  s: number;
  c: string;
  k: 0 | 1 | 2;
  wob: number;
}

export interface ConfettiProps {
  /** Change this number to fire a burst (0 = idle). */
  fire: number;
  /** Viewport point of the burst (default: upper middle of the screen). */
  origin?: FxPoint;
  /** Pieces per burst (default 90). */
  count?: number;
  onDone?: () => void;
}

/** Lightweight canvas confetti in palette colours. Does nothing under reduced motion. */
export function Confetti({ fire, origin, count = 90, onDone }: ConfettiProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bits = useRef<Bit[]>([]);
  const raf = useRef(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useEffect(() => {
    if (!fire) return;
    const cv = ref.current;
    if (!cv || prefersReducedMotion()) {
      doneRef.current?.();
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const o = origin ?? { x: w / 2, y: h * 0.35 };
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const sp = 380 + Math.random() * 520;
      bits.current.push({
        x: o.x,
        y: o.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
        s: 6 + Math.random() * 7,
        c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
        k: (Math.random() < 0.55 ? 0 : Math.random() < 0.6 ? 1 : 2) as 0 | 1 | 2,
        wob: Math.random() * 6,
      });
    }
    if (raf.current) return; // loop already running: it picks up the new bits
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let last = performance.now();
    const t0 = last;
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const list = bits.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.vy += 980 * dt;
        b.vx *= 1 - 1.6 * dt;
        b.vy *= 1 - 0.9 * dt;
        b.x += (b.vx + Math.sin(now / 200 + b.wob) * 30) * dt;
        b.y += b.vy * dt;
        b.r += b.vr * dt;
        if (b.y > h + 30) {
          list.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.fillStyle = b.c;
        if (b.k === 0) {
          ctx.scale(1, Math.abs(Math.cos(b.r * 1.7)) * 0.8 + 0.2);
          if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66, 2);
            ctx.fill();
          } else ctx.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
        } else if (b.k === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, b.s * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const s = b.s * 0.7;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
          ctx.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
          ctx.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
          ctx.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
          ctx.fill();
        }
        ctx.restore();
      }
      if (list.length && now - t0 < 6000) {
        raf.current = requestAnimationFrame(tick);
      } else {
        bits.current = [];
        ctx.clearRect(0, 0, w, h);
        raf.current = 0;
        doneRef.current?.();
      }
    };
    raf.current = requestAnimationFrame(tick);
  }, [fire]);

  return <canvas ref={ref} class="k-confetti" aria-hidden="true" />;
}

/* ── FxHost + imperative API ─────────────────────────────────────────────── */
export interface RewardBurstOptions extends Omit<RewardBurstProps, 'onDone'> {}
export interface ConfettiOptions {
  origin?: FxAnchor;
  count?: number;
}

type FxState = { bursts: Array<RewardBurstOptions & { key: number }>; confetti: { fire: number; origin?: FxPoint; count?: number } };
let fxSeq = 0;
let fxState: FxState = { bursts: [], confetti: { fire: 0 } };
const fxListeners = new Set<(s: FxState) => void>();
const fxEmit = () => fxListeners.forEach((l) => l(fxState));

/** Fly a reward from a point to a target (needs <FxHost/> mounted). */
export function rewardBurst(opts: RewardBurstOptions): void {
  if (!fxListeners.size) {
    opts.onArrive?.();
    return;
  }
  fxState = { ...fxState, bursts: [...fxState.bursts, { ...opts, key: ++fxSeq }] };
  fxEmit();
}

/** Fire confetti (needs <FxHost/> mounted). */
export function confetti(opts: ConfettiOptions = {}): void {
  fxState = { ...fxState, confetti: { fire: fxState.confetti.fire + 1, origin: resolve(opts.origin) ?? undefined, count: opts.count } };
  fxEmit();
}

/** Mount once near the app root: renders rewardBurst() and confetti() effects (z --z-fx). */
export function FxHost() {
  const [s, setS] = useState(fxState);
  useEffect(() => {
    fxListeners.add(setS);
    return () => {
      fxListeners.delete(setS);
    };
  }, []);
  const remove = (key: number) => {
    fxState = { ...fxState, bursts: fxState.bursts.filter((b) => b.key !== key) };
    fxEmit();
  };
  return (
    <div class={cx('k-fxhost')}>
      <Confetti fire={s.confetti.fire} origin={s.confetti.origin} count={s.confetti.count} />
      {s.bursts.map(({ key, ...b }, i) => (
        <RewardBurst key={key} {...b} labelOffset={i * 46} onDone={() => remove(key)} />
      ))}
    </div>
  );
}
