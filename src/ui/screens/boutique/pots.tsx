/** The things of the craft table, drawn: a pot of paint seen from above, a splash, a drop and a brush. */
import type { Hex } from '../../../core/types';
import { cx } from '../../kit';

/** A round pot: cream rim, the paint with its shine; `lid` = the piece's own colour (a little shirt tag). */
export function Pot({ hex, size, class: cls }: { hex: Hex; size?: number; class?: string }) {
  return (
    <span class={cx('bq-pot', cls)} style={{ '--paint': hex, ...(size ? { '--pot': `${size}px` } : {}) } as Record<string, string>} aria-hidden="true">
      <span class="bq-pot__paint" />
    </span>
  );
}

export function Splat({ hex, class: cls }: { hex: Hex; class?: string }) {
  return (
    <svg viewBox="0 0 100 100" class={cx('bq-splat', cls)} aria-hidden="true">
      <path fill={hex} d="M49 17c7 0 8-9 14-9s7 8 4 13c-2 5 3 9 9 7 6-3 14-1 13 5s-8 7-10 12 3 8 9 10 6 11-1 12-11-2-14 3 1 9 1 15-8 9-12 4-6-9-12-8-6 9-12 11-10-3-8-9 3-9-2-12-11 1-16-3-3-11 3-12 11-2 12-7-6-8-7-14 5-9 11-6 8 6 12 2 1-14 6-14Z" />
      <circle fill={hex} cx="14" cy="24" r="5" /><circle fill={hex} cx="88" cy="82" r="5.5" /><circle fill={hex} cx="24" cy="87" r="4" />
      <path fill="#fff" opacity=".45" d="M37 33c4-4 11-5 14-3s-2 4-6 5-6 6-9 5-2-4 1-7Z" />
    </svg>
  );
}

export function Drop({ hex, class: cls }: { hex: Hex; class?: string }) {
  return (
    <svg viewBox="0 0 24 30" class={cls} aria-hidden="true">
      <path fill={hex} stroke="#FFFBF1" stroke-width="2.6" stroke-linejoin="round" d="M12 2.4C15.6 8 20.6 13 20.6 18.6a8.6 8.6 0 0 1-17.2 0C3.4 13 8.4 8 12 2.4Z" />
      <path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".75" d="M7.8 18.4c0 2.3 1.2 4 3 4.8" />
    </svg>
  );
}

/** A brush with its tip in a colour. */
export function Brush({ hex, class: cls }: { hex: Hex; class?: string }) {
  return (
    <svg viewBox="0 0 30 84" class={cls} aria-hidden="true">
      <path fill="#F2B98C" stroke="#C98B62" stroke-width="1.6" d="M12.4 4c.6-3 4.6-3 5.2 0l2.2 41h-9.6Z" />
      <path fill="#FFE27A" d="M11.3 24h7.4l.5 8h-8.4Z" />
      <path fill="#D6CCE2" stroke="#B4A7CC" stroke-width="1.4" d="M9.6 44h10.8l1.2 11H8.4Z" />
      <path fill={hex} stroke="#FFFBF1" stroke-width="2" stroke-linejoin="round" d="M8 55h14c3 9-1 14-7 25C9 69 5 64 8 55Z" />
      <path fill="#fff" opacity=".5" d="M11 58c-1 4 0 7 2 10-3-3-4-6-2-10Z" />
    </svg>
  );
}
