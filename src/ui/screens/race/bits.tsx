/** Small pieces of the race's cards. */
import type { NpcId } from '../../../core/types';
import type { RaceCartId } from '../../../core/race';
import { useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';

export const placeText = (n: number): string => `${n}.º`;

export function Face({ who, size = 96 }: { who: NpcId; size?: number }) {
  const src = useThumb({ kind: 'npc', npc: who, size });
  return src ? <img src={src} alt="" draggable={false} /> : null;
}

export function CartPic({ cart, size = 128 }: { cart: RaceCartId; size?: number }) {
  const src = useThumb({ kind: 'cart', cart, size });
  return src ? <img src={src} alt="" draggable={false} /> : <Icon name="cart" size={34} />;
}

export function Stars({ n, size = 28, pop }: { n: number; size?: number; pop?: boolean }) {
  return (
    <span class={cx('s-race__stars', pop && 'is-pop')} role="img" aria-label={`${n} de 3 estrellas`}>
      {[1, 2, 3].map(i => <i key={i} class={cx(i <= n && 'is-on')} style={{ '--i': i }}><Icon name="star" size={size} /></i>)}
    </span>
  );
}
