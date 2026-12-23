/** The camera of Modo foto: its body with the window, the row of tiles, the tabs, and the pictures inside the tiles. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ThumbRequest, ViewInsets } from '../../../engine/api';
import { useApp, useThumb } from '../../app/context';
import { Icon, cx, uiSound, type IconName, type Tone } from '../../kit';
import { artOf, type ArtKey } from './art';

/** The controls stand beside the window instead of under it. Same query in Photo.css. */
export const beside = (w: number, h: number): boolean => w >= h * 0.9;
/** What the controls take when they are under the window, and beside it. Same numbers in Photo.css (`--under`, `--beside`). */
const UNDER = 420, BESIDE = 420;

/** Until the first measure: roughly where the window is. */
export function photoInsets(w: number, h: number): Partial<ViewInsets> {
  if (beside(w, h)) { const s = Math.min(h - 24, w - BESIDE); return { left: 12, right: w - 12 - s, top: (h - s) / 2, bottom: (h - s) / 2 }; }
  const s = Math.min(w - 20, h - UNDER); return { left: (w - s) / 2, right: (w - s) / 2, top: 64, bottom: h - 64 - s };
}

/** The window of the camera on the page (CSS px), and the page. */
export interface Win { x: number; y: number; size: number; w: number; h: number; /** Where the row of the shutter is: the body's rainbow goes behind it. */ bow: number }

/** Measures the window's place, and tells the world to frame everybody in it. */
export function useWin(ref: { current: HTMLElement | null }): Win | null {
  const app = useApp();
  const [win, setWin] = useState<Win | null>(null);
  useLayoutEffect(() => {
    const measure = (): void => {
      const r = ref.current?.getBoundingClientRect(); if (!r?.width) return;
      const size = Math.floor(Math.min(r.width, r.height)), w = window.innerWidth, h = window.innerHeight, foot = ref.current?.parentElement?.querySelector('.ph-foot')?.getBoundingClientRect();
      const n: Win = { x: Math.round(r.left), y: Math.round(r.top), size, w, h, bow: foot?.height ? Math.round(foot.top + foot.height / 2) : h - 54 };
      setWin(o => (o && (Object.keys(n) as (keyof Win)[]).every(k => o[k] === n[k]) ? o : n));
      const cover = { left: n.x, top: n.y, right: n.w - n.x - size, bottom: n.h - n.y - size };
      if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(cover)) app.ui.set({ cover });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (ref.current) { ro?.observe(ref.current); if (ref.current.parentElement) ro?.observe(ref.current.parentElement); }
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  useEffect(() => () => { if (app.ui.get().cover) app.ui.set({ cover: null }); }, []);
  return win;
}

const box = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - r * 2)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - r * 2)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const STRIPES = ['#ff9cb6', '#ffc592', '#ffe48c', '#a8e3b0', '#9bd5f5', '#cbb6f7'];

/** The camera's body: everything but the window. Its paint takes the touches; through the hole they reach the island. */
export function Body({ win }: { win: Win }) {
  const { x, y, size: s, w, h } = win, R = 26, side = beside(w, h), ring = (d: number): string => box(x - d, y - d, s + d * 2, s + d * 2, R + d);
  // the rainbow goes behind the shutter, from the window's edge when the controls are beside it
  const from = side ? x + s : 0, t = 7, len = STRIPES.length * t;
  return (
    <svg class="ph-body" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id="ph-case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6" /><stop offset="0.5" stop-color="#fff3de" /><stop offset="1" stop-color="#ffe3d0" /></linearGradient>
        <linearGradient id="ph-ring" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a5ee" /><stop offset="1" stop-color="#8e79d6" /></linearGradient>
        <clipPath id="ph-solid"><path d={`M0 0H${w}V${h}H0Z${ring(9)}`} clip-rule="evenodd" /></clipPath>
      </defs>
      <path class="ph-body__case" d={`M0 0H${w}V${h}H0Z${ring(0)}`} fill="url(#ph-case)" fill-rule="evenodd" />
      <g clip-path="url(#ph-solid)" class="ph-body__bow">
        {STRIPES.map((k, i) => <rect key={k} x={from} y={win.bow - len / 2 + i * t} width={w - from} height={t + 0.6} fill={k} />)}
      </g>
      <path d={ring(9) + ring(0)} fill="url(#ph-ring)" fill-rule="evenodd" />
      <path d={ring(9)} fill="none" stroke="#fffdf8" stroke-width="3.5" />
      <path d={ring(1)} fill="none" stroke="rgb(74 48 122 / 0.34)" stroke-width="3" />
    </svg>
  );
}

