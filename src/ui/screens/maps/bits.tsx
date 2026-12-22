/** Small paper things of Mapas del tesoro, drawn by hand: a rolled map, an open one, the paw stamp, the string. */
import { useThumb } from '../../app/context';
import type { ItemId } from '../../../core/types';

const INK = '#6b4a38';
const RIBBON = ['#ef7a6a', '#4fb3bf', '#f2b84b', '#a58fe0', '#6fbf83'];

/** A paw in red ink, a little uneven, as a stamp leaves it. */
export function PawStamp({ class: cls }: { class?: string }) {
  return (
    <svg class={cls} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="#cf4337">
        <path d="M50 47c13 0 25 11 25 24 0 10-8 15-16 13-6-2-12-2-18 0-8 2-16-3-16-13 0-13 12-24 25-24Z" />
        <ellipse cx="21" cy="46" rx="8.5" ry="11.5" transform="rotate(-24 21 46)" /><ellipse cx="39" cy="27" rx="8.5" ry="12.5" transform="rotate(-7 39 27)" />
        <ellipse cx="62" cy="27" rx="8.5" ry="12.5" transform="rotate(7 62 27)" /><ellipse cx="80" cy="46" rx="8.5" ry="11.5" transform="rotate(24 80 46)" />
      </g>
      <path d="M50 3c27 0 47 19 47 46S78 97 51 97 3 78 3 51 22 3 50 3Z" fill="none" stroke="#cf4337" stroke-width="4.5" stroke-dasharray="58 5 34 4 80 6" stroke-linecap="round" />
      <g fill="#fff" opacity="0.32"><circle cx="43" cy="66" r="2.2" /><circle cx="58" cy="74" r="1.6" /><circle cx="37" cy="24" r="1.5" /><circle cx="64" cy="33" r="1.8" /><circle cx="52" cy="59" r="1.4" /></g>
    </svg>
  );
}

/** The clothes-peg that holds a map on the string. */
const Peg = () => (
  <g>
    <path d="M27.6 1.5h8.6l-.9 17h-6.7Z" fill="#e0ac76" stroke={INK} stroke-width="1.5" stroke-linejoin="round" />
    <path d="M27.9 9.2h8" stroke="#9aa0b5" stroke-width="2.2" /><path d="M32 3v14.6" stroke={INK} stroke-width="1" opacity="0.6" />
  </g>
);

/** A map still rolled, hanging from its peg; `seal`: it is the next one, closed with red wax. */
export function RolledMap({ n, seal }: { n: number; seal?: boolean }) {
  const c = RIBBON[(n - 1) % RIBBON.length], id = `s-maps-roll-${n}`;
  return (
    <svg viewBox="0 0 64 84" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="1"><stop offset="0" stop-color="#dcae6e" /><stop offset="0.3" stop-color="#fdf0cc" /><stop offset="0.7" stop-color="#f6dfae" /><stop offset="1" stop-color="#cf9f60" /></linearGradient></defs>
      <path d="M20 13.5c7-2 17-1.6 24 .2.8 20 .6 41-.3 62.6-7 2.4-16.6 2.6-23.6-.2-1-21-.9-42-.1-62.6Z" fill={`url(#${id})`} stroke={INK} stroke-width="1.8" stroke-linejoin="round" />
      <path d="M20 13.5c7 2.6 17 2.8 24 .2M20.3 76c7-3 16.6-3 23.4.2" fill="none" stroke={INK} stroke-width="1.4" opacity="0.7" />
      <ellipse cx="32" cy="76.6" rx="7" ry="2.5" fill="#c79657" stroke={INK} stroke-width="1.2" />
      <path d="M24.5 24v14M38.8 58v9" stroke="#c99a5b" stroke-width="1.2" stroke-linecap="round" opacity="0.7" />
      <path d="M19.3 43.2c8 2.4 17.6 2.4 25.3 0v7.2c-8 2.5-17.4 2.4-25.3 0Z" fill={c} stroke={INK} stroke-width="1.5" stroke-linejoin="round" />
      {!seal && <path d="M32 47c-4.6-5-9.6-4.4-8.8-.6.6 3 5.4 2.6 8.8.6 3.4 2 8.6 2.6 9.2-.4.8-3.8-4.4-4.8-9.2 0Zm-1 1.4-4.2 9 3.4-1.4 1.6 3 .6-10 1.8 9.4 1.8-2.6 3.2 1.4-4.4-8.8Z" fill={c} stroke={INK} stroke-width="1.3" stroke-linejoin="round" />}
      {seal && (
        <g>
          <path d="M32 34.6c4 .2 5 1.6 8 3.4 2.6 2.4 2.6 5 3.4 8.4-.4 3.6-1.4 5.4-3.6 8-2.8 2-5 2.8-8.4 2.8-3.4-.4-5.6-1.2-8-3.6-1.8-2.8-2.6-5-2.4-8.2.6-3.6 2-5.4 4.4-7.8 2.2-1.6 4-2.8 6.6-3Z" fill="#d8483d" stroke="#8e2a24" stroke-width="1.5" />
          <path d="M32 38.6a7.4 7.4 0 0 1 7.2 5" stroke="#ff9d8a" stroke-width="2" fill="none" stroke-linecap="round" />
          <g fill="#ffd9c9"><path d="M32 45.4c3 0 5 2.2 5 4.4 0 2.6-2.8 2-5 2s-5 .6-5-2c0-2.2 2-4.4 5-4.4Z" /><circle cx="26.8" cy="44.8" r="1.6" /><circle cx="30.2" cy="42.2" r="1.6" /><circle cx="33.9" cy="42.2" r="1.6" /><circle cx="37.3" cy="44.8" r="1.6" /></g>
        </g>
      )}
      <Peg />
    </svg>
  );
}

