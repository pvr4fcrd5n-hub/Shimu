/**
 * Catálogo (a tab of the Boutique): every piece the shop can sell, set by set and then the loose ones.
 * A 3D picture is only made for the cards that stay on screen a moment (`LazyPic`), so a long scroll
 * on a phone never queues a hundred of them.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CatalogueGroup, CatalogueRow } from '../../../core/catalogue';
import { OUTFIT_SLOTS, type ItemId, type OutfitSlot, type Rarity } from '../../../core/types';
import { Icon, RARITY_NAMES, cx, uiSound, type Tone } from '../../kit';
import { SLOT_INFO } from '../bag/things';
import { ItemPic, Price } from '../shop/parts';
import { Heart, WishShelf } from './wish';

export const RARITY_TONE: Record<Rarity, Tone> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

/** True once the element has been near the screen for a moment (a fast scroll past it does not count). */
function useNear(): [{ current: HTMLSpanElement | null }, boolean] {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !ref.current) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(es => {
      clearTimeout(t);
      if (es[es.length - 1]!.isIntersecting) t = setTimeout(() => setNear(true), 110);
    }, { rootMargin: '90px 0px' });
    io.observe(ref.current);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [near]);
  return [ref, near];
}

/** `ItemPic` that draws its picture only when it is needed. */
export function LazyPic({ item, size, tone, children }: { item: ItemId; size: number; tone: Tone; children?: ComponentChildren }) {
  const [ref, near] = useNear();
  return (
    <span ref={ref} class="bq-lazy" style={{ width: `${size}px`, height: `${size + 5}px` }}>
      {near ? <ItemPic item={item} size={size} tone={tone}>{children}</ItemPic>
        : <span class={cx('s-ppl__pic', `tone-${tone}`)} style={{ '--d': `${size}px` } as Record<string, string>} aria-hidden="true"><span class="s-ppl__wait" />{children}</span>}
    </span>
  );
}

/** The parts of the body as round buttons in a row, to see only one (Catálogo, Pintar). */
export function SlotFilter({ slots, value, onChange }: { slots: readonly OutfitSlot[]; value: OutfitSlot | null; onChange: (s: OutfitSlot | null) => void }) {
  const pick = (s: OutfitSlot | null): void => { uiSound('tap'); onChange(s); };
  return (
    <div class="bq-filter" role="group" aria-label="Ver solo">
      <button type="button" class={cx('bq-filter__b is-all', !value && 'is-on')} aria-pressed={!value} onClick={() => pick(null)}>Todo</button>
      {slots.map(s => (
        <button type="button" key={s} class={cx('bq-filter__b', value === s && 'is-on')} aria-pressed={value === s} aria-label={SLOT_INFO[s].label} title={SLOT_INFO[s].label} onClick={() => pick(value === s ? null : s)} data-filter={s}>
          <Icon name={SLOT_INFO[s].icon} size={32} />
        </button>
      ))}
    </div>
  );
}

export function Catalogue({ groups, onPick }: { groups: CatalogueGroup[]; onPick: (item: ItemId) => void }) {
  const [slot, setSlot] = useState<OutfitSlot | null>(null);
  const slots = useMemo(() => OUTFIT_SLOTS.filter(s => groups.some(g => g.rows.some(r => r.slot === s))), [groups]);
  const shown = useMemo(() => groups.map(g => ({ ...g, rows: slot ? g.rows.filter(r => r.slot === slot) : g.rows, all: g.rows.length, mine: g.rows.filter(r => r.owned).length })).filter(g => g.rows.length), [groups, slot]);
  return (
    <div class="bq-cat">
      <WishShelf onPick={onPick} />
      <SlotFilter slots={slots} value={slot} onChange={setSlot} />
      {shown.map(g => (
        <section key={g.id} class="bq-set" style={{ '--rows': String(Math.ceil(g.rows.length / 3)) } as Record<string, string>} data-set={g.id}>
          <h3 class="bq-set__h"><span>{g.name}</span><small class={cx(g.mine === g.all && 'is-all')}>{g.mine === g.all && <Icon name="check" size={16} mono />}{g.mine} de {g.all}</small></h3>
          <div class="bq-grid">{g.rows.map(r => <Card key={r.item} r={r} onPick={() => onPick(r.item)} />)}</div>
        </section>
      ))}
    </div>
  );
}

function Card({ r, onPick }: { r: CatalogueRow; onPick: () => void }) {
  return (
    <div class={cx('bq-card', r.owned && 'is-owned', r.today && !r.owned && 'is-today')} data-piece={r.item}>
      <button type="button" class="bq-card__pick" onClick={onPick}
        aria-label={`${r.name}, ${RARITY_NAMES[r.rarity]}, ${r.owned ? 'ya es tuya' : `${r.price} perlas${r.locked ? `, nivel ${r.level}` : ''}${r.today ? ', hoy en la Boutique' : ''}`}`}>
        <LazyPic item={r.item} size={82} tone={RARITY_TONE[r.rarity]}>{r.owned && <span class="bq-stamp"><Icon name="check" size={20} mono /></span>}</LazyPic>
        <span class="bq-card__name">{r.name}</span>
        {r.owned ? <span class="bq-card__tag is-owned">¡Tuya!</span> : <span class="bq-card__tag"><Price value={r.price} size={19} /></span>}
        {!r.owned && r.locked && <span class="bq-card__lvl"><Icon name="lock" size={15} />Nivel {r.level}</span>}
        {!r.owned && r.today && <span class="bq-card__lvl is-today">Hoy</span>}
      </button>
      {!r.owned && <Heart item={r.item} name={r.name} on={r.wish} class="bq-card__heart" />}
    </div>
  );
}
