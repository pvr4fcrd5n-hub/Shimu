/** Small drawn things of Geodas: the hammers, a stone (closed, about to open, open), the stars, Cuarzo's bubble. */
import type { ComponentChildren } from 'preact';
import { GEODES_HOST } from '../../../data/geodes';
import { GEM_WORDS } from '../../../data/gems';
import { GEMS, type GemId } from '../../../core/geodes';
import { useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';
import { brilliant, mix, oval } from './GemPic';

/** What each hammer and its blocks look like: [colour, deep, light]. The same colours as in the world (HAMMERS, models/props/laguna.ts). */
export const TOOL_LOOK: Record<number, readonly [string, string, string]> = {
  1000: ['#21A68A', '#0C6552', '#C9F3E6'],
  100: ['#8A62DC', '#54309C', '#E6DBFB'],
  10: ['#3FA2E6', '#125B96', '#D3ECFC'],
  5: ['#F29A2E', '#8F4F00', '#FFE8C4'],
  1: ['#E85C97', '#9B2259', '#FFDCEA'],
};

const WOOD = 'geo-wood', HEAD = 'geo-head';
export function HammerPic({ by, class: cls }: { by: number; class?: string }) {
  const [c, deep] = TOOL_LOOK[by]!, k = by >= 100 ? 1.12 : by === 10 ? 1.03 : by === 5 ? 0.92 : 0.8;
  return (
    <svg class={cls} viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <linearGradient id={WOOD} x1="0" x2="1"><stop offset="0" stop-color="#E9BE8B" /><stop offset="0.45" stop-color="#D59C63" /><stop offset="1" stop-color="#A9703F" /></linearGradient>
        <linearGradient id={HEAD} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFFFFF" /><stop offset="0.5" stop-color="#E9E3F6" /><stop offset="1" stop-color="#BFB2DA" /></linearGradient>
      </defs>
      <g transform={`translate(40 40) rotate(28) scale(${k}) translate(-40 -38)`}>
        <rect x="35.5" y="24" width="9.6" height="50" rx="4.8" fill={`url(#${WOOD})`} />
        <rect x="34.6" y="54" width="11.4" height="20" rx="5.7" fill={c} /><path d="M35.4 60h9.8M35.4 66h9.8" stroke={deep} stroke-opacity="0.35" stroke-width="1.6" />
        <rect x="13" y="5" width="54" height="26" rx="8" fill={`url(#${HEAD})`} />
        <path d="M21 5h3v26h-3a8 8 0 0 1-8-8v-10a8 8 0 0 1 8-8ZM59 5h-3v26h3a8 8 0 0 0 8-8v-10a8 8 0 0 0-8-8Z" fill={c} />
        <path d="M18 9.5h44" stroke="#fff" stroke-opacity="0.8" stroke-width="3.4" stroke-linecap="round" />
        <path d="M17 27.5h46" stroke={deep} stroke-opacity="0.16" stroke-width="3" stroke-linecap="round" />
      </g>
    </svg>
  );
}

const ROCK = 'M32 5C42 3 50 8 55 17C61 27 60 39 53 47C46 55 36 56 27 55C16 54 7 48 5 37C3 26 7 15 15 9C20 6 26 5 32 5Z';
/** The colour that shows when the stone of a level is open. */
const LEVEL_GEMS: readonly GemId[] = ['rose_quartz', 'topaz', 'jade', 'sapphire', 'amethyst', 'ruby', 'turquoise', 'amber', 'emerald', 'opal'];

export type StoneState = 'open' | 'next' | 'closed';
/** A stone of Cuarzo's: open shows its crystals, `next` has light in its cracks. `n` is written on it. */
export function StonePic({ state, n, gem, class: cls }: { state: StoneState; n?: number; gem?: GemId; class?: string }) {
  const id = gem ?? LEVEL_GEMS[((n ?? 1) - 1) % LEVEL_GEMS.length]!, [lo, hi, light] = GEM_WORDS[id].look;
  const pale = id === 'opal' || id === 'moonstone' || id === 'diamond', deep = pale ? '#7B62B8' : mix(lo, '#3A1F55', 0.3);
  return (
    <svg class={cls} viewBox="0 0 64 60" aria-hidden="true">
      <defs>
        <radialGradient id="geo-rock" cx="0.34" cy="0.24" r="0.9"><stop offset="0" stop-color="#F3E6F6" /><stop offset="0.5" stop-color="#D3BCDD" /><stop offset="1" stop-color="#A58ABF" /></radialGradient>
        <radialGradient id="geo-rock-next" cx="0.34" cy="0.24" r="0.9"><stop offset="0" stop-color="#FFF4F8" /><stop offset="0.5" stop-color="#E9C9E6" /><stop offset="1" stop-color="#B78CCB" /></radialGradient>
      </defs>
      <path d={ROCK} fill={state === 'next' ? 'url(#geo-rock-next)' : 'url(#geo-rock)'} />
      {state === 'open' ? (
        <>
          <ellipse cx="32" cy="30" rx="22.6" ry="20" fill="#fff" opacity="0.94" /><ellipse cx="32" cy="30" rx="20.6" ry="18" fill={mix(light, '#ffffff', 0.35)} />
          <g transform="translate(32 30)">{brilliant(oval(18.4, 16), 11, { lo: pale ? mix(lo, '#B79BE6', 0.5) : lo, hi }, { table: 0.6, mid: 0.84 })}</g>
        </>
      ) : (
        <>
          <path d="M12 19C16 13 22 10 29 10" stroke="#fff" stroke-opacity={state === 'next' ? 0.9 : 0.6} stroke-width="3.4" stroke-linecap="round" fill="none" />
          <g fill="#8C6FA8" opacity="0.28"><circle cx="46" cy="41" r="2.4" /><circle cx="50" cy="33" r="1.5" /><circle cx="15" cy="41" r="2" /></g>
          {state === 'next' && <g class="geo-crack" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M33 6L29 13L36 17M55 30L48 28L46 21M9 33L16 32L18 39L24 41M40 55L41 48L48 46" stroke="#fff" stroke-width="5.4" opacity="0.9" /><path d="M33 6L29 13L36 17M55 30L48 28L46 21M9 33L16 32L18 39L24 41M40 55L41 48L48 46" stroke="#FFC53A" stroke-width="2.4" /></g>}
        </>
      )}
      {n !== undefined && <text x="32" y="31" text-anchor="middle" dominant-baseline="central" font-size={n > 9 ? 23 : 26} font-weight="700" fill="#fff" stroke={state === 'open' ? deep : '#7A5C97'} stroke-width="5.5" stroke-linejoin="round" paint-order="stroke" style="font-family:var(--font-display)">{n}</text>}
    </svg>
  );
}
export const levelGem = (n: number): GemId => LEVEL_GEMS[(n - 1) % LEVEL_GEMS.length] ?? GEMS[0]!;

export function Stars({ n, of = 3, size = 28, pop }: { n: number; of?: number; size?: number; pop?: boolean }) {
  return (
    <span class={cx('s-geodes__stars', pop && 'is-pop')} role="img" aria-label={`${n} de ${of} estrellas`}>
      {Array.from({ length: of }, (_, i) => <i key={i} class={cx(i < n && 'is-on')} style={{ '--i': i }}><Icon name="star" size={size} /></i>)}
    </span>
  );
}

/** Cuarzo's face and what he says. A touch says it aloud. */
export function Host({ text, onSay, small, children }: { text: string; onSay(): void; small?: boolean; children?: ComponentChildren }) {
  const src = useThumb({ kind: 'npc', npc: GEODES_HOST, size: small ? 96 : 160 });
  return (
    <button type="button" class={cx('s-geodes__host', small && 'is-small')} onClick={onSay} aria-label={`Cuarzo dice: ${text}`}>
      <span class="s-geodes__face">{src && <img src={src} alt="" draggable={false} />}</span>
      <span class="s-geodes__say" key={text}>{text}{children}</span>
    </button>
  );
}
