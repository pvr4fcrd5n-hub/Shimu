/** Shared by everything that shows a potion: Mora's cauldron (Potions), the Mochila and the HUD. */
import type { ItemId } from '../../../core/types';
import type { App } from '../../app/context';
import { useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';

/** Whole minutes left of an effect ("1" until it is really over). */
export const minutesLeft = (ms: number): number => Math.max(1, Math.round(ms / 60_000));

/**
 * Drink a bottle: back to the island, where everybody can see what it does (the bridge starts the
 * effect once nothing covers the world). False when it could not be drunk.
 */
export function drink(app: App, item: ItemId): boolean {
  const r = app.actions.drinkPotion(item);
  if (!r.ok) { app.ok(r); return false; }
  app.audio.sfx('drink');
  app.ui.home();
  return true;
}

/** The 3D picture of a bottle. `dim`: not known yet (its shape only). */
export function BottlePic({ item, size, dim, class: cls }: { item: ItemId; size: number; dim?: boolean; class?: string }) {
  const thumb = useThumb({ kind: 'item', item, size: Math.round(size * 1.6) });
  return (
    <span class={cx('s-brew__bottle', dim && 'is-dim', cls)} style={{ '--d': `${size}px` } as Record<string, string>} aria-hidden="true">
      {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="potion" size={Math.round(size * 0.6)} />}
    </span>
  );
}
