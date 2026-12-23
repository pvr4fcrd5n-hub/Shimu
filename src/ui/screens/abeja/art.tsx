/** Drawn pieces of La abejita que deletrea: a jar of honey with its cloth lid, and the little cells that count the words. */
import { cx } from '../../kit';

/** The cloth of each jar's lid: [light, deep]. */
const CLOTH: readonly (readonly [string, string])[] = [
  ['#FFB3CF', '#E8709E'], ['#A8DDF5', '#5CB1DD'], ['#C9B4F4', '#9678DC'], ['#FFC9A3', '#F0935A'], ['#B7E8B0', '#6FC173'],
  ['#FFE08A', '#EDB02F'], ['#FFB0A6', '#E8695F'], ['#A6E5DD', '#4DB8AC'], ['#F5B5E6', '#CF6FBF'], ['#FFD25E', '#E8962A'],
];
const HEX = (x: number, y: number, r: number): string => Array.from({ length: 6 }, (_, i) => { const a = (i / 6 + 1 / 12) * Math.PI * 2; return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`; }).join(' ');

/** `k`: how full (0 … 1). `n`: the number on its label, or a star for the contest. */
export function Jar({ n, k, gold }: { n: number | '★'; k: number; gold?: boolean }) {
  const [light, deep] = gold ? ['#FFF0B8', '#F0AE28'] : CLOTH[(typeof n === 'number' ? n - 1 : 9) % CLOTH.length]!;
  const top = 74 - 46 * Math.min(1, Math.max(0, k));
  return (
    <svg class="s-abeja__jar" viewBox="0 0 64 80" aria-hidden="true">
      <ellipse cx="32" cy="76" rx="24" ry="3.4" fill="#7a4a1c" opacity="0.2" />
      <path d="M17 19h30v4c6 2 9 7 9 13v27c0 8-5 12-12 12H20C13 75 8 71 8 63V36c0-6 3-11 9-13z" fill="#fffdf4" stroke="#e7cfa0" stroke-width="1.6" />
      {k > 0 && (
        <g>
          <path d={`M10.4 ${Math.max(35, top)}Q21 ${top - 3} 32 ${top}T53.6 ${Math.max(35, top)}V63c0 7-4 9.700-9.700 9.700H20c-6 0-9.600-3-9.600-9.700z`} fill="#ffb938" />
          <path d={`M10.4 ${Math.max(35, top)}Q21 ${top - 3} 32 ${top}T53.6 ${Math.max(35, top)}v4Q43 ${top + 7} 32 ${top + 4}T10.400 ${top + 5}z`} fill="#ffe08a" />
          <path d="M46 72.500c5-1 7.600-4 7.600-9.500V44c-2 12-3 21-7.600 28.500z" fill="#e8892a" opacity="0.5" />
        </g>
      )}
      <path d="M14.500 40v19" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity="0.85" />
      <polygon points={HEX(33, 53, 14.6)} fill="#fff8e6" stroke={deep} stroke-width="2.6" stroke-linejoin="round" />
      <text x="33" y={n === '★' ? 59.6 : 59.400} text-anchor="middle" font-size={n === 10 ? 16.500 : 18.500} fill="#7a4300" class="s-abeja__num">{n}</text>
      <path d="M12 20c-3 0-4-3-2-5l6-7c2-3 5-4 8-4h16c3 0 6 1 8 4l6 7c2 2 1 5-2 5-2 3-5 3-7 0-2 3-5 3-7 0-2 3-5 3-7 0-2 3-5 3-7 0-2 3-5 3-7 0-2 3-4 3-5 0z" fill={light} stroke={deep} stroke-width="1.500" stroke-linejoin="round" />
      <path d="M17 13.500h30" stroke={deep} stroke-width="3.200" stroke-linecap="round" /><path d="M32 13.500c-4-5-8-3-7 0s4 3 7 0c3 3 6 3 7 0s-3-5-7 0z" fill={deep} />
      <circle cx="21" cy="8.500" r="1.500" fill="#fff" opacity="0.8" /><circle cx="42" cy="8.200" r="1.500" fill="#fff" opacity="0.8" /><circle cx="32" cy="7" r="1.500" fill="#fff" opacity="0.8" />
    </svg>
  );
}

/** One little cell per word: honey in those that are done, and the one that is being spelled beats. */
export function Cells({ n, at, done }: { n: number; at: number; done: number }) {
  return (
    <span class="s-abeja__cells" role="img" aria-label={`Palabra ${at + 1} de ${n}`}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} viewBox="0 0 30 32" class={cx(i < done && 'is-done', i === at && i >= done && 'is-at')}>
          <polygon points={HEX(15, 16, 12.6)} class="s-abeja__cell" stroke-width="3.4" stroke-linejoin="round" />
          {i < done && <path d="M9.500 13l3-3.400" stroke="#fff" stroke-width="2.600" stroke-linecap="round" />}
        </svg>
      ))}
    </span>
  );
}
