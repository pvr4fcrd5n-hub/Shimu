/**
 * The pretend pesos of Shimu, all of our own design: round coins that grow with their value (lilac silver, rosy copper,
 * gold, gold with a silver rim), each with its own figure, and four notes with an island each. The number is always the
 * biggest thing on them.
 */
import { useId } from 'preact/hooks';
import type { JSX } from 'preact';

export const isNote = (v: number): boolean => v >= 20;
/** How wide each one is drawn (CSS px, at scale 1): the bigger the value, the bigger the coin. */
const WIDE: Record<number, number> = { 0.5: 44, 1: 46, 2: 50, 5: 54, 10: 58 };
export const coinWide = (v: number): number => WIDE[v] ?? 58;
/** How it is said by a reader: "moneda de 5", "billete de 20". */
export const moneyName = (v: number): string => (isNote(v) ? `billete de $${v}` : v === 0.5 ? 'moneda de 50 centavos' : `moneda de $${v}`);

type El = JSX.Element;
interface Metal { hi: string; face: string; low: string; rim: string; ink: string }
const LILAC: Metal = { hi: '#ffffff', face: '#ded7f0', low: '#b9aed8', rim: '#978ac0', ink: '#53467d' };
const METAL: Record<number, Metal> = {
  0.5: LILAC,
  1: { hi: '#ffe3d6', face: '#f7ab92', low: '#e08066', rim: '#bf5f49', ink: '#7c2c1c' },
  2: { hi: '#ffeccb', face: '#f9bd77', low: '#e5924a', rim: '#bf6d2a', ink: '#7a3d0b' },
  5: { hi: '#fff8cf', face: '#ffd756', low: '#f0ae2c', rim: '#c98613', ink: '#744600' },
  10: { hi: '#fffbd9', face: '#ffdf69', low: '#f2b231', rim: '#c98613', ink: '#744600' },
};
const STAR5 = 'M32 13.6L37.6 25.2 50.4 27 41.1 36 43.4 48.7 32 42.6 20.6 48.7 22.9 36 13.6 27 26.4 25.2Z';
/** The figure pressed into the middle of each coin. */
const FIGURE: Record<number, El> = {
  0.5: <path d="M32 13C37 21 45.5 27 45.5 36A13.5 13.5 0 0 1 18.5 36C18.5 27 27 21 32 13Z" />,
  1: <g><path d="M32 15C44 15 50 25 48.5 33L37.5 45.500H26.500L15.5 33C14 25 20 15 32 15Z" /><path d="M27 45.500H37L39 50H25Z" /></g>,
  2: <g><ellipse cx="32" cy="39.5" rx="11.5" ry="9.5" /><circle cx="17.5" cy="28.5" r="4.8" /><circle cx="26.5" cy="20" r="5.2" /><circle cx="37.5" cy="20" r="5.2" /><circle cx="46.5" cy="28.5" r="4.8" /></g>,
  5: <path d={STAR5} stroke-width="5" stroke-linejoin="round" />,
  10: <g>{[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} cx="32" cy="20.5" rx="6.6" ry="8.6" transform={`rotate(${a} 32 32)`} />)}</g>,
};

