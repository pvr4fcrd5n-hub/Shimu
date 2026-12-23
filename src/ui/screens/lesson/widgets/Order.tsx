/**
 * Put things in order. Words go to a row: tap a tile to move it to the next place, tap it in the row to send it back.
 * Whole sentences (the steps of a recipe, a story) stay where they are and get a number when they are touched: 1, 2, 3…
 */
import { useState } from 'preact/hooks';
import { orderAnswer } from '../../../../core/learning';
import { cx } from '../../../kit';
import { Tile } from '../shared';
import type { WidgetProps } from './types';

/** From this many letters on a tile is a line of its own. */
const LINE = 15;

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
  // whole sentences are a list to number
  const lines = p.tokens.filter(t => [...t].length >= LINE).length > 1;

  if (lines) {
    const left = p.needed - placed.length;
    return (
      <div class={cx('s-lorder s-lorder--lines', big && 's-lorder--big')}>
        {!locked && <p class="s-lorder__say" aria-live="polite">{!placed.length ? 'Toca lo que va primero' : left ? '¿Y después?' : '¡Listo! Toca otra vez para cambiar.'}</p>}
        <div class={cx('s-lpool', showRight && (result!.ok ? 'is-right' : 'is-fixed'))} aria-label={showRight ? 'En orden' : 'Fichas'}>
          {showRight
            ? row.map(r => <Tile key={r.key} state="right" label={`${r.k + 1}. ${r.text}`}><span class="s-lline__n">{r.k + 1}</span>{r.text}</Tile>)
            : p.tokens.map((t, d) => {
              const k = placed.indexOf(d), on = k >= 0;
              return (
                <Tile key={d} onTap={() => (on ? remove(k) : add(d))} disabled={locked} class={on ? 'is-on' : undefined} label={on ? `${k + 1}. ${t}: quitar` : t}>
                  <span class={cx('s-lline__n', !on && 'is-empty')} key={on ? `n${k}` : 'e'}>{on ? k + 1 : ''}</span>{t}
                </Tile>
              );
            })}
        </div>
      </div>
    );
  }

  return (
    <div class={cx('s-lorder', big && 's-lorder--big')}>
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
      {showRight && !result!.ok && placed.length > 0 && (
        <p class="s-lwidget-note">Tú pusiste: <span>{placed.map(d => p.tokens[d]).join(' ')}</span></p>
      )}
    </div>
  );
}
