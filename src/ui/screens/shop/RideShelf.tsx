/**
 * Boutique, "Para pasear": the ten rides, every one always there with its price. A ride whose level
 * has not come yet shows the level it opens at (never a surprise, never a last chance).
 */
import type { RideRow } from '../../../core/selectors';
import type { Rarity } from '../../../core/types';
import { Icon, cx, formatNumber } from '../../kit';
import { ItemPic, Price, useNope } from './parts';
import './RideShelf.css';

const TONE: Record<number, 'sky' | 'leaf' | 'lilac' | 'honey'> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

export function RideShelf({ rows, onPick }: { rows: RideRow[]; onPick: (item: string) => void }) {
  if (!rows.length) return null;
  return (
    <section class="s-ride" aria-label="Para pasear">
      <div class="s-ride__head">
        <span class="s-ride__sign"><Icon name="ride" size={34} /></span>
        <span><b>Para pasear</b> Súbete y recorre las islas. Siempre están aquí.</span>
      </div>
      <div class="s-ride__grid">
        {rows.map((e, i) => <RideCard key={e.item} e={e} index={i} onPick={() => onPick(e.item)} />)}
      </div>
    </section>
  );
}

function RideCard({ e, index, onPick }: { e: RideRow; index: number; onPick: () => void }) {
  const [nope, shake] = useNope();
  const owned = e.owned > 0;
  const state = owned ? 'ya está en tu Ropa' : e.open ? `${e.price} perlas` : `${e.price} perlas, se abre en el nivel ${e.level}`;
  return (
    <button
      type="button"
      key={nope}
      data-ride={e.item}
      class={cx('s-ride__card', owned && 'is-owned', !owned && !e.open && 'is-locked', nope > 0 && 's-ppl-nope')}
      style={{ animationDelay: nope ? undefined : `${Math.min(index, 10) * 40}ms` }}
      onClick={() => (owned || e.open ? onPick() : shake())}
      aria-label={`${e.name}, ${state}`}
    >
      <ItemPic item={e.item} size={104} tone={TONE[e.rarity as Rarity]} />
      <span class="s-ride__name">{e.name}</span>
      {owned ? <span class="s-ride__tag is-owned"><Icon name="check" size={20} mono />En tu Ropa</span>
        : <span class="s-ride__tag"><Price value={e.price} size={22} /></span>}
      {!owned && !e.open && <span class="s-ride__level"><Icon name="lock" size={18} />Nivel {formatNumber(e.level)}</span>}
    </button>
  );
}
