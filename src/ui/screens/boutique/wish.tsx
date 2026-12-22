/**
 * "Lo quiero": the heart of the shops. `useToggle` puts or takes it off and says it plainly; `Heart` is
 * the round one on a card, `WishBox` the big one of a sheet (Boutique and Tito's Muebles).
 */
import { useRef } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { isWished } from '../../../core/wishes';
import { errorText } from '../../../core/selectors';
import { wishes } from '../../../core/catalogue';
import type { ItemId } from '../../../core/types';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, Icon, cx, toast } from '../../kit';
import { ItemPic, useOnce } from '../shop/parts';
import { whenShort, whenText } from './words';
import './boutique.css';

const sentence = (t: string): string => (t.endsWith('!') ? t : `${t}.`);

/** Puts the heart on one thing, or takes it off (`on` = it has it now). */
function useToggle(item: ItemId, on: boolean): () => void {
  const app = useApp();
  const once = useOnce(350);
  return once((): void => {
    const r = app.actions.wish(item, !on);
    if (!r.ok) {
      app.audio.sfx('error');
      toast({ text: errorText(r.error, 'wish'), icon: 'heart', tone: 'berry', id: 'wish' });
      return;
    }
    if (on) { app.audio.sfx('close'); return; }
    app.audio.sfx('chime');
    const game = app.game, save = game.store.get(), pid = save.activeProfile;
    const row = pid ? wishes(save, game.env(), pid).find(w => w.item === item) : undefined;
    if (row) toast({ text: sentence(whenText(row.when, row.clothes, row.level)), icon: 'heart', tone: 'berry', id: 'wish' });
  });
}

/** The heart in the corner of a card: a 52 px touch area around a small one. */
export function Heart({ item, name, on, class: cls }: { item: ItemId; name: string; on: boolean; class?: string }) {
  const toggle = useToggle(item, on);
  return (
    <button type="button" class={cx('bq-heart', on && 'is-on', cls)} aria-pressed={on} aria-label={on ? `${name}: quitar el corazón` : `${name}: lo quiero`}
      onClick={e => { e.stopPropagation(); toggle(); }} data-heart={item}>
      <span class="bq-heart__in" key={String(on)}><HeartShape /></span>
    </button>
  );
}

export function HeartShape() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6C5.6 16.4 2.6 12.9 2.6 9.1c0-2.9 2.2-5 4.8-5 1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.6 0 4.8 2.1 4.8 5 0 3.8-3 7.3-9.4 11.5Z" /></svg>;
}

/** The heart of a sheet, with when the thing comes. */
export function WishBox({ item }: { item: ItemId }) {
  const pid = useProfileId();
  const on = useSave((s, env) => { const p = pid ? s.profiles[pid] : undefined; return !!p && isWished(p, env, item); }, [pid, item]);
  const toggle = useToggle(item, on);
  const row = useSave((s, env) => (pid ? wishes(s, env, pid).find(w => w.item === item) ?? null : null), [pid, item]);
  const was = useRef(on);
  const fresh = on && !was.current;
  was.current = on;
  if (!on || !row) {
    return <Button variant="secondary" size="lg" block onClick={toggle} sound={false} class="bq-want" data-wish="off"><span class="bq-want__heart"><HeartShape /></span>¡Lo quiero!</Button>;
  }
  return (
    <div class={cx('bq-wished', fresh && 'is-fresh')} data-wish="on">
      <span class="bq-wished__heart"><HeartShape /></span>
      <span class="bq-wished__text"><b>Está en tus deseos</b>{sentence(whenText(row.when, row.clothes, row.level))}</span>
      <button type="button" class="bq-wished__off" onClick={toggle}>Quitar</button>
    </div>
  );
}

/** Three hearts: what the player wants, and when it comes. */
export function WishShelf({ onPick }: { onPick: (item: ItemId) => void }) {
  const pid = useProfileId();
  const list = useSave((s, env) => (pid ? wishes(s, env, pid) : []), [pid]);
  const empty = Math.max(0, CONFIG.wishes.max - list.length);
  return (
    <section class={cx('bq-wishes', !list.length && 'is-none')} aria-label="Mis deseos">
      <p class="bq-wishes__head"><b>Mis deseos</b><span>{list.length ? list.length > 1 ? 'Llegan de uno en uno y te esperan.' : 'Llega y te espera en su tienda.' : 'Toca un corazón: ¡mañana llega a la Boutique!'}</span></p>
      <div class="bq-wishes__row">
        {list.map(w => (
          <button type="button" key={w.item} class={cx('bq-wish', w.when.when === 'here' && 'is-here')} onClick={() => onPick(w.item)} aria-label={`${w.name}. ${whenText(w.when, w.clothes, w.level)}`} data-wish-item={w.item}>
            <ItemPic item={w.item} size={72} tone="berry"><span class="bq-wish__heart"><HeartShape /></span></ItemPic>
            <span class="bq-wish__name">{w.name}</span>
            <span class="bq-wish__when">{w.when.when === 'level' && <Icon name="lock" size={16} />}{whenShort(w.when, w.level)}</span>
          </button>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <span class="bq-wish is-empty" key={`e${i}`} aria-hidden="true"><span class="bq-wish__hole"><HeartShape /></span></span>
        ))}
      </div>
    </section>
  );
}
