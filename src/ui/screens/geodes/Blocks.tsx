/**
 * What the stone has so far, in crystal base-ten blocks, true to scale: a big cube is 1,000, a plate 100, a bar 10,
 * half a bar 5, a little cube 1. Each kind in the colour of its hammer, with what it adds up to under it; the blows the
 * stone already had are the colour of stone. After a few tries the ones that are missing are drawn as ghosts.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fewest, figures } from '../../../core/geodes';
import { cx } from '../../kit';
import { TOOL_LOOK } from './bits';

const STONE = ['#B9A3CC', '#6B5385', '#EDE4F4'] as const;
interface Group { key: string; label: string; look: readonly [string, string, string]; items: { v: number; ghost: boolean }[]; /** Blocks it will have when the stone opens with the fewest blows. */ plan: number[] }
interface Spot { x: number; y: number }

/** Room for one block of `v`, in units. */
const size = (v: number): Spot => (v >= 1000 ? { x: 12.4, y: 12.4 } : v === 100 ? { x: 10, y: 10 } : { x: 1, y: v });
const big = (v: number): boolean => v >= 100;

/** Places the blocks of a group: big ones overlap a little, bars stand side by side, halves two high, cubes in tens. */
function place(vs: readonly number[], u: number, step: number, H: number): { at: Spot[]; w: number } {
  const col = u + Math.max(1.5, u * 0.26), at: Spot[] = [];
  let x = 0, w = 0;
  for (const kind of [...new Set(vs)]) {
    const n = vs.filter(v => v === kind).length, s = size(kind);
    for (let i = 0; i < n; i++) {
      if (big(kind)) { at.push({ x: x + i * step, y: H - s.y * u }); w = x + i * step + s.x * u; }
      else { const high = Math.floor(10 / kind), c = Math.floor(i / high); at.push({ x: x + c * col, y: H - (1 + (i % high)) * s.y * u }); w = x + c * col + u; }
    }
    x = w + col - u + (big(kind) ? 3 : 0);
  }
  return { at, w };
}

const GAP = 13, LABEL = 24;
/** The biggest blocks that fit: `u` px each unit, `step` px between plates. */
function fit(groups: readonly Group[], W: number, H: number): { u: number; step: number } {
  const all = groups.map(g => (g.plan.length > g.items.length ? g.plan : g.items.map(i => i.v)));
  const width = (u: number, step: number): number => groups.reduce((n, g, i) => n + Math.max(place(all[i]!, u, step, H).w, g.label.length * 10), 0) + GAP * (groups.length - 1);
  const top = H / (all.some(l => l.includes(1000)) ? 12.4 : 10);
  for (let u = Math.min(top, 21); u > 2.4; u -= 0.4) for (const k of [10.4, 8, 6, 4.4, 3.2, 2.2]) if (width(u, u * k) <= W) return { u, step: u * k };
  return { u: 2.4, step: 3 };
}

