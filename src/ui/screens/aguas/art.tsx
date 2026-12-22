/**
 * Everything of the drinks stand that is drawn on the paper: what goes into a glass, the glasses with their waters, the
 * clay piggy bank, the eight pieces of the stand and the hearts. Thick rounded shapes with an edge of their own colour,
 * a light from the top left and a soft shadow, like the coins (money.tsx).
 */
import { useId } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import type { Drink, FlavorId, GlassId, StandId } from '../../../core/aguas';
import { AGUA_FLAVORS } from '../../../data/aguas';
import { cx } from '../../kit';

type El = JSX.Element;
const useIds = (): string => 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
function Art({ size = 48, box = '0 0 64 64', class: cls, children }: { size?: number | string; box?: string; class?: string; children: ComponentChildren }) {
  const [, , w, h] = box.split(' ').map(Number), s = typeof size === 'number' ? { width: size, height: Math.round((size * h!) / w!) } : { width: size };
  return <svg class={cx('s-agua__art', cls)} viewBox={box} {...s} aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">{children}</svg>;
}
const Shade = ({ x = 32, y = 59, r = 20 }: { x?: number; y?: number; r?: number }) => <ellipse cx={x} cy={y} rx={r} ry={r * 0.19} fill="#68509c" opacity="0.18" />;

/** A colour a good step darker and warmer: the edge of something of that colour. */
export function deep(hex: string, k = 0.36): string {
  const n = parseInt(hex.slice(1), 16), to = [122, 74, 96];
  return `#${[16, 8, 0].map((s, i) => Math.round(((n >> s) & 255) * (1 - k) + to[i]! * k).toString(16).padStart(2, '0')).join('')}`;
}

// ───────────────────────────── what goes into a glass ─────────────────────────────

export function IceArt({ size }: { size?: number }) {
  const u = useIds();
  return (
    <Art size={size}>
      <defs><linearGradient id={`${u}a`} x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#f4fdff" /><stop offset="0.55" stop-color="#bfeafb" /><stop offset="1" stop-color="#8fcdf0" /></linearGradient></defs>
      <Shade r={19} />
      <g transform="rotate(-9 32 32)">
        <rect x="10.5" y="10.5" width="43" height="44" rx="12" fill="#5ea9d6" /><rect x="10.5" y="8.5" width="43" height="43" rx="12" fill={`url(#${u}a)`} stroke="#5ea9d6" stroke-width="2.6" />
        <rect x="17.5" y="15.5" width="29" height="29" rx="8" fill="#fff" opacity="0.42" /><path d="M20 27C20 21.5 22.5 19 28 19" fill="none" stroke="#fff" stroke-width="4.4" /><circle cx="35.5" cy="19.5" r="2.3" fill="#fff" />
        <path d="M44 34C44 40 41 43 35.5 43.5" fill="none" stroke="#7dbfe6" stroke-width="3" opacity="0.7" /><circle cx="29" cy="33" r="2.2" fill="none" stroke="#8fcdf0" stroke-width="1.6" /><circle cx="35" cy="29" r="1.5" fill="#8fcdf0" />
      </g>
    </Art>
  );
}

export function SliceArt({ size }: { size?: number }) {
  const u = useIds();
  return (
    <Art size={size}>
      <defs><radialGradient id={`${u}a`} cx="0.4" cy="0.32" r="0.8"><stop offset="0" stop-color="#ffd27a" /><stop offset="0.6" stop-color="#ffab3f" /><stop offset="1" stop-color="#f98a2b" /></radialGradient></defs>
      <Shade r={20} />
      <circle cx="32" cy="33.5" r="25" fill="#d96f1c" /><circle cx="32" cy="31" r="24.5" fill="#ff9a3c" stroke="#d96f1c" stroke-width="2.6" /><circle cx="32" cy="31" r="19.8" fill="#fff3d6" />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d="M32 27.800L26.3 16.800C26 14.3 38 14.3 37.7 16.800Z" transform={`rotate(${i * 45 + 22.5} 32 31)`} fill={`url(#${u}a)`} stroke={`url(#${u}a)`} stroke-width="1.6" />)}
      <circle cx="32" cy="31" r="2.6" fill="#fff3d6" /><path d="M13.5 25C15.5 18.5 20 14 26.5 12" fill="none" stroke="#fff" stroke-width="3.2" opacity="0.75" />
    </Art>
  );
}

