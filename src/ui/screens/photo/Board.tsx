/**
 * The stickers on the photo while it is being decorated. One finger moves the one it touches, two fingers turn it and
 * make it bigger, the round handle does both with one finger, and the ✕ takes it off. A touch on the photo itself lets go.
 */
import { useRef } from 'preact/hooks';
import { Icon, cx } from '../../kit';
import { artNow } from './art';
import type { Placed } from './compose';
import { ArtPic } from './parts';

export const LEAST = 90, MOST = 940;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

type Grab =
  | { kind: 'move'; n: number; id: number; dx: number; dy: number; moved: boolean }
  | { kind: 'pinch'; n: number; d: number; a: number; w: number; turn: number; cx: number; cy: number; x: number; y: number }
  | { kind: 'handle'; n: number; id: number; d: number; a: number; w: number; turn: number };

export function Board({ size, stickers, sel, onSelect, onChange, onOff, onSound }: {
  /** How wide the photo is on the page (px). */
  size: number; stickers: readonly Placed[]; sel: number | null; onSelect: (n: number | null) => void; onChange: (s: Placed) => void; onOff: (n: number) => void; onSound: (what: 'drag' | 'drop') => void;
}) {
  const root = useRef<HTMLDivElement>(null), fingers = useRef(new Map<number, { x: number; y: number }>()), grab = useRef<Grab | null>(null);
  const at = (e: PointerEvent): { x: number; y: number } => { const r = root.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 1000, y: ((e.clientY - r.top) / r.height) * 1000 }; };
  const find = (n: number | null): Placed | undefined => stickers.find(s => s.n === n);
  const two = (): { d: number; a: number; cx: number; cy: number } => { const [p, q] = [...fingers.current.values()] as [{ x: number; y: number }, { x: number; y: number }]; return { d: Math.hypot(q.x - p.x, q.y - p.y) || 1, a: Math.atan2(q.y - p.y, q.x - p.x), cx: (p.x + q.x) / 2, cy: (p.y + q.y) / 2 }; };

  const down = (e: PointerEvent): void => {
    const p = at(e), el = e.target as HTMLElement, handle = el.closest('[data-handle]'), on = el.closest<HTMLElement>('[data-n]');
    if (el.closest('[data-off]')) return;
    e.preventDefault();
    fingers.current.set(e.pointerId, p);
    try { root.current!.setPointerCapture(e.pointerId); } catch { /* it already left */ }
    if (fingers.current.size === 2) { // the second finger: whichever is held, or the chosen one
      const s = find(grab.current?.n ?? sel); if (!s) return;
      const t = two(); grab.current = { kind: 'pinch', n: s.n, d: t.d, a: t.a, w: s.w, turn: s.turn, cx: t.cx, cy: t.cy, x: s.x, y: s.y };
      return;
    }
    if (fingers.current.size > 2) return;
    if (handle) { const s = find(sel); if (s) grab.current = { kind: 'handle', n: s.n, id: e.pointerId, d: Math.hypot(p.x - s.x, p.y - s.y) || 1, a: Math.atan2(p.y - s.y, p.x - s.x), w: s.w, turn: s.turn }; return; }
    const s = on ? find(Number(on.dataset.n)) : undefined;
    if (!s) { grab.current = null; onSelect(null); return; }
    onSelect(s.n); grab.current = { kind: 'move', n: s.n, id: e.pointerId, dx: s.x - p.x, dy: s.y - p.y, moved: false };
  };
  const move = (e: PointerEvent): void => {
    const g = grab.current; if (!fingers.current.has(e.pointerId)) return;
    const p = at(e); fingers.current.set(e.pointerId, p);
    const s = g && find(g.n); if (!g || !s) return;
    if (g.kind === 'move' && g.id === e.pointerId) {
      if (!g.moved) { if (Math.hypot(p.x + g.dx - s.x, p.y + g.dy - s.y) < 7) return; g.moved = true; onSound('drag'); }
      onChange({ ...s, x: clamp(p.x + g.dx, 0, 1000), y: clamp(p.y + g.dy, 0, 1000) });
    } else if (g.kind === 'handle' && g.id === e.pointerId) {
      const d = Math.hypot(p.x - s.x, p.y - s.y), a = Math.atan2(p.y - s.y, p.x - s.x);
      onChange({ ...s, w: clamp((g.w * d) / g.d, LEAST, MOST), turn: straight(g.turn + a - g.a) });
    } else if (g.kind === 'pinch' && fingers.current.size >= 2) {
      const t = two(); onChange({ ...s, w: clamp((g.w * t.d) / g.d, LEAST, MOST), turn: straight(g.turn + t.a - g.a), x: clamp(g.x + t.cx - g.cx, 0, 1000), y: clamp(g.y + t.cy - g.cy, 0, 1000) });
    }
  };
  const up = (e: PointerEvent): void => {
    if (!fingers.current.delete(e.pointerId)) return;
    const g = grab.current; if (!g) return;
    if (g.kind === 'pinch') { // the finger that stays goes on moving it
      const [id, p] = [...fingers.current.entries()][0] ?? [], s = find(g.n);
      grab.current = id !== undefined && p && s ? { kind: 'move', n: g.n, id, dx: s.x - p.x, dy: s.y - p.y, moved: true } : null;
      return;
    }
    if (g.kind !== 'move' || g.moved) onSound('drop');
    grab.current = null;
  };

  const chosen = find(sel);
  return (
    <div class="ph-board" ref={root} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {stickers.map(s => (
        <span key={s.n} data-n={s.n} class={cx('ph-stk', s.n === sel && 'is-on')} style={{ left: `${s.x / 10}%`, top: `${s.y / 10}%`, width: `${s.w / 10}%`, transform: `translate(-50%, -50%) rotate(${s.turn}rad)` }}>
          <span class="ph-stk__in"><ArtPic k={s.key} now /></span>
        </span>
      ))}
      {chosen && <Tools s={chosen} size={size} onOff={() => onOff(chosen.n)} />}
    </div>
  );
}

