/** A drawing of the sky as it bursts there: the same points of light (src/data/fireShapes.ts), small. `null` = a surprise. */
import { firePoints, type FirePoint } from '../../../data/fireShapes';
import type { FireShape } from '../../../data/schema';
import { cx } from '../../kit';

/** A question mark in lights of every colour. */
const SURPRISE: FirePoint[] = (() => {
  const tones = ['#FF7DB8', '#FFC08A', '#FFD35C', '#7DF5B4', '#74CBFF', '#B99BFF'];
  const at: [number, number][] = [
    ...Array.from({ length: 8 }, (_, i): [number, number] => { const a = Math.PI * (1.05 - (i / 7) * 1.36); return [Math.cos(a) * 0.56, 0.42 + Math.sin(a) * 0.54]; }),
    [0.13, -0.16], [0.02, -0.42], [0.02, -0.92],
  ];
  const sparks: [number, number][] = [[-0.86, -0.3], [0.92, -0.12], [-1, 0.86], [1, 0.8], [0.72, -0.78]];
  return [...at, ...sparks].map(([x, y], i) => ({ x, y, c: tones[i % tones.length]! }));
})();

/** One path of dots for each colour: a drawing is a handful of nodes, however many lights it has. */
const drawn = new Map<string, { c: string; d: string }[]>();
function dots(shape: FireShape | null): { c: string; d: string }[] {
  const key = shape ?? '?', had = drawn.get(key);
  if (had) return had;
  const by = new Map<string, string>();
  for (const p of shape ? firePoints(shape, 0.135) : SURPRISE) by.set(p.c, `${by.get(p.c) ?? ''}M${p.x.toFixed(3)} ${(-p.y).toFixed(3)}h.001`);
  const out = [...by].map(([c, d]) => ({ c, d }));
  drawn.set(key, out);
  return out;
}

export function FireArt({ shape, size, bare }: { shape: FireShape | null; size?: number; /** Without its disc of night. */ bare?: boolean }) {
  const list = dots(shape), big = shape === null ? 0.2 : 0.088;
  return (
    <svg class={cx('s-uvas__fire', bare && 'is-bare')} viewBox={bare ? '-1.2 -1.2 2.4 2.4' : '-1.55 -1.55 3.1 3.1'} width={size} height={size} fill="none" stroke-linecap="round" aria-hidden="true">
      {!bare && <circle r="1.52" class="s-uvas__disc" />}
      <g opacity="0.3" stroke-width={big * 2.4}>{list.map(p => <path key={p.c} d={p.d} stroke={p.c} />)}</g>
      <g stroke-width={big}>{list.map(p => <path key={p.c} d={p.d} stroke={p.c} />)}</g>
    </svg>
  );
}