export function Coin({ value, scale = 1 }: { value: number; scale?: number }) {
  const u = 'm' + useId().replace(/[^a-zA-Z0-9]/g, ''), m = METAL[value] ?? METAL[10]!, big = value === 10, outer = big ? LILAC : m, w = Math.round(coinWide(value) * scale), text = value === 0.5 ? '50¢' : `${value}`;
  return (
    <svg class="s-agua__coin" viewBox="0 0 64 68" width={w} height={Math.round((w * 68) / 64)} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${u}a`} cx="0.36" cy="0.26" r="0.86"><stop offset="0" stop-color={m.hi} /><stop offset="0.42" stop-color={m.face} /><stop offset="1" stop-color={m.low} /></radialGradient>
        <linearGradient id={`${u}b`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color={outer.hi} /><stop offset="0.45" stop-color={outer.face} /><stop offset="1" stop-color={outer.low} /></linearGradient>
      </defs>
      <ellipse cx="32" cy="62.5" rx="24" ry="4.5" fill="#68509c" opacity="0.2" />
      <circle cx="32" cy="34.6" r="30" fill={outer.rim} />
      <circle cx="32" cy="31.5" r="30" fill={outer.rim} /><circle cx="32" cy="31.5" r="28.3" fill={`url(#${u}b)`} />
      {/* the little beads of the edge */}
      <circle cx="32" cy="31.5" r={big ? 25.4 : 25.8} fill="none" stroke={outer.rim} stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.01 5.06" opacity="0.62" />
      <circle cx="32" cy="32.2" r={big ? 21.8 : 22.8} fill={m.low} /><circle cx="32" cy="31.5" r={big ? 21.4 : 22.6} fill={`url(#${u}a)`} stroke={m.rim} stroke-width={big ? 1.6 : 1.1} stroke-opacity={big ? 0.8 : 0.45} />
      <g transform={big ? 'translate(4.8 4.7) scale(0.85)' : undefined}>
        <g transform="translate(0 1.2)" fill={m.hi} stroke={m.hi} opacity="0.75" stroke-width="0">{FIGURE[value]}</g><g fill={m.low} stroke={m.low} opacity="0.55" stroke-width="0">{FIGURE[value]}</g>
      </g>
      <text class="s-agua__money" x="32" y={value === 0.5 ? 39.5 : 42.6} font-size={value === 0.5 ? 21 : value === 10 ? 29 : 32} text-anchor="middle" fill={m.ink} stroke={m.hi} stroke-width="5">{text}</text>
      <path d="M11.5 24.500C14 16.5 20 11 27.5 9" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity="0.85" /><circle cx="10.6" cy="30" r="1.8" fill="#fff" opacity="0.8" />
    </svg>
  );
}

interface Paper { hi: string; face: string; low: string; rim: string; ink: string; sky: string; sea: string }
const PAPER: Record<number, Paper> = {
  20: { hi: '#ddfaf6', face: '#a5e8e3', low: '#74d0d0', rim: '#3fa5ad', ink: '#125b69', sky: '#e9fbff', sea: '#5cc9d2' },
  50: { hi: '#ffeaf3', face: '#ffc1da', low: '#f799bf', rim: '#d9649a', ink: '#8a2152', sky: '#fff3e6', sea: '#8fdbe0' },
  100: { hi: '#fff6d3', face: '#ffdf88', low: '#f9c253', rim: '#d6932a', ink: '#7a4600', sky: '#e2f5fb', sea: '#7cd3d8' },
  200: { hi: '#ecfbe6', face: '#b3e7b4', low: '#82cf92', rim: '#4a9f6d', ink: '#1a5c3d', sky: '#efe7ff', sea: '#8bbdee' },
};
/** The little island of each note, in a round window (0 … 48). */
const ISLAND: Record<number, El> = {
  // a palm and its hammock
  20: <g><ellipse cx="24" cy="38" rx="15" ry="5.5" fill="#f6d9a0" /><path d="M23 38C23 31 24.5 25 27.5 20" fill="none" stroke="#b98a6b" stroke-width="3.4" stroke-linecap="round" /><g fill="#59b97f"><path d="M27.5 20C21 14 14 16 11.5 22C17 19.5 22 20 27.5 20Z" /><path d="M27.5 20C26 12 32 7.5 38.5 9.500C35.5 13 32 16 27.5 20Z" /><path d="M27.5 20C34 16.5 40.5 19.5 41.5 26C37 22.5 32.5 21.5 27.5 20Z" /></g><circle cx="26.2" cy="21.8" r="1.9" fill="#9a6b4f" /></g>,
  // a round little house
  50: <g><ellipse cx="24" cy="38" rx="16" ry="5.5" fill="#9fdcae" /><rect x="16" y="25" width="16" height="13" rx="4.5" fill="#fff6e4" /><path d="M12.5 26.500C13.5 17.5 18 13.5 24 13.500S34.5 17.5 35.5 26.500C28 28.5 20 28.5 12.5 26.500Z" fill="#e86a9e" /><rect x="21.3" y="30" width="5.5" height="8" rx="2.7" fill="#9a6b4f" /><circle cx="19" cy="20.5" r="1.9" fill="#ffd9e8" /><circle cx="28.5" cy="19" r="2.3" fill="#ffd9e8" /><circle cx="37" cy="35" r="3.3" fill="#59b97f" /></g>,
  // the lighthouse
  100: <g><ellipse cx="24" cy="39" rx="15" ry="5" fill="#9fdcae" /><path d="M19.5 38.500L21 19H27L28.5 38.500Z" fill="#fff6e4" /><path d="M20.7 23.500H27.300L27.7 28.500H20.300Z" fill="#ff8f80" /><path d="M20 33H28.100L28.4 37.500H19.600Z" fill="#ff8f80" /><rect x="20.8" y="14" width="6.4" height="5.5" rx="1.6" fill="#ffe27a" /><path d="M19.5 14.500Q24 7.5 28.5 14.500Z" fill="#e86a9e" /><path d="M29 16.500L40 12.500V20.500Z" fill="#fff2b0" opacity="0.95" /></g>,
  // a hill of round trees and the moon
  200: <g><circle cx="35" cy="13" r="5" fill="#fff0a8" /><path d="M7 39C10 29 17 24.5 24 24.500S38 29 41 39C31 43.5 17 43.5 7 39Z" fill="#8fd6a0" /><rect x="15.7" y="27" width="2.6" height="7" rx="1.3" fill="#9a6b4f" /><circle cx="17" cy="23" r="6" fill="#59b97f" /><rect x="28.7" y="26" width="2.6" height="8" rx="1.3" fill="#9a6b4f" /><circle cx="30" cy="21" r="7" fill="#4fae7b" /><rect x="22.7" y="31" width="2.6" height="6" rx="1.3" fill="#9a6b4f" /><circle cx="24" cy="29" r="4.8" fill="#7fd494" /></g>,
};

export const NOTE_WIDE = 88;
export function Note({ value, wide = NOTE_WIDE }: { value: number; wide?: number }) {
  const u = 'n' + useId().replace(/[^a-zA-Z0-9]/g, ''), p = PAPER[value] ?? PAPER[20]!, text = `${value}`;
  return (
    <svg class="s-agua__note" viewBox="0 0 120 70" width={wide} height={Math.round((wide * 70) / 120)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${u}a`} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color={p.hi} /><stop offset="0.5" stop-color={p.face} /><stop offset="1" stop-color={p.low} /></linearGradient>
        <clipPath id={`${u}c`}><circle cx="32" cy="32" r="22" /></clipPath>
      </defs>
      <rect x="6" y="9" width="110" height="58" rx="12" fill="#68509c" opacity="0.2" />
      <rect x="2" y="5.5" width="116" height="58" rx="12" fill={p.rim} /><rect x="2" y="2.5" width="116" height="58" rx="12" fill={p.rim} /><rect x="4" y="4.5" width="112" height="54" rx="10.5" fill={`url(#${u}a)`} />
      <rect x="8" y="8.5" width="104" height="46" rx="7.5" fill="none" stroke={p.rim} stroke-width="1.8" stroke-dasharray="0.01 4.4" stroke-linecap="round" opacity="0.7" />
      <path d="M58 52C66 47 72 57 80 52S94 47 102 52" fill="none" stroke={p.hi} stroke-width="3" stroke-linecap="round" opacity="0.9" /><path d="M66 13.500C74 9.5 80 17.5 88 13.500S98 10.5 104 13.5" fill="none" stroke={p.hi} stroke-width="3" stroke-linecap="round" opacity="0.7" />
      <g clip-path={`url(#${u}c)`}><rect x="10" y="10" width="44" height="44" fill={p.sky} /><rect x="10" y="42" width="44" height="14" fill={p.sea} /><path d="M10 47C15 44 18 50 23 47S32 44 36 47 47 50 54 46" fill="none" stroke="#fff" stroke-width="1.8" opacity="0.8" /><g transform="translate(8 6.5)">{ISLAND[value]}</g></g>
      <circle cx="32" cy="32" r="22" fill="none" stroke={p.rim} stroke-width="2.4" /><circle cx="32" cy="32" r="20" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.7" />
      <text class="s-agua__money" x="84.5" y={value >= 100 ? 42 : 44} font-size={value >= 100 ? 27 : 36} text-anchor="middle" fill={p.ink} stroke={p.hi} stroke-width="5.5">{text}</text>
      <path d="M10 14C12 9.5 15 7.5 20 7.500H44" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity="0.85" />
    </svg>
  );
}

/** Whichever it is. `scale` 1 is as big as it lies on the plate. */
export const Money = ({ value, scale = 1 }: { value: number; scale?: number }) => (isNote(value) ? <Note value={value} wide={Math.round(NOTE_WIDE * scale)} /> : <Coin value={value} scale={scale} />);
