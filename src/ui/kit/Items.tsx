import type { ComponentChildren, TargetedMouseEvent } from 'preact';
import { useId } from 'preact/hooks';
import { Icon, type IconName } from '../icons';
import type { Tone } from './Button';
import { cx, formatNumber } from './motion';
import { uiSound } from './sound';
import './items.css';

export type Rarity = 1 | 2 | 3 | 4;
export const RARITY_NAMES: Record<Rarity, string> = { 1: 'Común', 2: 'Especial', 3: 'Raro', 4: 'Legendario' };

export interface ItemTileProps {
  /** Thumbnail: an image URL (e.g. from renderThumb) or any node (an <Icon/>). */
  thumb?: string | ComponentChildren;
  /** Name, used as the accessible label and the optional caption. */
  label: string;
  showLabel?: boolean;
  rarity?: Rarity;
  /** "x3" bubble when > 1. */
  count?: number;
  isNew?: boolean;
  locked?: boolean;
  /** Shown as a check stamp + thicker ring. */
  selected?: boolean;
  /** Owned: small check tag (shop/collection grids). */
  owned?: boolean;
  /** Price chip under the tile (shop). */
  price?: number;
  priceIcon?: IconName;
  size?: 'sm' | 'md' | 'lg';
  onClick?: (e: TargetedMouseEvent<HTMLButtonElement>) => void;
  class?: string;
}

/** Square slot with rarity frame (1-4), count, "nuevo" dot, locked/selected/owned states. */
export function ItemTile({ thumb, label, showLabel, rarity = 1, count, isNew, locked, selected, owned, price, priceIcon = 'pearl', size = 'md', onClick, class: cls }: ItemTileProps) {
  const art =
    typeof thumb === 'string' ? <img class="k-item__img" src={thumb} alt="" draggable={false} loading="lazy" /> : thumb ?? <Icon name="sparkle" size="60%" />;
  const state = [RARITY_NAMES[rarity], locked && 'bloqueado', owned && 'ya lo tienes', count && count > 1 && `${count}`, isNew && 'nuevo'].filter(Boolean).join(', ');
  const body = (
    <>
      <span class="k-item__frame">
        <span class="k-item__art">{art}</span>
        {rarity === 4 && <span class="u-sparkle k-item__spark" aria-hidden="true" />}
        {locked && (
          <span class="k-item__lock" aria-hidden="true">
            <Icon name="lock" size={30} />
          </span>
        )}
        {count && count > 1 ? (
          <span class="k-item__count" aria-hidden="true">
            ×{count}
          </span>
        ) : null}
        {isNew && <span class="k-item__new" aria-hidden="true" />}
        {owned && !selected && (
          <span class="k-item__owned" aria-hidden="true">
            <Icon name="check" size={16} mono />
          </span>
        )}
        {selected && (
          <span class="k-item__sel" aria-hidden="true">
            <Icon name="check" size={20} mono />
          </span>
        )}
      </span>
      {showLabel && <span class="k-item__label">{label}</span>}
      {price != null && (
        <span class="k-item__price" aria-hidden="true">
          <Icon name={priceIcon} size={22} />
          {formatNumber(price)}
        </span>
      )}
    </>
  );
  const className = cx('k-item', `k-item--${size}`, `k-item--r${rarity}`, locked && 'is-locked', selected && 'is-selected', owned && 'is-owned', cls);
  const aria = `${label} (${state}${price != null ? `, ${price} perlas` : ''})`;
  return onClick ? (
    <button
      type="button"
      class={className}
      aria-label={aria}
      aria-pressed={selected}
      onClick={(e) => {
        uiSound(locked ? 'error' : 'tap');
        onClick(e);
      }}
    >
      {body}
    </button>
  ) : (
    <div class={className} role="img" aria-label={aria}>
      {body}
    </div>
  );
}

export interface AvatarFrameProps {
  /** Image URL (renderThumb) or any node. */
  src?: string;
  children?: ComponentChildren;
  /** Accessible name ("Tula"). */
  label?: string;
  size?: number;
  tone?: Tone;
  /** Level badge at the lower right. */
  level?: number;
  hud?: boolean;
  class?: string;
}

/** Round framed portrait with optional level badge. */
export function AvatarFrame({ src, children, label, size = 72, tone = 'lilac', level, hud, class: cls }: AvatarFrameProps) {
  return (
    <span class={cx('k-avatar', `tone-${tone}`, hud && 'k-hud', cls)} style={{ '--d': `${size}px` } as Record<string, string>} role={label ? 'img' : undefined} aria-label={label}>
      <span class="k-avatar__disc">{src ? <img src={src} alt="" draggable={false} /> : children}</span>
      {level != null && (
        <span class="k-avatar__lvl" aria-label={`Nivel ${level}`}>
          {level}
        </span>
      )}
    </span>
  );
}

export interface HeartsProps {
  /** 0..max, fractions allowed (2.5 = two and a half hearts). */
  value: number;
  max?: number;
  size?: number;
  /** Accessible prefix, e.g. "Amistad con Tula". */
  label?: string;
  class?: string;
}

const HEART_D = 'M12 20.6C12 20.6 3.3 15.4 3.3 9.3 3.3 6.3 5.5 4.2 8.1 4.2 9.9 4.2 11.3 5.2 12 6.7 12.7 5.2 14.1 4.2 15.9 4.2 18.5 4.2 20.7 6.3 20.7 9.3 20.7 15.4 12 20.6 12 20.6Z';

/** Friendship meter: hearts that fill left to right, partial fill supported. */
export function Hearts({ value, max = 5, size = 26, label = 'Amistad', class: cls }: HeartsProps) {
  const uid = 'h' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const v = Math.max(0, Math.min(max, value));
  return (
    <span class={cx('k-hearts', cls)} role="img" aria-label={`${label}: ${formatNumber(Math.round(v * 10) / 10)} de ${max} corazones`}>
      {Array.from({ length: max }, (_, i) => {
        const f = Math.max(0, Math.min(1, v - i));
        return (
          <svg key={i} class={cx('k-heart', f >= 1 && 'is-full')} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-${i}`}>
                <rect x="0" y="0" width={3.3 + 17.4 * f} height="24" />
              </clipPath>
              <clipPath id={`${uid}-${i}s`}>
                <path d={HEART_D} />
              </clipPath>
            </defs>
            <path d={HEART_D} class="k-heart__empty" />
            {f > 0 && (
              <g clip-path={`url(#${uid}-${i})`}>
                <g clip-path={`url(#${uid}-${i}s)`}>
                  <path d={HEART_D} class="k-heart__lip" />
                  <path d={HEART_D} class="k-heart__fill" transform="translate(0 -2.2)" />
                </g>
                <ellipse cx="8" cy="9" rx="1.7" ry="1.1" transform="rotate(-40 8 9)" class="k-heart__hi" />
              </g>
            )}
            <path d={HEART_D} class="k-heart__line" />
          </svg>
        );
      })}
    </span>
  );
}
