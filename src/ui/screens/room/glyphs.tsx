/**
 * Little drawings for the Decorar tabs the icon set has no picture for (a rug, a picture frame) and
 * the plain wallpaper / floor swatches. Illustrations: they use the palette tokens.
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

/** The plain default wallpaper or floor, drawn as a little sample. */
export function PlainSwatch({ surface }: { surface: 'wall' | 'floor' }) {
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
