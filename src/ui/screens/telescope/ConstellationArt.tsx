/**
 * A constellation drawn small and complete (its chain and extra lines, soft star dots) on a dark
 * indigo rounded tile: the Álbum entry and the "Mis constelaciones" row. `unknown` = a "?" tile.
 */
import type { ConstellationDef } from '../../../data/schema';
import { cx } from '../../kit';
import './ConstellationArt.css';

/** Every line of a finished constellation: the chain 1→2→…→n, then the extra lines. */
export function constellationSegments(c: ConstellationDef): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 1; i < c.stars.length; i++) out.push([i - 1, i]);
  for (const l of c.lines ?? []) out.push([l[0], l[1]]);
  return out;
}

export function ConstellationArt({ c, size = 88, unknown, class: cls }: { c?: ConstellationDef; size?: number; unknown?: boolean; class?: string }) {
  return (
    <span class={cx('s-cart', unknown && 'is-unknown', cls)} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">
      {unknown || !c ? (
        <span class="s-cart__q">?</span>
      ) : (
        <svg viewBox="0 0 100 100" class="s-cart__svg">
          {constellationSegments(c).map(([a, b]) => (
            <line key={`${a}-${b}`} class="s-cart__line" x1={c.stars[a][0] * 100} y1={c.stars[a][1] * 100} x2={c.stars[b][0] * 100} y2={c.stars[b][1] * 100} />
          ))}
          {c.stars.map(([x, y], i) => (
            <g key={i}>
              <circle class="s-cart__glow" cx={x * 100} cy={y * 100} r={7} />
              <circle class="s-cart__star" cx={x * 100} cy={y * 100} r={3.6} />
            </g>
          ))}
        </svg>
      )}
    </span>
  );
}
