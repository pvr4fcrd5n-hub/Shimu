/** La Rosca de Reyes: its drawings. The ring in equal parts is exact: it is what the child reads the fraction from. */
import { useId } from 'preact/hooks';
import type { RoscaTop } from '../../../data/schema';
import { cx } from '../../kit';

const TAU = Math.PI * 2, IN = 19, OUT = 45;
const at = (k: number, r: number): [number, number] => [Math.sin(k * TAU) * r, -Math.cos(k * TAU) * r];
const xy = (k: number, r: number): string => at(k, r).map(v => v.toFixed(2)).join(' ');
/** A piece of the ring from `a` to `b` (shares of the way round, from the top, clockwise). */
export function arc(a: number, b: number, r0 = IN, r1 = OUT): string {
  if (b - a > 0.999) return `M0 ${-r1}A${r1} ${r1} 0 1 1 -0.01 ${-r1}ZM0 ${-r0}A${r0} ${r0} 0 1 0 0.01 ${-r0}Z`;
  const big = b - a > 0.5 ? 1 : 0;
  return `M${xy(a, r1)}A${r1} ${r1} 0 ${big} 1 ${xy(b, r1)}L${xy(b, r0)}A${r0} ${r0} 0 ${big} 0 ${xy(a, r0)}Z`;
}

const Crust = ({ id }: { id: string }) => (
  <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="46">
    <stop offset="0.38" stop-color="#dd9348" /><stop offset="0.56" stop-color="#f8cd82" /><stop offset="0.74" stop-color="#f7c26d" /><stop offset="1" stop-color="#d88a43" />
  </radialGradient>
);

/** The ring in `n` equal parts; the first `on` of them in colour. */
export function RingParts({ n, on = 1, class: cls }: { n: number; on?: number; class?: string }) {
  const id = useId();
  return (
    <svg class={cx('s-reyes__ring', cls)} viewBox="-50 -50 100 100" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9cc0" /><stop offset="1" stop-color="#e86a9e" /></linearGradient></defs>
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = at((i + 0.5) / n, 2.2);
        return <path key={i} d={arc(i / n, (i + 1) / n, IN + 1, OUT - 1.5)} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} class={i < on ? 'is-on' : 'is-off'} fill={i < on ? `url(#${id})` : undefined} />;
      })}
    </svg>
  );
}

/** What a wrong cut would leave: the two pieces of `a` and `b` marks, with their numbers; the rest of the ring is pale. */
export function Uneven({ from, a, b, of }: { from: number; a: number; b: number; of: number }) {
  const piece = (k0: number, k1: number, n: number, tone: string) => {
    const mid = (k0 + k1) / 2 / of, [x, y] = at(mid, 31), [sx, sy] = at(mid, 1.6);
    return <g class={tone} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}><path d={arc(k0 / of, k1 / of, 13, OUT + 1)} /><text x={x.toFixed(1)} y={(y + 9).toFixed(1)} text-anchor="middle">{n}</text></g>;
  };
  return (
    <svg class="s-reyes__uneven" viewBox="-50 -50 100 100" aria-hidden="true">
      {a + b < of && <path class="is-rest" d={arc((from + a + b) / of, 1 + from / of, 13, OUT + 1)} />}
      {piece(from, from + a, a, 'is-a')}{piece(from + a, from + a + b, b, 'is-b')}
    </svg>
  );
}