export function StrawArt({ size }: { size?: number }) {
  const u = useIds();
  const line = 'M25 57L33.5 21.500Q34.7 17 39 15L50 9.8';
  return (
    <Art size={size}>
      <defs><mask id={`${u}m`}><path d={line} fill="none" stroke="#fff" stroke-width="9.5" /></mask></defs>
      <Shade x={26} r={11} />
      <path d={line} fill="none" stroke="#d25a4d" stroke-width="14" /><path d={line} fill="none" stroke="#fffaf0" stroke-width="9.5" />
      <g mask={`url(#${u}m)`} stroke="#ff8f80" stroke-width="5" stroke-linecap="butt">
        {[52, 41, 30].map(y => <path key={y} d={`M14 ${y - 5}L46 ${y + 9}`} />)}<path d="M29 13L39.5 27M40 7L48 22" />
      </g>
      <path d="M22.7 53.500L31.3 18.8" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.9" />
    </Art>
  );
}

export function UmbrellaArt({ size }: { size?: number }) {
  return (
    <Art size={size}>
      <Shade x={36} r={10} />
      <g transform="rotate(14 32 32)">
        <path d="M32 24V57" stroke="#8c5c3f" stroke-width="6.5" /><path d="M32 24V57" stroke="#e4b487" stroke-width="3" />
        <path d="M5.5 31C6.5 16.5 17 7.5 32 7.500S57.5 16.5 58.5 31C54.5 27.5 49 27.5 45.5 31.500C42 27.5 36 27.5 32 31.500C28 27.5 22 27.5 18.5 31.500C15 27.5 9.5 27.5 5.5 31Z" fill="#ff8fb8" stroke="#c94f84" stroke-width="2.8" />
        <path d="M32 7.500C24 12.5 19 20 18.5 31.500C22 27.5 28 27.5 32 31.500C36 27.5 42 27.5 45.5 31.500C45 20 40 12.5 32 7.500Z" fill="#fff3d6" /><path d="M32 7.500C29 14 28.5 22 32 31.500C35.5 22 35 14 32 7.500Z" fill="#6fd3d8" />
        <path d="M32 7.500C24 12.5 19 20 18.5 31.500M32 7.500C40 12.5 45 20 45.5 31.5" fill="none" stroke="#c94f84" stroke-width="1.8" opacity="0.55" />
        <path d="M12 21.500C14.5 16.5 18.5 13.5 23 12" fill="none" stroke="#fff" stroke-width="3" opacity="0.8" /><circle cx="32" cy="6.5" r="3" fill="#f7b94c" stroke="#c98613" stroke-width="1.6" />
      </g>
    </Art>
  );
}

/** A glass tipped over, its water running out: "Vaciar". */
export function TipArt({ size }: { size?: number }) {
  return (
    <Art size={size}>
      <Shade x={24} r={17} />
      <g transform="translate(35 27) rotate(-112)">
        <path d="M-13.5 -18H13.500L10.5 15.500Q10 19 6.5 19H-6.500Q-10 19 -10.5 15.500Z" fill="#eefafd" stroke="#4d9fb4" stroke-width="3" /><path d="M-3 -16.500L12.2 -16.5 9.3 14.500Q9 17 6 17Q2 4 -3 -16.500Z" fill="#7fd8de" />
        <path d="M-8.5 -11L-6.5 10" stroke="#fff" stroke-width="3" />
      </g>
      <path d="M16 38C12.5 43 9.5 46.5 9.5 50.500A6.8 6.8 0 0 0 23 50.500C23 46.5 19.5 43 16 38Z" fill="#6fd3d8" stroke="#3a97a8" stroke-width="2.6" /><path d="M13.5 50.500A3 3 0 0 0 15.5 53" fill="none" stroke="#fff" stroke-width="2.2" />
      <circle cx="29" cy="53" r="3.4" fill="#6fd3d8" stroke="#3a97a8" stroke-width="2.2" />
    </Art>
  );
}

