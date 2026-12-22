/** Small pieces of the Boliche de Cuarzo: the ten pins drawn from above and in front, and the turns of a game. */
import { PINS } from '../../../core/bowling';
import { CRYSTALS } from '../../../data/chimes';
import { cx } from '../../kit';

/** The five colours of the pins on the lane, in the order the world gives them. */
const TONES = [0, 5, 2, 6, 4].map(i => CRYSTALS[i]!);
/** Where each pin stands: the first one nearest, then two, three and four behind (as on the lane). */
const SPOTS: readonly (readonly [number, number])[] = Array.from({ length: PINS }, (_, i) => { const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3, k = i - [0, 1, 3, 6][row]!; return [80 + (k - row / 2) * 38, 100 - row * 24] as const; });

/** One pin standing on (0, 0), about 30 tall: a round body, a neck with a ribbon and a round head. */
function Pin({ c, p }: { c: string; p: string }) {
  return (
    <g stroke-linejoin="round">
      <path d="M-5 0C-10-4-9.6-12-5.4-17C-3.6-19.4-3.8-21-4.6-23.4C-6-28.4 6-28.4 4.6-23.4C3.8-21 3.6-19.4 5.4-17C9.6-12 10-4 5 0Z" fill="#fffdf6" stroke={c} stroke-width="2" />
      <path d="M-5.4-17C-3.6-19.4-3.8-21-4.4-22.6H4.4C3.8-21 3.6-19.4 5.4-17Z" fill={c} /><path d="M-8.3-8.6Q0-5.6 8.3-8.6Q8.6-5.6 7.3-3Q0-0.6-7.3-3Q-8.6-5.6-8.3-8.6Z" fill={p} />
      <path d="M-4.6-6Q-5-12-2.6-15" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
    </g>
  );
}

/**
 * The ten pins of the lane as they are: the ones that stand, up; the fallen ones, lying down and pale. While they are
 * counted, each one that is counted shows its number.
 */
export function PinBoard({ up, counted, label }: { up: readonly boolean[]; /** Pin → what is written over it. */ counted?: ReadonlyMap<number, string>; label: string }) {
  return (
    <svg class="s-bowl__pins" viewBox="0 0 160 112" role="img" aria-label={label}>
      <path d="M80 111L4 22Q2 16 9 16H151Q158 16 156 22Z" fill="#f6dfb8" /><path d="M80 111L4 22Q2 16 9 16H151Q158 16 156 22Z" fill="none" stroke="#e3bd84" stroke-width="2" />
      {[9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(i => {
        const [x, y] = SPOTS[i]!, [c, p] = TONES[i % 5]!, side = i % 2 ? 1 : -1, n = counted?.get(i);
        return (
          <g key={i} transform={`translate(${x} ${y})`} class={cx(!up[i] && 'is-down', n !== undefined && 'is-counted')}>
            <ellipse cx={up[i] ? 0 : side} cy="0.6" rx={up[i] ? 9 : 14} ry="3.4" fill="#c99b5e" opacity="0.4" />
            <g class="s-bowl__pin">{up[i] ? <Pin c={c} p={p} /> : <g transform={`translate(${-side * 13} -5.4) rotate(${side * 90}) scale(0.9)`} opacity="0.62"><Pin c={c} p={p} /></g>}</g>
            {n !== undefined && <g class="s-bowl__tick" transform={up[i] ? 'translate(0 -13)' : 'translate(0 -6)'}><rect x={-6 - n.length * 3.1} y="-8" width={12 + n.length * 6.2} height="16" rx="8" fill="#5a3f8e" /><text x="0" y="4.4" text-anchor="middle">{n}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

/** Five little lamps: the ones played (right or not), the one being played, and the ones to come. */
export function Turns({ done, turn, total }: { done: readonly boolean[]; turn: number; total: number }) {
  return <span class="s-bowl__turns" role="img" aria-label={`Turno ${Math.min(turn + 1, total)} de ${total}`}>{Array.from({ length: total }, (_, i) => <i key={i} class={cx(i < done.length && (done[i] ? 'is-right' : 'is-wrong'), i === turn && i >= done.length && 'is-now')} />)}</span>;
}
