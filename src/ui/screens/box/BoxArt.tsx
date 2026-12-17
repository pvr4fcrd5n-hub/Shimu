/**
 * The gift box illustration (original): a chubby box with a little face, a ribbon and a bow.
 * The lid is its own group so it can wobble on each tap and fly off when the box opens.
 * Colours come from CSS custom properties set per tier in Box.css.
 */
import { cx } from '../../kit';
import './BoxArt.css';

export interface BoxArtProps {
  /** 0 idle, 1–2 after taps (more excited), 3 = open (lid gone). */
  level: number;
  class?: string;
}

export function BoxArt({ level, class: cls }: BoxArtProps) {
  const open = level >= 3;
  return (
    <svg class={cx('s-box-art', `is-l${Math.min(level, 3)}`, cls)} viewBox="0 0 200 200" aria-hidden="true">
      <ellipse class="s-box-art__shadow" cx="100" cy="186" rx="70" ry="9" />
      {/* inside of the box, seen once the lid is off */}
      <g class="s-box-art__inside">
        <path d="M34 92 Q100 74 166 92 L166 104 L34 104 Z" />
      </g>
      <g class="s-box-art__body">
        <rect class="s-box-art__lip" x="30" y="94" width="140" height="90" rx="18" />
        <rect class="s-box-art__face" x="30" y="90" width="140" height="88" rx="18" />
        <circle class="s-box-art__dot" cx="52" cy="160" r="5" />
        <circle class="s-box-art__dot" cx="150" cy="114" r="4" />
        <circle class="s-box-art__dot" cx="58" cy="112" r="3.5" />
        <circle class="s-box-art__dot" cx="146" cy="162" r="5.5" />
        <rect class="s-box-art__ribbon" x="88" y="90" width="24" height="88" />
        <rect class="s-box-art__ribbon-hi" x="92" y="90" width="5" height="88" rx="2" />
        {/* little face */}
        <g class="s-box-art__mood">
          {level === 0 ? (
            <>
              <path class="s-box-art__eye-closed" d="M62 136 q7 6 14 0" />
              <path class="s-box-art__eye-closed" d="M124 136 q7 6 14 0" />
            </>
          ) : (
            <>
              <circle class="s-box-art__eye" cx="69" cy="135" r={level >= 2 ? 6.5 : 5.5} />
              <circle class="s-box-art__eye" cx="131" cy="135" r={level >= 2 ? 6.5 : 5.5} />
              <circle class="s-box-art__eye-hi" cx="71" cy="132.5" r="2" />
              <circle class="s-box-art__eye-hi" cx="133" cy="132.5" r="2" />
            </>
          )}
          <ellipse class="s-box-art__cheek" cx="56" cy="148" rx="8" ry="5" />
          <ellipse class="s-box-art__cheek" cx="144" cy="148" rx="8" ry="5" />
        </g>
        {level >= 2
          ? <path class="s-box-art__mouth" d="M84 148 Q100 172 116 148 Z" />
          : <path class="s-box-art__smile" d={level >= 1 ? 'M82 150 q18 16 36 0' : 'M88 151 q12 9 24 0'} />}
      </g>
      <g class={cx('s-box-art__lid', open && 'is-off')}>
        <rect class="s-box-art__lid-lip" x="20" y="68" width="160" height="32" rx="13" />
        <rect class="s-box-art__lid-face" x="20" y="64" width="160" height="30" rx="13" />
        <rect class="s-box-art__lid-hi" x="32" y="69" width="50" height="6" rx="3" />
        <rect class="s-box-art__ribbon" x="86" y="64" width="28" height="32" />
        <path class="s-box-art__bow" d="M100 62 C82 34 52 38 60 56 C66 68 88 66 100 62 Z" />
        <path class="s-box-art__bow" d="M100 62 C118 34 148 38 140 56 C134 68 112 66 100 62 Z" />
        <path class="s-box-art__bow-tail" d="M96 64 L82 84 L92 82 L96 90 L100 66 Z" />
        <path class="s-box-art__bow-tail" d="M104 64 L118 84 L108 82 L104 90 L100 66 Z" />
        <circle class="s-box-art__knot" cx="100" cy="61" r="9" />
      </g>
    </svg>
  );
}