/** A big glass jug of fruit water, two colours in it. */
export function JugArt({ size, bottom = '#FF76A6', top = '#FFAA28' }: { size?: number; bottom?: string; top?: string }) {
  const u = useIds();
  const body = 'M16 16H42C41 23 47 28 47 40C47 51 42.5 57 36 57H22C15.5 57 11 51 11 40C11 28 17 23 16 16Z';
  return (
    <Art size={size}>
      <defs><clipPath id={`${u}c`}><path d={body} /></clipPath></defs>
      <Shade x={30} r={20} />
      <path d="M44.5 26C54 22.5 60 29 57 37.500C55 43 51 45.5 46.5 46" fill="none" stroke="#4d9fb4" stroke-width="8" /><path d="M44.5 26C54 22.5 60 29 57 37.500C55 43 51 45.5 46.5 46" fill="none" stroke="#dff6fa" stroke-width="3.4" />
      <path d={body} fill="#eefafd" />
      <g clip-path={`url(#${u}c)`}><rect x="8" y="26" width="44" height="34" fill={top} /><path d="M8 26Q19 22.5 29 26T52 26V30H8Z" fill="#fff" opacity="0.4" /><path d="M8 43Q18 38.5 29 42.500T52 42V60H8Z" fill={bottom} /><circle cx="36" cy="34" r="6.5" fill="#fff3d6" stroke="#e58a2a" stroke-width="2.4" /><path d="M36 29V39M31 34H41" stroke="#ffc46b" stroke-width="2" /><circle cx="21" cy="49" r="2" fill="#fff" opacity="0.6" /><circle cx="26" cy="52" r="1.4" fill="#fff" opacity="0.6" /></g>
      <path d={body} fill="none" stroke="#4d9fb4" stroke-width="3" /><path d="M12.5 13.500Q12 17.5 16.5 17.500H42Q45.5 17.5 45 13.500Q30 9.5 12.5 13.500Z" fill="#dff6fa" stroke="#4d9fb4" stroke-width="2.8" /><path d="M17.5 33C16.5 38 17 44 19 48" fill="none" stroke="#fff" stroke-width="3.4" opacity="0.8" />
    </Art>
  );
}

/** One drop of a water. */
export function DropArt({ color, light, size = 22 }: { color: string; light: string; size?: number }) {
  return <Art size={size} box="0 0 24 28"><path d="M12 2.500C15.5 8 21 12.5 21 18A9 9 0 0 1 3 18C3 12.5 8.5 8 12 2.500Z" fill={color} stroke={deep(color)} stroke-width="2.2" /><path d="M7 18A5 5 0 0 0 9.5 22" fill="none" stroke={light} stroke-width="2.4" /><circle cx="14.5" cy="11.5" r="1.5" fill="#fff" opacity="0.85" /></Art>;
}

// ───────────────────────────── the glasses ─────────────────────────────