// ───────────── tabs and tiles ─────────────

export interface PhotoTab<T extends string> { id: T; label: string; icon: IconName; tone: Tone }

export function PhotoTabs<T extends string>({ items, value, onChange, label }: { items: readonly PhotoTab<T>[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div class="ph-tabs" role="tablist" aria-label={label}>
      {items.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === value} class={cx('ph-tab', `tone-${t.tone}`, t.id === value && 'is-on')} onClick={() => { if (t.id !== value) { uiSound('tap'); onChange(t.id); } }}>
          <Icon name={t.icon} size={28} /><span>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

/** A row of tiles (a grid beside the window on a tablet). The chosen one is brought into sight when the row appears. */
export function Strip({ label, children, k, words }: { label: string; children: ComponentChildren; k: string; words?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current, on = root?.querySelector<HTMLElement>('.is-on'); if (!root) return;
    root.scrollLeft = 0; root.scrollTop = 0;
    if (!on) return;
    const b = root.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.right > b.right) root.scrollLeft = r.left - b.left - (b.width - r.width) / 2;
    if (r.bottom > b.bottom) root.scrollTop = r.top - b.top - (b.height - r.height) / 2;
  }, [k]);
  // the wheel of a mouse moves a row that only goes sideways
  const wheel = (e: WheelEvent): void => { const el = ref.current; if (el && el.scrollWidth > el.clientWidth + 2 && !e.deltaX) el.scrollLeft += e.deltaY; };
  return <div class={cx('ph-strip u-no-scrollbar', words && 'is-words')} ref={ref} role="group" aria-label={label} onWheel={wheel}>{children}</div>;
}

export function Tile({ name, on, onClick, children, badge, off, label, wide }: {
  name: string | null; on?: boolean; onClick: () => void; children: ComponentChildren; badge?: ComponentChildren; /** Not theirs yet. */ off?: boolean; label?: string; wide?: boolean;
}) {
  return (
    <button type="button" class={cx('ph-tile', on && 'is-on', off && 'is-off', wide && 'is-wide')} aria-pressed={on ?? undefined} aria-label={label ?? name ?? undefined} onClick={onClick}>
      <span class="ph-tile__pic">{children}</span>
      {name && <span class="ph-tile__name">{name}</span>}
      {badge && <span class="ph-tile__badge">{badge}</span>}
    </button>
  );
}

/** A small picture drawn by the world. */
export function Pic({ req, round }: { req: ThumbRequest; round?: boolean }) {
  const src = useThumb(req);
  return src ? <img class={cx('ph-pic', round && 'is-round')} src={src} alt="" draggable={false} /> : <i class="ph-wait" />;
}

/** A sticker, drawn once it comes into sight: there are more than a hundred. */
export function ArtPic({ k, now }: { k: ArtKey; /** Do not wait to be seen. */ now?: boolean }) {
  const app = useApp(), ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'wait' | 'ok' | 'none'>('wait');
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let live = true;
    const draw = (): void => { void artOf(app.world, k, true).then(a => { if (!live) return; if (!a) { setState('none'); return; } el.width = a.width; el.height = a.height; el.getContext('2d')!.drawImage(a, 0, 0); setState('ok'); }); };
    if (now || typeof IntersectionObserver === 'undefined') { draw(); return () => { live = false; }; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); draw(); } }, { root: el.closest('.ph-strip'), rootMargin: '160px' });
    io.observe(el);
    return () => { live = false; io.disconnect(); };
  }, [k]);
  return <canvas ref={ref} class={cx('ph-art', state !== 'ok' && 'is-wait')} width={2} height={2} aria-hidden="true" />;
}