const TOP: Record<RoscaTop, () => preact.JSX.Element> = {
  cherry: () => <g><circle r="6" fill="#e8446b" /><ellipse cx="-2" cy="-2.2" rx="1.9" ry="1.3" fill="#fff" opacity="0.85" /></g>,
  red: () => <rect x="-4" y="-8" width="8" height="16" rx="4" fill="#ee6378" />,
  green: () => <rect x="-4" y="-8" width="8" height="16" rx="4" fill="#73c479" />,
  orange: () => <g><circle r="6.6" fill="#ffa64a" /><circle r="4.4" fill="#ffd9a0" /><path d="M0-4V4M-3.5-2 3.5 2M-3.5 2 3.5-2" stroke="#ffb562" stroke-width="1.3" /></g>,
  fig: () => <g><ellipse rx="6.6" ry="6" fill="#8e5fa8" /><ellipse rx="4" ry="3.5" fill="#f59ab0" /></g>,
  sugar: () => <g><rect x="-4.2" y="-9" width="8.4" height="18" rx="2.6" fill="#fffaf0" /><path d="M-3-5 3-6.6M-3 0 3-1.6M-3 5 3 3.4" stroke="#ecdcc0" stroke-width="1.1" stroke-linecap="round" /></g>,
  pink: () => <g><rect x="-4.2" y="-9" width="8.4" height="18" rx="2.6" fill="#ffc3d8" /><path d="M-3-5 3-6.6M-3 0 3-1.6M-3 5 3 3.4" stroke="#f39dbd" stroke-width="1.1" stroke-linecap="round" /></g>,
  nut: () => <path d="M0-6.4C5-6.4 6.4-2 5.4 1.6 4.6 5 2.4 6.4 0 6.4S-4.6 5-5.4 1.6C-6.4-2-5-6.4 0-6.4ZM0-5V5" fill="#c08a55" stroke="#9f6c3e" stroke-width="1.1" />,
};
const Topped = ({ list, from = 0, by }: { list: readonly RoscaTop[]; from?: number; by: number }) => (
  <>{list.map((t, i) => { const k = from + i * by, [x, y] = at(k, 32), T = TOP[t]; return <g key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(k * 360).toFixed(1)})`}><T /></g>; })}</>
);

export function DollArt({ x = 0, y = 0, k = 1 }: { x?: number; y?: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-11 20C-13 6-8-1 0-1S13 6 11 20C6 24-6 24-11 20Z" fill="#ffe08a" /><path d="M-10.5 8C-3 12 6 13 11.4 11.6L11.8 16C4 17.6-5 16-11.6 12Z" fill="#ffa64a" />
      <circle cy="-9" r="11" fill="#fffaf4" /><path d="M-6.5-8.4Q-4.4-6-2.3-8.4M2.3-8.4Q4.4-6 6.5-8.4" fill="none" stroke="#7a4b3a" stroke-width="1.5" stroke-linecap="round" /><path d="M-2-4.4Q0-2.4 2-4.4" fill="none" stroke="#d8567c" stroke-width="1.5" stroke-linecap="round" />
      <circle cx="-7" cy="-4.8" r="2" fill="#ffb3c8" /><circle cx="7" cy="-4.8" r="2" fill="#ffb3c8" />
      <path d="M-8-17-9.4-26-4.4-21.6 0-28 4.4-21.6 9.4-26 8-17Q0-14.4-8-17Z" fill="#ffd257" stroke="#e6a52f" stroke-width="1.2" stroke-linejoin="round" />
    </g>
  );
}

const Knife = () => <g transform="translate(6 -8) rotate(28)"><path d="M-4.5-6C-4.5-22 2-32 4.5-34V-6Z" fill="#f4f1fb" stroke="#c9bfe2" stroke-width="1.6" stroke-linejoin="round" transform="scale(1 -1)" /><rect x="-5" y="-16" width="10" height="23" rx="5" fill="#e86a9e" /></g>;

/** The three little drawings of the first card: adorn, cut, look for the doll. */
export function StepArt({ what }: { what: 'adorn' | 'cut' | 'find' }) {
  const id = useId();
  return (
    <svg class="s-reyes__steparts" viewBox="-50 -50 100 100" aria-hidden="true">
      <defs><Crust id={id} /></defs>
      {what === 'adorn' && <><path d={arc(0, 1)} fill={`url(#${id})`} /><Topped list={['cherry', 'sugar', 'green', 'orange', 'cherry', 'sugar', 'green']} by={0.125} from={0.06} /><path d="M-12-49-8.6-41-0.6-37.6-8.6-34.2-12-26.2-15.4-34.2-23.4-37.6-15.4-41Z" fill="#fff" /></>}
      {what === 'cut' && <>{[0, 1, 2, 3].map(i => { const [x, y] = at((i + 0.5) / 4, 3); return <g key={i} transform={`translate(${x} ${y})`}><path d={arc(i / 4, (i + 1) / 4, 18, 43)} fill={`url(#${id})`} /><Topped list={i % 2 ? ['sugar'] : ['cherry']} by={0.1} from={(i + 0.5) / 4} /></g>; })}<g class="s-reyes__knife"><Knife /></g></>}
      {what === 'find' && <><g transform="translate(0 41) scale(1.32)"><path d={arc(-0.15, 0.15)} fill={`url(#${id})`} /><Topped list={['green', 'sugar']} by={0.18} from={-0.09} /></g><g class="s-reyes__peek"><DollArt y={-4} k={0.98} /></g></>}
    </svg>
  );
}

/** The player's piece, adorned like theirs, with the bites it already has. */
export function PieceArt({ tops, bites }: { tops: readonly (RoscaTop | null)[]; bites: number }) {
  const id = useId(), list = tops.filter((t): t is RoscaTop => !!t).slice(0, 3), by = 0.075, from = -by * (list.length - 1) / 2;
  const bite = [[33, -30, 11], [22, -21, 8.5], [30, -44, 8], [14, -38, 10], [9, -27, 8.5], [16, -49, 9]] as const;
  return (
    <svg class="s-reyes__piece" viewBox="-37 -52 74 46" aria-hidden="true">
      <defs><Crust id={id} /><mask id={`${id}m`}><rect x="-60" y="-60" width="120" height="120" fill="#fff" />{bite.slice(0, bites * 3).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#000" />)}</mask></defs>
      <g mask={`url(#${id}m)`}><path d={arc(-0.115, 0.115, 19, 46)} fill={`url(#${id})`} stroke={`url(#${id})`} stroke-width="4" stroke-linejoin="round" /><Topped list={list} by={by} from={from} /></g>
    </svg>
  );
}

const FLAGS = ['#ff8f7f', '#ffc64f', '#74cf8f', '#7cc7ea', '#b79bee', '#f58db5'];
const CUTS = [
  'M22 10l3.4 6.9 7.6 1.1-5.5 5.3 1.3 7.5L22 27.3l-6.8 3.5 1.3-7.5L11 18l7.6-1.1Z', // a star
  'M22 31C12 24 9 19.500 12 15.500 15 12 20 13 22 17 24 13 29 12 32 15.500 35 19.500 32 24 22 31Z', // a heart
  'M9 30V15L15.500 21 22 11 28.500 21 35 15V30Z', // a crown
];
/** Papel picado across the top of the screen: it hangs from a string and the wind moves it a little. */
export function Picado() {
  return (
    <div class="s-reyes__picado" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <svg key={i} viewBox="0 0 44 48" style={{ '--i': i % 7 }}>
          <path fill={FLAGS[i % FLAGS.length]} fill-rule="evenodd" d={`M1 2H43V38${'q-3.5 9-7 0'.repeat(6)}Z${CUTS[i % 3]}M6 7a2 2 0 1 0 .01 0ZM38 7a2 2 0 1 0 .01 0ZM6 33a2 2 0 1 0 .01 0ZM38 33a2 2 0 1 0 .01 0Z`} />
        </svg>
      ))}
    </div>
  );
}
