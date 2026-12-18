/** Put the tiles in order: tap a tile to move it to the next place, tap it in the row to send it back. */
import { useState } from 'preact/hooks';
import { orderAnswer } from '../../../../core/learning';
import { cx } from '../../../kit';
import { Tile } from '../shared';
import type { WidgetProps } from './types';

export function OrderWidget({ p, big, locked, result, onChange }: WidgetProps<'order'>) {
  const [placed, setPlaced] = useState<number[]>([]);
  const commit = (next: number[]): void => {
    setPlaced(next);
    onChange(next.length === p.needed ? orderAnswer(p, next) : null);
  };
  const add = (d: number): void => { if (!locked && placed.length < p.needed && !placed.includes(d)) commit([...placed, d]); };
  const remove = (k: number): void => { if (!locked) commit(placed.filter((_, i) => i !== k)); };

  const showRight = result && Array.isArray(result.correct);
  const row: { text: string; key: string; k: number }[] = showRight
    ? (result!.correct as string[]).map((t, i) => ({ text: t, key: 'c' + i, k: i }))
    : placed.map((d, i) => ({ text: p.tokens[d], key: 'd' + d, k: i }));
  const empty = Math.max(0, p.needed - row.length);
  // whole sentences (a story to put in order) stack as numbered lines instead of wrapping as words
  const lines = p.tokens.some(t => [...t].length > 18);

  return (
    <div class={cx('s-lorder', big && 's-lorder--big', lines && 's-lorder--lines')}>
      <div class={cx('s-lrow', showRight && (result!.ok ? 'is-right' : 'is-fixed'))} aria-label="Tu respuesta">
        {row.map(r => (
          <Tile key={r.key} onTap={showRight ? undefined : () => remove(r.k)} state={showRight ? 'right' : null} label={`${r.text}: quitar`}>{r.text}</Tile>
        ))}
        {Array.from({ length: empty }, (_, i) => <span key={'e' + i} class={cx('s-lslot', i === 0 && !locked && 'is-next')} aria-hidden="true" />)}
      </div>
      {!showRight && (
        <div class="s-lpool" aria-label="Fichas">
          {p.tokens.map((t, d) => (
            <Tile key={d} onTap={() => add(d)} ghost={placed.includes(d)} disabled={locked} label={t}>{t}</Tile>
          ))}
        </div>
      )}
      {showRight && !result!.ok && placed.length > 0 && !lines && (
        <p class="s-lwidget-note">Tú pusiste: <span>{placed.map(d => p.tokens[d]).join(' ')}</span></p>
      )}
    </div>
  );
}