/** The inside of each glass (0 … 64 × 0 … 76), how high the water may stand, and what makes it that glass. */
const GLASS: Record<GlassId, { d: string; top: number; low: number; back?: El; front?: El }> = {
  clasico: { d: 'M13 10H51L46.5 64Q46 69 41 69H23Q18 69 17.5 64Z', top: 15, low: 69 },
  rayas: { d: 'M15 10H49V63Q49 69 43 69H21Q15 69 15 63Z', top: 15, low: 69, front: <g stroke="#ff8f80" stroke-width="3.6" opacity="0.85"><path d="M22.5 13V65.500M32 13V66M41.5 13V65.5" /></g> },
  tarro: { d: 'M15 11H45V17C49 19 50 22 50 26V61Q50 69 42 69H18Q10 69 10 61V26C10 22 11 19 15 17Z', top: 19, low: 69, back: <g fill="none"><path d="M49 31C60 28 62 35 61 43C60 51 57 54 49 54" stroke="#4d9fb4" stroke-width="8.5" /><path d="M49 31C60 28 62 35 61 43C60 51 57 54 49 54" stroke="#dff6fa" stroke-width="3.6" /></g>, front: <g><path d="M15.5 17H44.5" stroke="#4d9fb4" stroke-width="2.4" opacity="0.6" /><rect x="19" y="36" width="20" height="16" rx="7" fill="#fff" opacity="0.4" /></g> },
  tulipan: { d: 'M14 10C22 12 42 12 50 10C48 22 51 27 51 34C51 46 43 53 32 53S13 46 13 34C13 27 16 22 14 10Z', top: 17, low: 53, back: <g><path d="M32 53V66" stroke="#4d9fb4" stroke-width="8" /><path d="M32 53V66" stroke="#dff6fa" stroke-width="3.4" /><path d="M17 69.500Q32 61 47 69.500Q32 73 17 69.500Z" fill="#dff6fa" stroke="#4d9fb4" stroke-width="2.8" /></g> },
  estrellas: { d: 'M12 10H52C51 26 47 32 47 44C47 54 49 60 48 64Q47 69 42 69H22Q17 69 16 64C15 60 17 54 17 44C17 32 13 26 12 10Z', top: 16, low: 69, front: <g fill="#ffe27a" stroke="#d99a2b" stroke-width="1.7">{[[24, 26, 1], [40, 38, 1.15], [25, 53, 0.9]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -6.500L2 -2.2 6.5 -1.7 3.2 1.5 4 6 0 3.8 -4 6 -3.2 1.5 -6.5 -1.7 -2 -2.200Z" />)}</g> },
  gatito: { d: 'M13 16C22 17.5 42 17.5 51 16C52.5 30 54 42 52 54Q50 69 40 69H24Q14 69 12 54C10 42 11.5 30 13 16Z', top: 23, low: 69, back: <g fill="#ffd9e6" stroke="#4d9fb4" stroke-width="2.8"><path d="M13.5 18C11.5 10 12 5 15 4.500C19 4 24 9 27 15Z" /><path d="M50.5 18C52.5 10 52 5 49 4.500C45 4 40 9 37 15Z" /></g>, front: <g fill="none" stroke="#4a3b5c" stroke-width="2.6"><path d="M22 41Q24.5 37.5 27 41M37 41Q39.5 37.5 42 41M29 46.500Q30.5 49 32 46.500Q33.5 49 35 46.5" /><g fill="#ff9cc0" stroke="none" opacity="0.85"><ellipse cx="20.5" cy="47" rx="3.2" ry="2.1" /><ellipse cx="43.5" cy="47" rx="3.2" ry="2.1" /></g></g> },
};

/** A glass with its waters in layers, and all it has. */
export function GlassArt({ glass = 'clasico', drink, parts = 4, size = 56, lines, class: cls }: { glass?: GlassId; drink?: Partial<Drink>; parts?: number; size?: number; lines?: boolean; class?: string }) {
  const u = useIds(), g = GLASS[glass], mark = (g.low - g.top) / parts, pours = drink?.pours ?? [];
  let at = g.low;
  const layers = pours.map((p, i) => { const h = p.marks * mark, y = at - h; at = y; return { p, y, h, i }; }), full = g.low - at, straw = g.low < 60 ? 'M29.5 45L37 6L48 1.5' : 'M27 58L37 6L48 1.5';
  return (
    <Art size={size} box="0 0 64 76" class={cls}>
      <defs><clipPath id={`${u}c`}><path d={g.d} /></clipPath>{layers.map(l => <linearGradient key={l.i} id={`${u}${l.i}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color={AGUA_FLAVORS[l.p.flavor].light} /><stop offset="0.4" stop-color={AGUA_FLAVORS[l.p.flavor].color} /><stop offset="1" stop-color={AGUA_FLAVORS[l.p.flavor].color} /></linearGradient>)}</defs>
      <Shade y={71} r={22} />
      {drink?.straw && <g fill="none"><path d={straw} stroke="#d25a4d" stroke-width="8" /><path d={straw} stroke="#fffaf0" stroke-width="4.6" /><path d={straw} stroke="#ff8f80" stroke-width="4.6" stroke-dasharray="4 5" stroke-linecap="butt" /></g>}
      {g.back}
      <path d={g.d} fill="#f2fbfd" opacity="0.92" />
      <g clip-path={`url(#${u}c)`}>
        {layers.map(l => <g key={l.i}><rect x="6" y={l.y} width="52" height={l.h + 1} fill={`url(#${u}${l.i})`} />{l.i > 0 && <path d={`M6 ${l.y + l.h}q6.5 -3 13 0t13 0 13 0 13 0V${l.y + l.h + 4}H6Z`} fill={AGUA_FLAVORS[l.p.flavor].color} opacity="0.75" />}</g>)}
        {full > 0 && <><ellipse cx="32" cy={at + 0.5} rx="26" ry="3.4" fill={AGUA_FLAVORS[layers[layers.length - 1]!.p.flavor].light} /><g fill="#fff" opacity="0.55"><circle cx="41" cy={g.low - full * 0.3} r="1.9" /><circle cx="37" cy={g.low - full * 0.5} r="1.3" /><circle cx="43" cy={g.low - full * 0.62} r="1.5" /></g></>}
        {!!drink?.ice && Array.from({ length: Math.min(3, drink.ice) }, (_, i) => <rect key={i} x={19 + i * 9} y={Math.max(g.top, at) + (i % 2) * 4 - 1} width="10.5" height="10.5" rx="3" transform={`rotate(${[-14, 10, -5][i]} ${24 + i * 9} ${at + 4})`} fill="#e8f8ff" opacity="0.9" stroke="#9ed3ef" stroke-width="1.4" />)}
      </g>
      {lines && Array.from({ length: parts - 1 }, (_, i) => <path key={i} d={`M${glass === 'clasico' ? 40 : 39} ${g.low - mark * (i + 1)}H48`} stroke="#fff" stroke-width="2.6" opacity="0.95" />)}
      {g.front}
      <path d={g.d} fill="none" stroke="#4d9fb4" stroke-width="3" /><path d={glass === 'tulipan' ? 'M19 22C18.5 29 18 35 21 41' : glass === 'gatito' ? 'M18 27C17.5 36 17 44 18.5 52' : 'M20 19L22 47'} fill="none" stroke="#fff" stroke-width="3.4" opacity="0.8" />
      {!!drink?.slices && <g transform="translate(49 13)"><circle r="8.5" fill="#fff3d6" stroke="#ef8f2f" stroke-width="3" /><path d="M0 -5.500V5.500M-5.5 0H5.500M-3.9 -3.900L3.9 3.900M3.9 -3.900L-3.9 3.9" stroke="#ffb84f" stroke-width="1.8" /></g>}
      {drink?.umbrella && <g transform="translate(17 10) rotate(-22)"><path d="M0 0V24" stroke="#b07a52" stroke-width="2.6" /><path d="M-13 1C-12 -8 -6 -11.5 0 -11.500S12 -8 13 1Q8.5 -2 4.5 1Q0 -2 -4.5 1Q-8.5 -2 -13 1Z" fill="#ff8fb8" stroke="#c94f84" stroke-width="2.2" /><path d="M0 -11.500C-3.5 -7 -4.5 -3 -4.5 1Q0 -2 4.5 1C4.5 -3 3.5 -7 0 -11.500Z" fill="#fff3d6" /></g>}
    </Art>
  );
}
/** Half a glass of each: what a door or a tile shows. */
export const TASTE = (...f: FlavorId[]): Partial<Drink> => ({ pours: f.map(flavor => ({ flavor, marks: 1 })) });

// ───────────────────────────── the piggy bank ─────────────────────────────

/** A clay piggy bank with painted flowers. `hop`: it jumps a little (a coin went in). */
export function PiggyArt({ size = 72, hop }: { size?: number; hop?: boolean }) {
  const u = useIds();
  return (
    <Art size={size} box="0 0 96 80" class={cx('s-agua__piggy', hop && 'is-hop')}>
      <defs><radialGradient id={`${u}a`} cx="0.38" cy="0.24" r="0.9"><stop offset="0" stop-color="#ffc9a3" /><stop offset="0.5" stop-color="#f29b72" /><stop offset="1" stop-color="#d9724f" /></radialGradient></defs>
      <Shade x={48} y={74} r={36} />
      <g fill="#d9724f" stroke="#a84c30" stroke-width="2.8"><rect x="24" y="58" width="13" height="15" rx="5.5" /><rect x="57" y="58" width="13" height="15" rx="5.5" /></g>
      <path d="M84 40C91 38 91 30 86 30C82 30 82 36 87 37" fill="none" stroke="#a84c30" stroke-width="3.4" />
      <path d="M30 20C28 11 24 8 20 9C17 10 17.5 18 21.5 25Z" fill="#f29b72" stroke="#a84c30" stroke-width="2.8" />
      <path d="M50 15C72 15 86 27 86 42S72 67 50 67C30 67 17 58 14.5 47C9 46 6.5 43 6.5 38.500S9 31.5 14 31C18 21 31 15 50 15Z" fill={`url(#${u}a)`} stroke="#a84c30" stroke-width="3" />
      <path d="M43 19C42 11 45 8 49 9C53 10 55 16 54 21Z" fill="#ffb48a" stroke="#a84c30" stroke-width="2.8" />
      <rect x="57" y="18.5" width="17" height="5" rx="2.5" transform="rotate(16 65 21)" fill="#7c3320" />
      <ellipse cx="10.5" cy="38.5" rx="4.8" ry="7" fill="#ffc9a3" stroke="#a84c30" stroke-width="2.6" /><circle cx="9.8" cy="36.2" r="1.3" fill="#7c3320" /><circle cx="9.8" cy="41" r="1.3" fill="#7c3320" />
      <path d="M22 35Q24.5 31 27 35" fill="none" stroke="#5a2c20" stroke-width="3" /><ellipse cx="25" cy="43.5" rx="4.3" ry="2.8" fill="#ff8f80" opacity="0.8" />
      {([[56, 43, '#6fd3d8', 1.15], [73, 40, '#ffe27a', 0.8], [40, 52, '#ffe27a', 0.75]] as const).map(([x, y, c, s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="0" cy="-5.8" r="4.3" fill="#fff6e4" transform={`rotate(${a})`} />)}<circle r="3.6" fill={c} /></g>)}
      <path d="M30 25C35 21.5 40 20 45 19.8" fill="none" stroke="#fff" stroke-width="3.6" opacity="0.65" />
    </Art>
  );
}

// ───────────────────────────── the pieces of the stand ─────────────────────────────

const Flower = ({ x, y, c, m = '#ffe27a', s = 1 }: { x: number; y: number; c: string; m?: string; s?: number }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{[0, 72, 144, 216, 288].map(a => <circle key={a} cy="-4" r="3.2" fill={c} transform={`rotate(${a})`} />)}<circle r="2.5" fill={m} /></g>;
const STAND_ART: Record<StandId, El> = {
  papel: (
    <g>
      <path d="M3 14Q32 24 61 14" fill="none" stroke="#9a6b4f" stroke-width="3" />
      {([[5, 17, '#ff8fb8', -5], [23.5, 20.5, '#6fd3d8', 0], [42, 17.5, '#ffd35e', 5]] as const).map(([x, y, c, r]) => <g key={x} transform={`rotate(${r} ${x + 8.5} ${y})`}><path d={`M${x} ${y}H${x + 17}V${y + 25}L${x + 14.2} ${y + 29}L${x + 11.3} ${y + 25}L${x + 8.5} ${y + 29}L${x + 5.7} ${y + 25}L${x + 2.8} ${y + 29}L${x} ${y + 25}Z`} fill={c} stroke={deep(c)} stroke-width="2.2" /><g fill="#fff8ea"><circle cx={x + 8.5} cy={y + 11} r="3.2" />{[0, 90, 180, 270].map(a => <ellipse key={a} cx={x + 8.5} cy={y + 5.5} rx="1.7" ry="2.3" transform={`rotate(${a} ${x + 8.5} ${y + 11})`} />)}<circle cx={x + 4.5} cy={y + 20.5} r="1.5" /><circle cx={x + 8.5} cy={y + 20.5} r="1.5" /><circle cx={x + 12.5} cy={y + 20.5} r="1.5" /></g></g>)}
    </g>
  ),
  macetas: (
    <g><Shade r={26} />
      <g fill="none" stroke="#4fae7b" stroke-width="3.4"><path d="M18 36V24M13 38Q8 33 9 27M23 38Q29 34 28 28M46 36V20M41 38Q35 32 37 26M51 38Q57 33 55 27" /></g>
      <Flower x={18} y={20} c="#ff8fb8" s={1.25} /><Flower x={8} y={26} c="#c9b4f4" /><Flower x={29} y={27} c="#ff9e8a" /><Flower x={46} y={16} c="#ff8f80" s={1.35} /><Flower x={36.5} y={24.5} c="#fff6e4" m="#f7b94c" /><Flower x={56} y={25.5} c="#ff8fb8" />
      <path d="M7 37H29L26.5 55Q26 58 23 58H13Q10 58 9.5 55Z" fill="#6fd3d8" stroke="#33909c" stroke-width="2.6" /><path d="M36 37H57L54.5 55Q54 58 51 58H42Q39 58 38.5 55Z" fill="#f29b72" stroke="#a84c30" stroke-width="2.6" /><rect x="5" y="34.5" width="26" height="6.5" rx="3.2" fill="#a5e8e3" stroke="#33909c" stroke-width="2.4" /><rect x="34" y="34.5" width="25" height="6.5" rx="3.2" fill="#ffc9a3" stroke="#a84c30" stroke-width="2.4" /><path d="M12 50Q15 46.5 18 50T24 50" fill="none" stroke="#fff" stroke-width="2.2" /><path d="M42 49.500H52" stroke="#fff" stroke-width="2.4" stroke-dasharray="0.01 4.6" />
    </g>
  ),
  letrero: (
    <g><Shade r={18} />
      <path d="M17 6V14M47 6V14" stroke="#9a6b4f" stroke-width="3" /><rect x="4" y="13" width="56" height="40" rx="10" fill="#8c5c3f" /><rect x="4" y="11" width="56" height="39" rx="10" fill="#e4b487" stroke="#8c5c3f" stroke-width="2.8" /><rect x="9.5" y="16.5" width="45" height="28" rx="6" fill="#4fb9bd" />
      <path d="M14 39Q20 35.5 26 39T38 39 50 39" fill="none" stroke="#a5e8e3" stroke-width="2.6" /><path d="M20 20.500H32L30.3 33.500Q30 35 28.5 35H23.500Q22 35 21.7 33.500Z" fill="#ff8fb8" stroke="#fff8ea" stroke-width="2.4" /><path d="M29 20L33 14.5" stroke="#fff8ea" stroke-width="2.6" /><circle cx="42.5" cy="27" r="6.5" fill="#ffd35e" stroke="#fff8ea" stroke-width="2.4" /><circle cx="42.5" cy="27" r="1.5" fill="#fff8ea" /><path d="M10 21Q11 14.5 18 14" fill="none" stroke="#fff" stroke-width="2.4" opacity="0.7" />
    </g>
  ),
  luces: (
    <g><path d="M3 12Q17 34 32 25T61 10" fill="none" stroke="#7a6a94" stroke-width="3.2" />
      {([[9, 19, '#ff8fb8'], [21, 27, '#ffd35e'], [35, 24.5, '#6fd3d8'], [48, 18.5, '#ff9e8a'], [58, 12.5, '#b9a1f0']] as const).map(([x, y, c], i) => <g key={x} transform={`rotate(${[-10, -4, 3, 6, 10][i]} ${x} ${y})`}><circle cx={x} cy={y + 15} r="11.5" fill={c} opacity="0.26" /><rect x={x - 3.4} y={y} width="6.8" height="6" rx="2" fill="#7a6a94" /><path d={`M${x} ${y + 5}C${x + 8} ${y + 7} ${x + 8.5} ${y + 22} ${x} ${y + 23}C${x - 8.5} ${y + 22} ${x - 8} ${y + 7} ${x} ${y + 5}Z`} fill={c} stroke={deep(c)} stroke-width="2" /><path d={`M${x - 3} ${y + 12}Q${x - 3.5} ${y + 16} ${x - 2} ${y + 18}`} fill="none" stroke="#fff" stroke-width="2.4" /></g>)}
    </g>
  ),
  mesitas: (
    <g><Shade r={24} /><path d="M32 10V56" stroke="#8c5c3f" stroke-width="5.5" /><path d="M32 10V56" stroke="#e4b487" stroke-width="2.4" />
      <path d="M5 27C7 13 18 6 32 6S57 13 59 27Q52.5 22.5 45.5 27Q39 22.5 32 27Q25 22.5 18.5 27Q11.5 22.5 5 27Z" fill="#ff8f80" stroke="#c4543f" stroke-width="2.8" /><path d="M32 6C24 11 19 18 18.5 27Q25 22.5 32 27Q39 22.5 45.5 27C45 18 40 11 32 6Z" fill="#fff6e4" /><path d="M32 6C29 13 29 20 32 27C35 20 35 13 32 6Z" fill="#ff8f80" />
      <path d="M20 44L16 58M44 44L48 58" stroke="#8c5c3f" stroke-width="4.5" /><rect x="10" y="39.5" width="44" height="7.5" rx="3.7" fill="#6fd3d8" stroke="#33909c" stroke-width="2.6" /><path d="M39 30H48L47 39H40Z" fill="#ffd35e" stroke="#4d9fb4" stroke-width="2" /><path d="M16 31H25L24 39H17Z" fill="#ff8fb8" stroke="#4d9fb4" stroke-width="2" /><path d="M12 19Q15 13.5 21 11.5" fill="none" stroke="#fff" stroke-width="2.8" opacity="0.7" />
    </g>
  ),
  toldo: (
    <g><path d="M11 30V58M53 30V58" stroke="#8c5c3f" stroke-width="6" /><path d="M11 30V58M53 30V58" stroke="#e4b487" stroke-width="2.8" />
      <path d="M12 8H52L60 33A5.6 6.5 0 0 1 48.8 33A5.6 6.5 0 0 1 37.6 33A5.6 6.5 0 0 1 26.4 33A5.6 6.5 0 0 1 15.2 33A5.6 6.5 0 0 1 4 33Z" fill="#fff6e4" stroke="#2f8f98" stroke-width="2.8" /><g fill="#5cc9d2"><path d="M12 8H20L15.2 33A5.6 6.5 0 0 1 4 33Z" /><path d="M28 8H36L37.6 33A5.6 6.5 0 0 1 26.4 33Z" /><path d="M44 8H52L60 33A5.6 6.5 0 0 1 48.8 33Z" /></g><path d="M12 8H52L60 33A5.6 6.5 0 0 1 48.8 33A5.6 6.5 0 0 1 37.6 33A5.6 6.5 0 0 1 26.4 33A5.6 6.5 0 0 1 15.2 33A5.6 6.5 0 0 1 4 33Z" fill="none" stroke="#2f8f98" stroke-width="2.8" /><path d="M15 13H49" stroke="#fff" stroke-width="3" opacity="0.6" />
    </g>
  ),
  azulejos: (
    <g><Shade r={24} /><rect x="7" y="9.5" width="50" height="48" rx="9" fill="#c98a5c" /><rect x="7" y="7" width="50" height="48" rx="9" fill="#f6d9a0" stroke="#c98a5c" stroke-width="2.4" />
      {([[11, 11, '#e6f6fb', '#4f8fd0'], [33, 11, '#fff3d6', '#ff8f80'], [11, 32, '#fff3d6', '#f0a637'], [33, 32, '#e6f6fb', '#2f9aa3']] as const).map(([x, y, bg, c]) => <g key={`${x}${y}`}><rect x={x} y={y} width="20" height="19.5" rx="4" fill={bg} stroke={c} stroke-width="1.8" />{[45, 135, 225, 315].map(a => <ellipse key={a} cx={x + 10} cy={y + 4.5} rx="2.3" ry="3.9" fill={c} transform={`rotate(${a} ${x + 10} ${y + 9.7})`} />)}{[0, 90, 180, 270].map(a => <circle key={a} cx={x + 10} cy={y + 3.5} r="1.3" fill={c} opacity="0.7" transform={`rotate(${a} ${x + 10} ${y + 9.7})`} />)}<circle cx={x + 10} cy={y + 9.7} r="2.3" fill="#ffd35e" /></g>)}
      <path d="M13 14.500H20" stroke="#fff" stroke-width="2.4" opacity="0.9" />
    </g>
  ),
  fuente: (
    <g><Shade r={26} /><path d="M32 14C22 6 14 12 15 25M32 14C42 6 50 12 49 25M32 16C27 12 23 16 23.5 24M32 16C37 12 41 16 40.5 24" fill="none" stroke="#5cc9d2" stroke-width="4" /><circle cx="32" cy="10" r="4" fill="#a5e8e3" stroke="#33909c" stroke-width="2" />
      <rect x="28.5" y="24" width="7" height="22" fill="#e6d8f5" stroke="#8d7bb8" stroke-width="2.6" /><path d="M12 25H52Q50 35 32 35T12 25Z" fill="#efe6fb" stroke="#8d7bb8" stroke-width="2.8" /><ellipse cx="32" cy="25.5" rx="19" ry="3.6" fill="#8fe0e4" stroke="#8d7bb8" stroke-width="2" /><path d="M5 43H59Q58 58 44 58H20Q6 58 5 43Z" fill="#e6d8f5" stroke="#8d7bb8" stroke-width="2.8" /><ellipse cx="32" cy="43.5" rx="26.5" ry="4.8" fill="#6fd3d8" stroke="#8d7bb8" stroke-width="2.4" /><path d="M16 43.500Q20 41.5 24 43.500M38 44.500Q42 42.5 46 44.5" fill="none" stroke="#fff" stroke-width="2.2" /><path d="M13 50Q15 54 19 55" fill="none" stroke="#fff" stroke-width="2.6" />
    </g>
  ),
};
export const StandArt = ({ id, size = 56 }: { id: StandId; size?: number }) => <Art size={size}>{STAND_ART[id]}</Art>;

// ───────────────────────────── hearts, the little fraction ─────────────────────────────

export type HeartState = 'todo' | 'now' | 'won' | 'lost';
export function Heart({ state, size = 20 }: { state: HeartState; size?: number }) {
  const d = 'M16 28C16 28 3.5 20.5 3.5 11.500C3.5 7 6.8 4 10.5 4C13 4 15 5.5 16 7.500C17 5.5 19 4 21.5 4C25.2 4 28.5 7 28.5 11.500C28.5 20.5 16 28 16 28Z';
  return (
    <svg class={cx('s-agua__heart', `is-${state}`)} viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={d} fill={state === 'won' ? '#ff7fae' : state === 'lost' ? 'none' : '#fff'} stroke={state === 'won' ? '#cf4683' : state === 'lost' ? '#c9b3c6' : '#f0a9c4'} stroke-width="3" stroke-dasharray={state === 'lost' ? '4.5 4' : undefined} stroke-linecap="round" stroke-linejoin="round" />
      {state === 'won' && <path d="M8 12C8 9.5 9.3 8.2 11.3 8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity="0.9" />}
    </svg>
  );
}

const SPLIT: Record<string, [number, number]> = { '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4] };
const PART = /([½⅓⅔¼¾]|\$?\d+(?:\.\d+)?%?|[a-z]+-[a-z]+)/i;
/** A sentence with its numbers a little bigger, and its fractions written as in school: one number over the other. ("thirty-eight" is never broken in two.) */
export function Rich({ text }: { text: string }) {
  return <>{text.split(PART).map((t, i) => (i % 2 ? (SPLIT[t] ? <span key={i} class="s-agua__frac" role="img" aria-label={`${SPLIT[t][0]}/${SPLIT[t][1]}`}><i aria-hidden="true">{SPLIT[t][0]}</i><i aria-hidden="true">{SPLIT[t][1]}</i></span> : /[a-z]/i.test(t) ? <span key={i} class="s-agua__whole">{t}</span> : <b key={i} class="s-agua__num">{t}</b>) : t))}</>;
}