/** A solved map, open, with its treasure and the paw. */
export function OpenMap({ item }: { item: ItemId }) {
  const src = useThumb({ kind: 'item', item, size: 128 });
  return (
    <>
      <svg viewBox="0 0 64 84" aria-hidden="true">
        <path d="M5 14.6c9 .8 18-1.4 27-.6s18-.8 27.4.4c-1 20 1 39-.4 58.6-9 1.6-18-.6-27 .4s-18-.8-26.6-.2C6 53 3.6 34 5 14.6Z" fill="#fbeac0" stroke={INK} stroke-width="1.8" stroke-linejoin="round" />
        <path d="M5 28c5 2 8 7 7 13s1 9-3 13M59 24c-6 2-9 5-9 10s5 8 9 8M24 73c1-6 8-8 14-6s9 3 12 6" fill="#bfe0d9" stroke="#8fbfc0" stroke-width="1.2" opacity="0.9" />
        <path d="M14 64c5-1 6-6 12-6" stroke="#a5673f" stroke-width="1.8" stroke-dasharray="0.4 4" stroke-linecap="round" fill="none" />
        <Peg />
      </svg>
      {src && <img src={src} alt="" draggable={false} />}
      <PawStamp class="s-maps__mini-paw" />
    </>
  );
}

/** The string between two nails, sagging a little. */
export const Rope = () => (
  <svg class="s-maps__rope" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 4C90 18 310 18 400 4" fill="none" stroke="#a97c4f" stroke-width="4.5" vector-effect="non-scaling-stroke" /><path d="M0 4C90 18 310 18 400 4" fill="none" stroke="#e8c794" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke" />
  </svg>
);

/** The little scroll that opens the map again. */
export const Scroll = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M13 15c12-2.4 27 1.6 38-.6.8 11-.8 23 .4 34-12 2.2-26-1.6-38 .4-1.4-11 .6-23-.4-33.8Z" fill="#fbeac0" stroke={INK} stroke-width="2.4" stroke-linejoin="round" />
    <path d="M19 37c2-9 9-14 16-12 8 2 12 8 8 13-5 6-22 8-24-1Z" fill="#b9d99a" stroke={INK} stroke-width="1.8" />
    <path d="M24 38c4-1 4-6 9-6" stroke="#8a5e45" stroke-width="2.4" stroke-dasharray="0.4 4.2" stroke-linecap="round" fill="none" /><path d="m36 28 6 6m0-6-6 6" stroke="#d93f36" stroke-width="3.4" stroke-linecap="round" />
    {[11, 53].map(y => <g key={y}><rect x="8" y={y - 5} width="48" height="10" rx="5" fill="#eccb8f" stroke={INK} stroke-width="2.4" /><path d={`M15 ${y - 1.5}h26`} stroke="#fff4d6" stroke-width="2.2" stroke-linecap="round" /></g>)}
  </svg>
);