function Block({ v, u, look, ghost, top }: { v: number; u: number; look: readonly [string, string, string]; ghost: boolean; /** Nothing lies over it. */ top: boolean }) {
  const [c, deep, light] = look, s = size(v), w = s.x * u, h = s.y * u, r = Math.min(3.4, u * 0.3);
  if (ghost) return <rect x="1" y="1" width={w - 2} height={h - 2} rx={r} fill={light} fill-opacity="0.55" stroke={c} stroke-width="1.8" stroke-dasharray="4 3" />;
  if (v >= 1000) {
    const d = 2.4 * u, f = 10 * u;
    return (
      <g>
        <path d={`M0 ${d}L${d} 0H${w - r}Q${w} 0 ${w} ${r}V${f}L${f} ${h}Z`} fill={deep} opacity="0.92" /><path d={`M0 ${d}L${d} 0H${w - 1}L${f} ${d}Z`} fill={light} opacity="0.9" />
        <rect y={d} width={f} height={f} rx={r} fill={c} /><path d={`M${r} ${d + 2.4}H${f - r}`} stroke="#fff" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round" />
        <rect x="0.6" y={d + 0.6} width={f - 1.2} height={f - 1.2} rx={r} fill="none" stroke={deep} stroke-opacity="0.45" stroke-width="1.2" />
        {top && <text x={f / 2} y={d + f / 2} text-anchor="middle" dominant-baseline="central" font-size={f * 0.32} font-weight="700" fill="#fff" style="font-family:var(--font-display)">1,000</text>}
      </g>
    );
  }
  const lines: string[] = [];
  if (u >= 4) { for (let i = 1; i < s.y; i++) lines.push(`M1 ${(i * u).toFixed(1)}H${(w - 1).toFixed(1)}`); for (let i = 1; i < s.x; i++) lines.push(`M${(i * u).toFixed(1)} 1V${(h - 1).toFixed(1)}`); }
  return (
    <g>
      <rect width={w} height={h} rx={r} fill={c} />
      {lines.length > 0 && <path d={lines.join('')} stroke={deep} stroke-opacity="0.32" stroke-width="1" />}
      <path d={v === 100 ? `M${u * 0.6} ${h * 0.44}L${w * 0.44} ${u * 0.6}H${w * 0.66}L${u * 0.6} ${h * 0.66}Z` : `M${u * 0.32} ${u * 0.36}V${h - u * 0.4}`} fill={v === 100 ? '#fff' : 'none'} fill-opacity="0.2" stroke="#fff" stroke-opacity={v === 100 ? 0 : 0.62} stroke-width={Math.max(1, u * 0.17)} stroke-linecap="round" />
      <rect x="0.6" y="0.6" width={w - 1.2} height={h - 1.2} rx={r} fill="none" stroke={deep} stroke-opacity={v === 100 ? 0.75 : 0.42} stroke-width="1.2" />
      {v === 100 && <path d={`M1.9 ${h - 3}V${r + 1}Q1.9 1.9 ${r + 1} 1.9H${w - 4}`} stroke="#fff" stroke-opacity="0.7" stroke-width="1.7" stroke-linecap="round" fill="none" />}
    </g>
  );
}

export function Blocks({ target, from, tools, hits, help, falling }: { target: number; from: number; tools: readonly number[]; hits: readonly number[]; help: boolean; falling: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current!, read = (): void => setRoom(r => (r.w === el.clientWidth && r.h === el.clientHeight ? r : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    seen?.observe(el);
    return () => seen?.disconnect();
  }, []);

  const sum = hits.reduce((a, b) => a + b, 0), best = fewest(target - from, tools), missing = help ? fewest(Math.max(0, target - from - sum), tools) : [];
  const groups: Group[] = [];
  if (from) { const l = fewest(from, [100, 10, 1]); groups.push({ key: 'from', label: figures(from), look: STONE, items: l.map(v => ({ v, ghost: false })), plan: l }); }
  for (const t of tools) {
    const n = hits.filter(h => h === t).length, g = missing.filter(h => h === t).length, plan = best.filter(h => h === t);
    if (n + g) groups.push({ key: String(t), label: n ? figures(n * t) : '', look: TOOL_LOOK[t]!, items: Array.from({ length: n + g }, (_, i) => ({ v: t, ghost: i >= n })), plan });
  }
  const H = Math.max(0, room.h - LABEL - 6), { u, step } = fit(groups.length ? groups : [], Math.max(60, room.w - 20), H);
  const laid = groups.map(g => { const p = place(g.items.map(i => i.v), u, step, H); return { g, ...p, full: Math.max(p.w, g.label.length * 10) }; });
  let x = (room.w - laid.reduce((n, l) => n + l.full, 0) - GAP * (laid.length - 1)) / 2;
  return (
    <div class={cx('s-geodes__blocks', falling && 'is-falling')} ref={box} role="img" aria-label={`Llevas ${from + sum}`}>
      {room.h > 0 && (
        <svg width={room.w} height={room.h} aria-hidden="true">
          {laid.map(({ g, at, w, full }) => {
            const x0 = x + (full - w) / 2, mid = x + full / 2; x += full + GAP;
            return (
              <g key={g.key}>
                {g.items.map((it, i) => (
                  <g key={`${i}${it.ghost ? 'g' : ''}`} class="s-geodes__put" style={{ transform: `translate(${(x0 + at[i]!.x).toFixed(1)}px, ${(at[i]!.y + 5).toFixed(1)}px)` }}>
                    <g class={it.ghost ? 's-geodes__ghost' : 's-geodes__block'} style={{ '--r': `${((i * 37) % 50) - 25}deg`, '--d': `${(i * 23) % 120}ms` }}><Block v={it.v} u={u} look={g.look} ghost={it.ghost} top={i === g.items.length - 1} /></g>
                  </g>
                ))}
                {g.label && <text class="s-geodes__label" x={mid} y={H + 5 + LABEL - 5} text-anchor="middle" fill={g.look[1]}>{g.label}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
