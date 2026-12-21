/**
 * Little drawings for the Decorar tabs the icon set has no picture for (a rug, a picture frame, a path
 * of stones, a garden table) and the plain wallpaper / floor / fence / ground swatches. Illustrations:
 * they use the palette tokens.
 */

/** An oval rug with a fringe. */
export function RugGlyph({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <ellipse cx="16" cy="18" rx="14" ry="8.5" fill="var(--c-coral-lip)" />
      <ellipse cx="16" cy="16.5" rx="14" ry="8.5" fill="var(--c-coral)" />
      <ellipse cx="16" cy="16.5" rx="9.5" ry="5.4" fill="var(--c-cream)" />
      <ellipse cx="16" cy="16.5" rx="5" ry="2.8" fill="var(--c-rose)" />
      {[4, 8, 12, 16, 20, 24, 28].map(x => <line key={x} x1={x} y1="25" x2={x} y2="28" stroke="var(--c-coral-lip)" stroke-width="1.6" stroke-linecap="round" opacity={Math.abs(x - 16) > 10 ? 0 : 1} />)}
    </svg>
  );
}

/** A picture in a frame, hanging from a nail. */
export function FrameGlyph({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M10 9 L16 3.5 L22 9" fill="none" stroke="var(--c-cocoa)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="16" cy="3.5" r="1.6" fill="var(--c-honey-lip)" />
      <rect x="4" y="8" width="24" height="20" rx="3.5" fill="var(--c-honey)" />
      <rect x="7.5" y="11.5" width="17" height="13" rx="2" fill="var(--c-sky-soft)" />
      <path d="M8 24 L13.5 17.5 L17 21 L19.5 18.5 L24 24 Z" fill="var(--c-leaf)" />
      <circle cx="20.5" cy="14.6" r="1.9" fill="var(--c-lemon)" />
    </svg>
  );
}

/** Stepping stones through the grass. */
export function PathGlyph({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M3 17 C6 7 26 5 29 15 C31 25 8 30 3 17 Z" fill="var(--c-leaf)" />
      {([[22.5, 10.5, 4.4, 2.6], [15, 14.6, 4.9, 3], [19.6, 20.4, 5, 3.1], [10.2, 21.4, 4.2, 2.6]] as const).map(([x, y, rx, ry]) => (
        <g key={`${x}`}>
          <ellipse cx={x} cy={y + 1.4} rx={rx} ry={ry} fill="var(--c-violet)" opacity="0.75" />
          <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="var(--c-lilac-soft)" />
        </g>
      ))}
    </svg>
  );
}

/** The plain default wallpaper, floor, fence or ground, drawn as a little sample. */
export function PlainSwatch({ surface }: { surface: 'wall' | 'floor' | 'fence' | 'ground' }) {
  if (surface === 'fence') return (
    <svg viewBox="0 0 64 64" width="84%" height="84%" aria-hidden="true">
      <path d="M4 50 C14 45 50 45 60 50 L60 55 C48 60 16 60 4 55 Z" fill="var(--c-leaf)" />
      <rect x="5" y="28" width="54" height="5" rx="2.5" fill="var(--c-vanilla)" />
      <rect x="5" y="41" width="54" height="5" rx="2.5" fill="var(--c-vanilla)" />
      {[7, 19, 31, 43].map(x => <path key={x} d={`M${x} 52 V25 L${x + 4.5} 18 L${x + 9} 25 V52 Z`} fill="var(--c-cloud)" stroke="var(--c-paper-lip)" stroke-width="1.6" stroke-linejoin="round" />)}
    </svg>
  );
  if (surface === 'ground') return (
    <svg viewBox="0 0 64 64" width="82%" height="82%" aria-hidden="true">
      <path d="M6 30 L6 38 L32 56 L58 38 L58 30 L32 48 Z" fill="var(--c-honey-lip)" />
      <path d="M32 11 L59 30 L32 49 L5 30 Z" fill="var(--c-leaf)" stroke="var(--c-moss)" stroke-width="2" stroke-linejoin="round" />
      {[[22, 27], [36, 22], [41, 33], [29, 38]].map(([x, y]) => <path key={x} d={`M${x} ${y} l-2.4 -4 M${x} ${y} v-5 M${x} ${y} l2.4 -4`} stroke="var(--c-moss)" stroke-width="1.7" stroke-linecap="round" fill="none" />)}
    </svg>
  );
  return surface === 'wall' ? (
    <svg viewBox="0 0 64 64" width="78%" height="78%" aria-hidden="true">
      <rect x="10" y="6" width="44" height="46" rx="6" fill="var(--c-cream)" stroke="var(--c-paper-lip)" stroke-width="2" />
      <rect x="10" y="44" width="44" height="8" rx="3" fill="var(--c-vanilla)" />
      <rect x="6" y="52" width="52" height="7" rx="3.5" fill="var(--c-sand)" />
    </svg>
  ) : (
    <svg viewBox="0 0 64 64" width="80%" height="80%" aria-hidden="true">
      <path d="M32 12 L58 30 L32 48 L6 30 Z" fill="var(--c-sand)" stroke="var(--c-honey)" stroke-width="2" stroke-linejoin="round" />
      <path d="M19 21 L45 39 M45 21 L19 39" stroke="var(--c-honey)" stroke-width="1.6" opacity="0.55" />
      <path d="M6 30 L6 35 L32 53 L58 35 L58 30 L32 48 Z" fill="var(--c-honey)" />
    </svg>
  );
}