/** Nearly straight is straight. */
function straight(turn: number): number { const q = Math.PI / 2, k = Math.round(turn / q) * q; return Math.abs(turn - k) < 0.07 ? k : turn; }

/** The dashed line round the chosen one, its ✕ and its handle (whole buttons for a finger, whatever its size). */
function Tools({ s, size, onOff }: { s: Placed; size: number; onOff: () => void }) {
  const art = artNow(s.key, true), tall = art ? art.height / art.width : 1, k = size / 1000, w = s.w * k + 14, h = s.w * tall * k + 14, c = Math.cos(s.turn), n = Math.sin(s.turn);
  // a corner stays inside the photo: whoever sticks something at the edge can still take hold of it
  const corner = (sx: number, sy: number): { left: string; top: string } => {
    const x = s.x * k + (sx * w * c) / 2 - (sy * h * n) / 2, y = s.y * k + (sx * w * n) / 2 + (sy * h * c) / 2;
    return { left: `${clamp(x, 22, size - 22)}px`, top: `${clamp(y, 22, size - 22)}px` };
  };
  return (
    <>
      <i class="ph-line" style={{ left: `${s.x / 10}%`, top: `${s.y / 10}%`, width: `${w}px`, height: `${h}px`, transform: `translate(-50%, -50%) rotate(${s.turn}rad)` }} />
      <button type="button" class="ph-knob is-off" data-off="" style={corner(-1, -1)} aria-label="Quitar la estampa" onClick={onOff}><Icon name="close" size={22} mono /></button>
      <span class="ph-knob is-turn" data-handle="" style={corner(1, 1)} aria-hidden="true"><Icon name="refresh" size={24} mono /></span>
    </>
  );
}
