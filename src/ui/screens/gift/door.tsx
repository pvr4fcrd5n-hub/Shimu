/**
 * The small ways into the wrapping table from other screens. Nothing shows for somebody who plays alone, nor for a
 * thing that nobody can be given now.
 */
import { gifts } from '../../../core/selectors';
import { giftable } from '../../../core/gifts';
import type { ItemId, ProfileId } from '../../../core/types';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, Icon, cx } from '../../kit';
import './door.css';

/** A strip of wrapping paper with a bow: "Envolverle un regalo". `replace`: instead of the screen it stands on. */
export function GiftStrip({ to, replace, class: cls }: { to: ProfileId; replace?: boolean; class?: string }) {
  const app = useApp();
  const known = useSave(s => !!s.profiles[to] && s.activeProfile !== to, [to]);
  if (!known) return null;
  return (
    <button type="button" class={cx('gf-strip', cls)} data-gift-to={to} aria-label="Envolverle un regalo" onClick={() => { app.audio.sfx('tap'); if (replace) app.ui.replace('gift', { to }); else app.ui.open('gift', { to }); }}>
      <Icon name="gift" size={34} /><span><i>Envolverle un </i>regalo</span><Icon name="next" size={22} mono />
    </button>
  );
}

/** Under a thing of a shop: "Regalárselo a Sol", or "Regalar" when there are several to choose from. `before`: close the sheet it stands on. */
export function GiveThing({ item, before }: { item: ItemId; before: () => void }) {
  const app = useApp();
  const pid = useProfileId();
  const who = useSave((s, env) => {
    if (!pid || s.order.length < 2 || !giftable(env.data.items[item])) return null;
    const all = gifts(s, env, pid).siblings;
    return all.some(t => [...t.wishes, ...t.today].some(r => r.item === item && r.canBuy)) ? all.map(t => t.card) : null;
  }, [pid, item]);
  if (!who?.length) return null;
  const one = who.length === 1 ? who[0]! : null;
  return <Button variant="secondary" size="sm" icon="gift" class="gf-give" data-give={item} onClick={() => { before(); app.ui.open('gift', { item, ...(one ? { to: one.id } : {}) }); }}>{one ? `Regalárselo a ${one.name}` : 'Regalar'}</Button>;
}
