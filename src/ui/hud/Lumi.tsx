/**
 * Lumi, the island guide: a chubby, slightly tilted five-point star with rounded tips, a tiny curl
 * on top, small dot eyes, pink cheeks and a small smile. Original design (no resemblance to any
 * existing mascot). Pure SVG, coloured from the palette tokens in lumi.css.
 *
 *   <Lumi mood="cheer" size={72} />
 */
import type { ComponentChildren } from 'preact';
import { cx } from '../kit';
import './lumi.css';

export type LumiMood = 'happy' | 'cheer' | 'sleepy' | 'dizzy';

export interface LumiProps {
  mood?: LumiMood;
  /** px (default 64). */
  size?: number;
  /** Gentle floating bob (default true; off under reduced motion). */
  bob?: boolean;
  /** Soft yellow halo behind (nice over the world and on celebrations). */
  glow?: boolean;
  /** Other eyes and mouth in place of the mood's (the scenes of the story: ../screens/story/Faces.tsx). */
  face?: ComponentChildren;
  class?: string;
  /** Accessible name; omit for decoration. */
  label?: string;
}

/** Star outline points (centre 50,54; chubby: inner radius 0.58 of the outer). */
function starPoints(cx0: number, cy0: number, R: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${(cx0 + Math.cos(a) * rad).toFixed(2)},${(cy0 + Math.sin(a) * rad).toFixed(2)}`);
  }
  return pts.join(' ');
}

const STAR = starPoints(50, 55, 33, 19);

export function Lumi({ mood = 'happy', size = 64, bob = true, glow, face, class: cls, label }: LumiProps) {
  return (
    <span
      class={cx('lumi', `lumi--${mood}`, bob && 'lumi--bob', cls)}
      style={{ width: `${size}px`, height: `${size}px` }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} class="lumi__svg">
        {glow && <circle cx="50" cy="54" r="46" class="lumi__glow" />}
        <g class="lumi__star">
          {/* the tiny curl on the top point */}
          <path d="M50 21 C47 13 50 6 56 6 C61 6 62 12 58 14" class="lumi__curl" />
          {/* lip (toy-like darker edge) then the face */}
          <polygon points={STAR} class="lumi__lip" transform="translate(0 3.2)" />
          <polygon points={STAR} class="lumi__body" />
          <ellipse cx="38" cy="40" rx="7" ry="4.2" transform="rotate(-30 38 40)" class="lumi__shine" />
          <ellipse cx="34.5" cy="63.5" rx="5.2" ry="3.4" class="lumi__cheek" />
          <ellipse cx="65.5" cy="63.5" rx="5.2" ry="3.4" class="lumi__cheek" />
          {face}
          {!face && mood === 'happy' && (
            <>
              <g class="lumi__eyes">
                <ellipse cx="41" cy="55" rx="3.3" ry="4.2" class="lumi__ink" />
                <ellipse cx="59" cy="55" rx="3.3" ry="4.2" class="lumi__ink" />
                <circle cx="42.2" cy="53.4" r="1.2" class="lumi__spark" />
                <circle cx="60.2" cy="53.4" r="1.2" class="lumi__spark" />
              </g>
              <path d="M45.5 64.5 Q50 69 54.5 64.5" class="lumi__line" />
            </>
          )}
          {!face && mood === 'cheer' && (
            <>
              <path d="M37 56.5 Q41 50.5 45 56.5" class="lumi__line" />
              <path d="M55 56.5 Q59 50.5 63 56.5" class="lumi__line" />
              <path d="M44.5 62.5 Q50 63.5 55.5 62.5 Q55 70.5 50 70.5 Q45 70.5 44.5 62.5 Z" class="lumi__mouth" />
              <ellipse cx="50" cy="68" rx="2.8" ry="1.6" class="lumi__tongue" />
            </>
          )}
          {!face && mood === 'dizzy' && (
            <>
              <path d="M41 55 m0 -0.4 a1.3 1.3 0 0 1 1.3 1.6 a2.6 2.6 0 0 1 -4.6 -1 a4 4 0 0 1 7.2 -1.6 a5.4 5.4 0 0 1 -1.4 6.6" class="lumi__line" />
              <path d="M59 55 m0 -0.4 a1.3 1.3 0 0 0 -1.3 1.6 a2.6 2.6 0 0 0 4.6 -1 a4 4 0 0 0 -7.2 -1.6 a5.4 5.4 0 0 0 1.4 6.6" class="lumi__line" />
              <path d="M43.5 67 q2.2 -3 4.3 0 t4.3 0 t4.3 0" class="lumi__line" />
            </>
          )}
          {!face && mood === 'sleepy' && (
            <>
              <path d="M37 54 Q41 58 45 54" class="lumi__line" />
              <path d="M55 54 Q59 58 63 54" class="lumi__line" />
              <ellipse cx="50" cy="65.5" rx="2.4" ry="2" class="lumi__mouth" />
            </>
          )}
        </g>
        {mood === 'cheer' && (
          <g class="lumi__twinkles">
            <path d="M12 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" class="lumi__twinkle" />
            <path d="M86 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" class="lumi__twinkle lumi__twinkle--b" />
            <path d="M88 74 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4z" class="lumi__twinkle lumi__twinkle--c" />
          </g>
        )}
        {mood === 'sleepy' && (
          <g class="lumi__zz">
            <text x="76" y="30">z</text>
            <text x="85" y="18" class="lumi__z2">z</text>
          </g>
        )}
      </svg>
    </span>
  );
}
