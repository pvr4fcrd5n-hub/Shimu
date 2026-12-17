import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from '../icons';
import { cx } from './motion';
import './state.css';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  /** Read by screen readers; shown under the dots when `showLabel`. */
  label?: string;
  showLabel?: boolean;
  class?: string;
}

/** Three bouncing pearls (rose, lemon, sky). */
export function Spinner({ size = 'md', label = 'Cargando…', showLabel, class: cls }: SpinnerProps) {
  return (
    <span class={cx('k-spin', `k-spin--${size}`, cls)} role="status">
      <span class="k-spin__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {showLabel ? <span class="k-spin__label">{label}</span> : <span class="u-sr-only">{label}</span>}
    </span>
  );
}

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  text?: string;
  /** Usually a <Button/>. */
  action?: ComponentChildren;
  class?: string;
}

/** Friendly "nothing here yet" block: big icon medallion, title, short text, action. */
export function EmptyState({ icon, title, text, action, class: cls }: EmptyStateProps) {
  return (
    <div class={cx('k-empty', cls)}>
      <span class="k-empty__medal" aria-hidden="true">
        <Icon name={icon} size={64} />
        <span class="u-sparkle" style={{ top: '4px', right: '2px' }} />
        <span class="u-sparkle" style={{ bottom: '14px', left: '-4px', width: '10px', height: '10px', animationDelay: '0.8s' }} />
      </span>
      <h3 class="k-empty__title">{title}</h3>
      {text && <p class="k-empty__text">{text}</p>}
      {action && <div class="k-empty__action">{action}</div>}
    </div>
  );
}
