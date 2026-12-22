/**
 * The twelve gems, drawn: the same cuts and colours as those of the world (src/engine/kit/cut.ts), seen from above.
 * A gem that is not found yet is its soft silhouette with a "?".
 */
import type { JSX } from 'preact';
import type { GemId } from '../../../core/geodes';
import { GEM_WORDS } from '../../../data/gems';
import { cx } from '../../kit';

type P = readonly [number, number];
type Outline = (a: number) => P;
const TAU = Math.PI * 2;
const hex = (c: string): number[] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number): string => { const A = hex(a), B = hex(b), t = Math.min(1, Math.max(0, k)); return `#${A.map((v, i) => Math.round(v + (B[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const pts = (l: readonly P[]): string => l.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const path = (l: readonly P[]): string => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
/** How much light a face gets that looks towards `a` (the light comes from up and to the left). */
const lit = (a: number): number => 0.5 + 0.5 * Math.cos(a + (TAU * 3) / 8);

export const oval = (rx: number, ry: number): Outline => a => [Math.cos(a) * rx, Math.sin(a) * ry];
const cushion = (r: number, e: number): Outline => a => { const c = Math.cos(a), s = Math.sin(a), k = r / (Math.abs(c) ** e + Math.abs(s) ** e) ** (1 / e); return [c * k, s * k]; };
const pear: Outline = a => { const t = a + Math.PI / 2, y = -Math.cos(t), k = Math.max(0, -y) ** 1.7; return [Math.sin(t) * 38 * (1 - k * 0.72), -9 - y * 37 + k * 9]; };
const heart: Outline = a => { const t = a + Math.PI / 2, s = Math.sin(t); return [s * s * s * 44, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 2.72 - 3]; };

interface Tint { lo: string; hi: string; flat?: string }

/** A brilliant cut: a table in the middle, a ring of stars and kites round it, and the far side of the stone glinting through. */
export function brilliant(out: Outline, n: number, t: Tint, o: { table?: number; mid?: number; turn?: number; c?: P } = {}): JSX.Element {
  const { table = 0.52, mid = 0.79, turn = 0, c = [0, 0] } = o, at = (i: number, k: number): P => { const [x, y] = out(turn + (i / n) * TAU); return [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]; };
  if (t.flat) return <path d={path(Array.from({ length: 72 }, (_, i) => out((i / 72) * TAU)))} fill={t.flat} />;
  const face = (key: string, l: P[], k: number): JSX.Element => { const f = mix(t.lo, t.hi, k); return <polygon key={key} points={pts(l)} fill={f} stroke={f} stroke-width="0.7" stroke-linejoin="round" />; };
  const els: JSX.Element[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + 0.5) / n) * TAU, b = turn + (i / n) * TAU;
    els.push(face(`g${i}`, [at(i, 1), at(i + 1, 1), at(i + 0.5, mid)], 0.08 + 0.62 * lit(a) + (i % 2 ? 0.1 : -0.04)));
    els.push(face(`k${i}`, [at(i, 1), at(i + 0.5, mid), at(i, table), at(i - 0.5, mid)], 0.24 + 0.72 * lit(b) + (i % 3 ? 0 : 0.14)));
    els.push(face(`s${i}`, [at(i, table), at(i + 1, table), at(i + 0.5, mid)], 0.42 + 0.56 * lit(a) + (i % 2 ? 0.16 : -0.1)));
    // (the back of the stone, upside down: its light is on the other side)
    els.push(face(`p${i}`, [c as P, at(i, table), at(i + 1, table)], 0.36 + 0.5 * lit(a + Math.PI) + (i % 2 ? 0.2 : -0.16)));
  }
  return <>{els}<path d={path(Array.from({ length: n }, (_, i) => at(i, table)))} fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="0.9" /></>;
}

/** A cut in steps, one frame inside another. */
function steps(l: readonly P[], t: Tint): JSX.Element {
  if (t.flat) return <path d={path(l)} fill={t.flat} />;
  const at = (i: number, k: number): P => { const [x, y] = l[(i + l.length) % l.length]!; return [x * k, y * k]; }, rings = [1, 0.84, 0.68, 0.52], els: JSX.Element[] = [];
  rings.slice(0, 3).forEach((k, r) => l.forEach((_, i) => {
    const m = at(i + 0, 1), q = at(i + 1, 1), a = Math.atan2((m[1] + q[1]) / 2, (m[0] + q[0]) / 2), f = mix(t.lo, t.hi, 0.06 + r * 0.12 + 0.74 * lit(a) + (r % 2 ? 0.1 : 0));
    els.push(<polygon key={`${r}.${i}`} points={pts([at(i, k), at(i + 1, k), at(i + 1, rings[r + 1]!), at(i, rings[r + 1]!)])} fill={f} stroke={f} stroke-width="0.6" />);
  }));
  const top = l.map((_, i) => at(i, 0.52)), w = Math.abs(top[0]![0]), h = Math.max(...top.map(p => p[1]));
  return <>{els}<path d={path(top)} fill={mix(t.lo, t.hi, 0.62)} /><path d={`M${-w} ${h * 0.55}L${w * 0.7} ${-h}L${w} ${-h * 0.7}L${-w * 0.3} ${h}Z`} fill={mix(t.lo, t.hi, 1)} opacity="0.75" /><path d={path(top)} fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1" /></>;
}

/** Crystals that grew together: [x, foot, height, half width, lean in degrees]. */
function cluster(t: Tint): JSX.Element {
  const list = [[-19, 33, 52, 8.5, -21], [20, 33, 46, 8, 23], [-8, 36, 66, 9.5, -8], [10, 35, 60, 9, 9], [1, 40, 82, 12, 0]] as const;
  return <>{list.map(([x, y, h, w, r], i) => {
    const s = -h + w * 1.35, c = (k: number): string => t.flat ?? mix(t.lo, t.hi, k), b = (k: number): string => t.flat ?? mix(mix(t.lo, t.hi, k), t.lo, 0.42);
    return (
      <g key={i} transform={`translate(${x} ${y}) rotate(${r})`} stroke={t.flat} stroke-width={t.flat && 1}>
        <polygon points={`${-w},0 ${-w},${s} ${-w * 0.3},${s + w * 0.42} ${-w * 0.3},3`} fill={c(0.82)} />
        <polygon points={`${-w * 0.3},3 ${-w * 0.3},${s + w * 0.42} ${w * 0.55},${s + w * 0.3} ${w * 0.55},2`} fill={c(0.46)} />
        <polygon points={`${w * 0.55},2 ${w * 0.55},${s + w * 0.3} ${w},${s} ${w},0`} fill={b(0.1)} />
        <polygon points={`${-w},${s} ${-w * 0.1},${-h} ${-w * 0.3},${s + w * 0.42}`} fill={c(1.0)} />
        <polygon points={`${-w * 0.3},${s + w * 0.42} ${-w * 0.1},${-h} ${w * 0.55},${s + w * 0.3}`} fill={c(0.72)} />
        <polygon points={`${w * 0.55},${s + w * 0.3} ${-w * 0.1},${-h} ${w},${s}`} fill={c(0.26)} />
        {!t.flat && <path d={`M${-w * 0.72} -4L${-w * 0.72} ${s + 5}`} stroke="#fff" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round" />}
      </g>
    );
  })}
    <path d="M-32 34C-27 27 -15 30 -8 32C0 28 9 30 14 31C23 27 31 30 32 36C32 44 14 46 0 46S-34 43 -32 34Z" fill={t.flat ?? mix('#6A5A86', t.hi, 0.42)} />
    {!t.flat && <path d="M-28 36C-20 31 -11 35 -6 36M4 36C12 32 22 33 28 36" stroke="#fff" stroke-opacity="0.4" stroke-width="2" fill="none" stroke-linecap="round" />}
  </>;
}

let count = 0;
/** A soft round shape filled from light to dark. */
function Glow({ id, d, stops, evenodd }: { id: string; d: string; stops: readonly (readonly [number, string])[]; evenodd?: boolean }) {
  return <><defs><radialGradient id={id} cx="0.36" cy="0.28" r="0.86">{stops.map(([o, c]) => <stop key={o} offset={o} stop-color={c} />)}</radialGradient></defs><path d={d} fill={`url(#${id})`} fill-rule={evenodd ? 'evenodd' : undefined} /></>;
}

const DROP = 'M0 -46C9 -29 31 -13 31 13A31 31 0 0 1 -31 13C-31 -13 -9 -29 0 -46Z';
const DOME = 'M-41 0A41 35 0 1 1 41 0A41 35 0 1 1 -41 0Z';
const MOON = 'M22 -37A43 43 0 1 0 22 37C28 34 27 29 20 31.5A31.5 31.5 0 0 1 20 -31.5C27 -29 28 -34 22 -37Z';
const RING = 'M-42 0A42 42 0 1 1 42 0A42 42 0 1 1 -42 0ZM-15 0A15 15 0 1 0 15 0A15 15 0 1 0 -15 0Z';

function body(id: GemId, t: Tint, uid: string): JSX.Element {
  const { lo, hi, flat } = t;
  switch (id) {
    case 'ruby': return brilliant(cushion(42, 3.2), 16, t);
    case 'sapphire': return brilliant(oval(46, 36), 14, t);
    case 'diamond': return brilliant(oval(43, 43), 16, { ...t, lo: mix(lo, '#6FB9E8', 0.45) }, { table: 0.56 });
    case 'topaz': return brilliant(pear, 16, t, { c: [0, -9] });
    case 'rose_quartz': return brilliant(heart, 22, t, { table: 0.6, mid: 0.83, c: [0, -2] });
    case 'emerald': return steps([[-22, -44], [22, -44], [34, -32], [34, 32], [22, 44], [-22, 44], [-34, 32], [-34, -32]], t);
    case 'amethyst': return cluster(t);
    case 'amber': return flat ? <path d={DROP} fill={flat} /> : (
      <>
        <Glow id={uid} d={DROP} stops={[[0, '#FFF0B8'], [0.45, hi], [1, lo]]} />
        <g stroke="#8A4B12" stroke-linecap="round" fill="none" opacity="0.82"><path d="M4 30C1 18 1 8 5 -8" stroke-width="2.4" />{[24, 16, 8, 0].map((y, i) => <g key={y} stroke-width={3.4 - i * 0.4}><path d={`M3 ${y}q${-11 + i * 1.8} -1 ${-14 + i * 2} -8`} /><path d={`M3 ${y - 3}q${11 - i * 1.8} -1 ${14 - i * 2} -8`} /></g>)}</g>
        <path d="M-20 3C-19 -7 -13 -14 -8 -20" stroke="#fff" stroke-opacity="0.8" stroke-width="5" stroke-linecap="round" fill="none" />
        <path d="M22 26A28 28 0 0 1 6 39" stroke="#FFE7A6" stroke-opacity="0.8" stroke-width="4" stroke-linecap="round" fill="none" />
      </>
    );
    case 'turquoise': case 'opal': return flat ? <ellipse rx="46" ry="40" fill={flat} /> : (
      <>
        <ellipse rx="46" ry="40" fill="#D99A2B" /><ellipse rx="45" ry="38.6" cy="-1" fill="#FFE08A" /><ellipse rx="41.6" ry="35.6" fill="#C98A26" />
        <Glow id={uid} d={DOME} stops={id === 'opal' ? [[0, '#FFFFFF'], [0.6, '#F6ECFF'], [1, lo]] : [[0, '#B4FBF3'], [0.5, hi], [1, lo]]} />
        {id === 'turquoise'
          ? <g stroke="#8C6338" stroke-opacity="0.72" fill="none" stroke-linecap="round"><path d="M-37 8C-24 2 -22 17 -8 12S6 -8 20 -4S34 -14 37 -12" stroke-width="2.6" /><path d="M-8 12C-6 22 4 24 6 33M20 -4C18 -14 8 -18 9 -32M-24 7C-26 -4 -17 -12 -20 -24" stroke-width="1.8" /></g>
          : <g>{([['#FF9FC4', -16, 10, 12, 8, 20], ['#8FE3C4', 4, 17, 13, 7, -14], ['#8FC4FF', 20, 2, 9, 14, 24], ['#FFD27A', -2, -8, 13, 7, -24], ['#C7A2FF', -24, -8, 8, 10, 10], ['#FFA98A', 16, -18, 10, 6, 18]] as const).map(([c, x, y, a, b, r]) => <ellipse key={c} cx={x} cy={y} rx={a} ry={b} transform={`rotate(${r} ${x} ${y})`} fill={c} opacity="0.62" style="filter:blur(1.6px)" />)}</g>}
        <ellipse cx="-14" cy="-19" rx="14" ry="6.4" transform="rotate(-24 -14 -19)" fill="#fff" opacity="0.78" />
      </>
    );
    case 'jade': return flat ? <path d={RING} fill={flat} fill-rule="evenodd" /> : (
      <>
        <Glow id={uid} d={RING} evenodd stops={[[0, '#E6FFEC'], [0.5, hi], [1, lo]]} />
        <circle r="28.5" fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="7" /><circle r="15.6" fill="none" stroke={mix(lo, '#1C6B45', 0.4)} stroke-opacity="0.5" stroke-width="1.6" />
        <g fill="#F1FFF3" stroke={mix(lo, hi, 0.3)} stroke-width="1"><path d="M0 24C-3 33 -13 35 -20 30C-15 23 -7 21 0 24Z" /><path d="M0 24C3 33 13 35 20 30C15 23 7 21 0 24Z" /></g>
        <path d="M-32 -8A33 33 0 0 1 -9 -32" stroke="#fff" stroke-opacity="0.85" stroke-width="5" stroke-linecap="round" fill="none" />
      </>
    );
    case 'moonstone': return <g transform="translate(6 0)">{flat ? <path d={MOON} fill={flat} /> : (
      <>
        <Glow id={uid} d={MOON} stops={[[0, '#FFFFFF'], [0.55, '#EAF1FF'], [1, '#8FA9F0']]} />
        <path d="M-22 -14C-28 2 -20 20 -4 29" stroke="#7FA9FF" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round" fill="none" style="filter:blur(2px)" />
        <path d="M-31 -6C-30 -19 -22 -30 -10 -35" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" />
      </>
    )}</g>;
  }
}

/** Where the light catches: a place of each gem. */
const SHINE: Partial<Record<GemId, P>> = { amethyst: [-3, -31], topaz: [-15, -26], moonstone: [-17, -28], jade: [-24, -25], rose_quartz: [-21, -20], emerald: [-17, -29] };

export function GemPic({ id, size, missing, class: cls }: { id: GemId; size?: number; missing?: boolean; class?: string }) {
  const [lo, hi] = GEM_WORDS[id].look, uid = `gem${count = (count + 1) % 1e6}`, [x, y] = SHINE[id] ?? [-19, -19];
  return (
    <svg class={cx('gem', missing && 'is-missing', cls)} viewBox="-52 -52 104 104" width={size} height={size} aria-hidden="true" data-gem={id}>
      {body(id, missing ? { lo, hi, flat: '#DCD2EC' } : { lo, hi }, uid)}
      {missing
        ? <text x={id === 'moonstone' ? -20 : 0} y={id === 'jade' ? 0 : 3} text-anchor="middle" dominant-baseline="central" font-size={id === 'jade' ? 46 : 38} font-weight="700" fill="#fff" stroke="#B9A8D3" stroke-width="5" paint-order="stroke" style="font-family:var(--font-display)">?</text>
        : <path class="gem__shine" d={`M${x} ${y - 13}Q${x + 1.6} ${y - 1.6} ${x + 13} ${y}Q${x + 1.6} ${y + 1.6} ${x} ${y + 13}Q${x - 1.6} ${y + 1.6} ${x - 13} ${y}Q${x - 1.6} ${y - 1.6} ${x} ${y - 13}Z`} fill="#fff" style={{ transformOrigin: `${x}px ${y}px` }} />}
    </svg>
  );
}
