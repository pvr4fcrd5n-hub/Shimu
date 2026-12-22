/**
 * The face of Ultravioleta. She has the drop of the seven colours in mother-of-pearl, and a six-petal flower on her
 * head whose secret drawing glows (Faces.tsx gives the eyes and the mouth: `children`).
 *   whole    mother-of-pearl: moon white and lilac, with a breath of mint, pink and gold that drifts over her; the flower
 *            is deep violet with a pink heart on every petal, as in the world (engine/story/petals.ts)
 *   lines    an outline of short dashes that walk slowly, two shy eyes and a touch of cheeks
 *   unseen   a fainter outline with a soft "?": somebody is there, and nobody sees her
 */
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Feel } from '../../../data/campaign/types';
import { cx } from '../../kit';
import './ultra.css';

export type UltraLook = 'whole' | 'lines' | 'unseen';

const DROP = 'M50 24 C69 24 84 38 84 57 C84 76 69 88 50 88 C31 88 16 76 16 57 C16 38 31 24 50 24 Z';
const PETAL = 'M0 -2 C-6.4 -5 -7.6 -13.5 0 -16.6 C7.6 -13.5 6.4 -5 0 -2 Z';
/** A petal's secret drawing: a heart with its round side out. */
const HEART = 'M0 -7.6 C-5.2 -10.2 -4.7 -15.1 -1.9 -15.1 C-0.8 -15.1 0 -14.3 0 -13.4 C0 -14.3 0.8 -15.1 1.9 -15.1 C4.7 -15.1 5.2 -10.2 0 -7.6 Z';
const TURNS = [0, 60, 120, 180, 240, 300];
/** The outline of the whole flower: six round bumps. */
const BLOOM = TURNS.map((a, i) => {
  const at = (deg: number, r: number): string => { const q = ((deg - 90) * Math.PI) / 180; return `${(Math.cos(q) * r).toFixed(2)} ${(Math.sin(q) * r).toFixed(2)}`; };
  return `${i ? '' : `M${at(a - 30, 7.4)} `}C${at(a - 31, 22)} ${at(a + 31, 22)} ${at(a + 30, 7.4)}`;
}).join(' ') + ' Z';
let uid = 0;

export function UltraFace({ look, feel, size, class: cls, children }: { look: UltraLook; feel: Feel; size: number; class?: string; children: ComponentChildren }) {
  const id = useMemo(() => `ultra${uid++}`, []);
  const url = (k: string): string => `url(#${id}${k})`;
  const cheeks = feel !== 'shy' && <><ellipse cx="32.5" cy="64" rx="5.2" ry="3.4" class="lumi__cheek" /><ellipse cx="67.5" cy="64" rx="5.2" ry="3.4" class="lumi__cheek" /></>;
  return (
    <span class={cx('f-face', 'f-face--ultra', `is-${look}`, cls)} data-feel={look === 'unseen' ? 'happy' : feel} data-look={look} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        {look === 'whole' && (
          <defs>
            <linearGradient id={`${id}b`} x1="0.15" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#CDBBFF" /><stop offset="0.45" stop-color="#EDE3FF" /><stop offset="1" stop-color="#E9FBFF" /></linearGradient>
            {(['#A9F5DC', '#FFB9E4', '#FFE9A8'] as const).map((c, k) => <radialGradient key={c} id={`${id}t${k}`}><stop offset="0" stop-color={c} stop-opacity="0.95" /><stop offset="1" stop-color={c} stop-opacity="0" /></radialGradient>)}
            <clipPath id={`${id}c`}><path d={DROP} /></clipPath>
          </defs>
        )}
        {look !== 'whole' && <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff" /><circle cx="67" cy="25" r="18.5" fill="#000" /></mask>}
        <g class="f-face__body">
          {look === 'whole' ? (
            <>
              <path d={DROP} class="u-lip" transform="translate(0 4)" />
              <path d={DROP} fill={url('b')} />
              <g clip-path={url('c')}>
                <g class="u-tides">
                  <ellipse cx="26" cy="72" rx="27" ry="21" fill={url('t0')} />
                  <ellipse cx="80" cy="50" rx="25" ry="25" fill={url('t1')} />
                  <ellipse cx="54" cy="90" rx="26" ry="15" fill={url('t2')} />
                </g>
              </g>
              <ellipse cx="31" cy="42" rx="6.5" ry="4" transform="rotate(-35 31 42)" class="lumi__shine" />
              {cheeks}{children}
            </>
          ) : (
            <>
              <g mask={url('m')}><path d={DROP} class="u-line" /></g>
              {look === 'lines' ? <>{cheeks}{children}</> : <path d="M41.5 51.5 C41 43 59 42 59 51.5 C59 58 50.5 57.5 50.5 65 M50.5 73.4 V73.8" class="u-what" />}
            </>
          )}
          <g transform="translate(67 25) rotate(18)">
            {look === 'whole' ? (
              <>
                {TURNS.map(a => <path key={a} d={PETAL} transform={`rotate(${a}) translate(0 1.2) scale(1.12)`} class="u-petal" />)}
                <g class="u-ink">{TURNS.map(a => <path key={a} d={HEART} transform={`rotate(${a})`} />)}</g>
                <circle r="4.6" class="u-heart" />
              </>
            ) : <><path d={BLOOM} class="u-line is-flower" />{look === 'lines' && <circle r="3.4" class="u-line is-flower" />}</>}
          </g>
        </g>
      </svg>
    </span>
  );
}
