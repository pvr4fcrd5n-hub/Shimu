import type { ComponentChildren } from 'preact';
import { cx } from './motion';
import './hud.css';

export interface HudLayerProps {
  /** Chips (pearls, stars, level). Wraps to two rows on narrow phones. */
  topLeft?: ComponentChildren;
  /** Round buttons (mail, settings). */
  topRight?: ComponentChildren;
  /** Above the dock: the "next quest" card. */
  bottomCard?: ComponentChildren;
  /** The bottom navigation (<Dock/>). */
  dock?: ComponentChildren;
  /** Round world action (<ActionButton/>), lower right. */
  action?: ComponentChildren;
  /** Anything else, positioned by you (speech bubble, coachmarks…). */
  children?: ComponentChildren;
  class?: string;
}

/**
 * Safe-area aware HUD frame over the 3D canvas. The layer itself lets taps
 * through to the world; only the pieces you put in the slots catch them.
 * Phone portrait: two short rows on top, card + dock at the bottom.
 * Tablet/desktop: one top row, dock centred, action at the right of the dock.
 * Phone held sideways: one low bar, dock at the left and card at the right, action above its
 * right end (the player in the middle of the screen stays in view).
 */
export function HudLayer({ topLeft, topRight, bottomCard, dock, action, children, class: cls }: HudLayerProps) {
  return (
    <div class={cx('k-hudlayer', cls)}>
      <div class="k-hudlayer__top">
        <div class="k-hudlayer__tl">{topLeft}</div>
        <div class="k-hudlayer__tr">{topRight}</div>
      </div>
      <div class="k-hudlayer__mid">{children}</div>
      <div class="k-hudlayer__bottom">
        {action && <div class="k-hudlayer__action">{action}</div>}
        {bottomCard && <div class="k-hudlayer__card">{bottomCard}</div>}
        {dock && <div class="k-hudlayer__dock">{dock}</div>}
      </div>
    </div>
  );
}
