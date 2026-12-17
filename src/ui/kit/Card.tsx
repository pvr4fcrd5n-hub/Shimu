import type { ComponentChildren, CSSProperties, HTMLAttributes } from 'preact';
import { useId } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import { IconButton, type Tone } from './Button';
import { cx } from './motion';
import './card.css';

export interface CardProps {
  children?: ComponentChildren;
  tone?: Tone;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Over the world: white outline + lilac shadow. */
  hud?: boolean;
  /** Dashed seam sewn inside the edge (use sparingly). */
  stitched?: boolean;
  /** Bouncy enter animation on mount. */
  enter?: boolean;
  class?: string;
  style?: CSSProperties | string;
  id?: string;
  role?: HTMLAttributes<HTMLDivElement>['role'];
  'aria-label'?: string;
}

/** Cream paper card with a thick soft lilac lip. */
export function Card({ children, tone, padding = 'md', hud, stitched, enter, class: cls, style, ...rest }: CardProps) {
  return (
    <div {...rest} class={cx('k-card', `k-card--p-${padding}`, tone && tone !== 'paper' && `tone-${tone} k-card--tinted`, hud && 'k-hud', stitched && 'k-card--stitched', enter && 'u-enter', cls)} style={style}>
      {children}
    </div>
  );
}

export interface PanelProps {
  title: string;
  icon?: IconName;
  /** Tone of the round icon medallion in the header. */
  iconTone?: Tone;
  /** Shows the round close button. */
  onClose?: () => void;
  closeLabel?: string;
  /** Usually a <Tabs/>: sits under the title, does not scroll. */
  tabs?: ComponentChildren;
  /** Right side of the header (chips…). */
  headerExtra?: ComponentChildren;
  /** Sticky bottom area (actions). */
  footer?: ComponentChildren;
  children?: ComponentChildren;
  enter?: boolean;
  class?: string;
  style?: CSSProperties | string;
}

/**
 * Titled paper panel (Misiones, Mochila, Ropa…). Fills the height its parent
 * gives it; the body scrolls, header/tabs/footer stay put.
 */
export function Panel({ title, icon, iconTone = 'berry', onClose, closeLabel = 'Cerrar', tabs, headerExtra, footer, children, enter = true, class: cls, style }: PanelProps) {
  const id = useId();
  return (
    <section class={cx('k-panel', enter && 'u-enter', cls)} style={style} aria-labelledby={`${id}-t`}>
      <header class="k-panel__head">
        {icon && (
          <span class={cx('k-panel__medal', `tone-${iconTone}`)} aria-hidden="true">
            <Icon name={icon} size={34} />
          </span>
        )}
        <h2 class="k-panel__title" id={`${id}-t`}>
          {title}
        </h2>
        {headerExtra && <div class="k-panel__extra">{headerExtra}</div>}
        {onClose && <IconButton icon="close" label={closeLabel} size="sm" onClick={onClose} class="k-panel__close" sound="close" />}
      </header>
      {tabs && <div class="k-panel__tabs">{tabs}</div>}
      <div class="k-panel__body u-scroll">{children}</div>
      {footer && <footer class="k-panel__foot">{footer}</footer>}
    </section>
  );
}
