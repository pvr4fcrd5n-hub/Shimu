/** A small drawing of the Rueda de la Fortuna as it stands: built parts in colour, the rest only dotted. */
import { cx } from '../../kit';

const COLORS = ['#FF9CC0', '#FFC29A', '#FF8F86', '#FF7F92', '#A8DDF5', '#FFE27A', '#FFAE62', '#7FD494'];
const at = (i: number, n: number, r: number): [number, number] => { const q = (i / n) * Math.PI * 2; return [60 + Math.sin(q) * r, 54 - Math.cos(q) * r]; };

export function WheelArt({ built, class: cls }: { built: number; class?: string }) {
  const has = (n: number): boolean => built >= n;
  const ghost = { fill: 'none', stroke: 'var(--c-lilac)', 'stroke-width': 2.4, 'stroke-dasharray': '1 5.4', 'stroke-linecap': 'round' } as const;
  return (
    <svg viewBox="0 0 120 124" class={cx('s-wart', cls)} aria-hidden="true">
      {/* its feet and the wooden stage */}
      <rect x="14" y="110" width="92" height="9" rx="4.5" fill="#E3B98A" /><rect x="14" y="110" width="92" height="4" rx="2" fill="#F0CDA3" />
      {has(1) ? <g><rect x="24" y="100" width="22" height="11" rx="5" fill="#FFB3CF" /><rect x="74" y="100" width="22" height="11" rx="5" fill="#FFB3CF" /><rect x="40" y="104" width="40" height="6" rx="3" fill="#C9B4F4" /></g>
        : <g {...ghost}><rect x="24" y="100" width="22" height="11" rx="5" /><rect x="74" y="100" width="22" height="11" rx="5" /></g>}
      {/* the frame */}
      {has(2) ? (
        <g stroke-linecap="round">
          <path d="M35 103 60 54 85 103" fill="none" stroke="#A993EA" stroke-width="7" />
          <g class="s-wart__turn">
            <circle cx="60" cy="54" r="40" fill="none" stroke="#FF9CC0" stroke-width="5" /><circle cx="60" cy="54" r="40" fill="none" stroke="#FFF6E4" stroke-width="5" stroke-dasharray="15.7 15.7" />
            <circle cx="60" cy="54" r="24" fill="none" stroke="#C9B4F4" stroke-width="3" />
            {COLORS.map((_, i) => { const [x, y] = at(i, 8, 40); return <path key={i} d={`M60 54 ${x} ${y}`} stroke="#FFF1DC" stroke-width="3" />; })}
          </g>
          <path d="M60 41l4 8.4 9.2 1.2-6.7 6.4 1.7 9.1L60 60.7l-8.2 4.4 1.7-9.1-6.7-6.4 9.2-1.2z" fill="#FFD25E" stroke="#FFEFA0" stroke-width="2" stroke-linejoin="round" />
        </g>
      ) : <g {...ghost}><circle cx="60" cy="54" r="40" /><path d="M35 100 60 54 85 100" /></g>}
      {/* the cabins */}
      {COLORS.map((c, i) => {
        const [x, y] = at(i, 8, 40);
        return has(3)
          ? <g key={i}><path d={`M${x - 8} ${y + 4}h16v3a8 7 0 0 1-16 0z`} fill={c} /><path d={`M${x - 9} ${y - 1}a9 7 0 0 1 18 0z`} fill={c} opacity="0.85" /></g>
          : has(2) ? <circle key={i} cx={x} cy={y + 3} r="7" {...ghost} /> : null;
      })}
      {/* the lights */}
      {has(4) && Array.from({ length: 16 }, (_, i) => { const [x, y] = at(i + 0.5, 16, 40); return <circle key={i} cx={x} cy={y} r="2.6" fill="#FFF3B8" class="s-wart__light" style={{ animationDelay: `${(i % 4) * 0.25}s` }} />; })}
    </svg>
  );
}
