/**
 * Sort into baskets: tap an item (it lifts), then a basket. Tap an item inside a basket to take it out.
 */
import { useState } from 'preact/hooks';
import { sortAnswer } from '../../../../core/learning';
import { Icon, cx, uiSound } from '../../../kit';
import { ChoiceView, Tile } from '../shared';
import type { WidgetProps } from './types';

const BASKET_TONES = ['sky', 'peach', 'leaf', 'lilac'] as const;

export function SortWidget({ p, big, locked, result, onChange, speakChoice }: WidgetProps<'sort'>) {
  const n = p.items.length;
  const [groupOf, setGroupOf] = useState<(number | null)[]>(() => Array(n).fill(null));
  const [sel, setSel] = useState<number | null>(null);
  const right: number[] | null = result && Array.isArray(result.correct)
    ? p.itemOrder.map(orig => (result.correct as number[])[orig])
    : null;
  const where = right ?? groupOf;

  const commit = (next: (number | null)[]): void => {
    setGroupOf(next);
    onChange(next.every(x => x !== null) ? sortAnswer(p, next as number[]) : null);
  };
  const pick = (d: number): void => {
    if (locked) return;
    setSel(sel === d ? null : d);
    const c = p.items[d];
    if (c.say && sel !== d) speakChoice(c);
  };
  const drop = (g: number): void => {
    if (locked) return;
    if (sel === null) return;
    uiSound('toggle');
    const next = groupOf.slice(); next[sel] = g;
    setSel(null);
    commit(next);
  };
  const takeOut = (d: number): void => {
    if (locked) return;
    const next = groupOf.slice(); next[d] = null;
    setSel(null);
    commit(next);
  };
  // many sentences, one per row, would push the baskets off a phone's page: two by two they stay in sight
  const two = n > 4 && p.items.some(i => [...(i.text ?? '')].length > 16);
  const pool = where.map((g, d) => (g === null ? d : -1)).filter(d => d >= 0);

  return (
    <div class={cx('s-lsort', big && 's-lsort--big', p.labels.length > 2 && 's-lsort--many', p.labels.length === 3 && p.labels.every(l => [...l].length <= 12) && 's-lsort--three', (p.items.some(i => [...(i.text ?? '')].length > 11) || (p.items.length > 6 && p.items.some(i => i.visual && i.text))) && 's-lsort--long', two && 's-lsort--two')}>
      <div class={cx('s-lpool s-lsort__pool', !pool.length && 'is-empty')} aria-label="Por acomodar">
        {pool.length ? pool.map(d => (
          <Tile key={d} onTap={() => pick(d)} lifted={sel === d} disabled={locked} label={p.items[d].text ?? `Cosa ${d + 1}`}>
            <ChoiceView c={p.items[d]} size="sm" />
          </Tile>
        )) : <span class="s-lsort__done"><Icon name="check" size={22} /> ¡Todo acomodado!</span>}
      </div>
      <div class="s-lsort__baskets">
        {p.labels.map((label, g) => (
          <div key={g} class={cx('s-lbasket', `tone-${BASKET_TONES[g % BASKET_TONES.length]}`, sel !== null && 'is-target')}>
            <button type="button" class="s-lbasket__head" onClick={() => drop(g)} disabled={locked} aria-label={sel !== null ? `Poner en ${label}` : label}>
              <span class="s-lbasket__label">{label}</span>
              {sel !== null && <Icon name="down" size={22} class="s-lbasket__arrow" />}
            </button>
            <div class="s-lbasket__body" onClick={e => { if (e.target === e.currentTarget) drop(g); }}>
              {where.map((wg, d) => wg === g ? (
                <Tile key={d} onTap={right ? undefined : () => takeOut(d)} disabled={locked && !right}
                  state={right ? (groupOf[d] === g || result!.ok ? 'right' : 'wrong') : null}
                  label={`${p.items[d].text ?? `Cosa ${d + 1}`}: sacar`}>
                  <ChoiceView c={p.items[d]} size="sm" />
                </Tile>
              ) : null)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
