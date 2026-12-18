/**
 * Build the word: empty letter slots (spaces and apostrophes already shown) and scrambled letter
 * tiles; tap a tile to fill the next slot, tap a slot to give the letter back. With typing: one field.
 */
import { useState } from 'preact/hooks';
import { spellAnswer } from '../../../../core/learning';
import { cx, uiSound } from '../../../kit';
import { Tile } from '../shared';
import type { WidgetProps } from './types';

export function SpellWidget({ p, big, locked, result, onChange }: WidgetProps<'spell'>) {
  const letterCount = p.slots.filter(s => s === null).length;
  const [filled, setFilled] = useState<(number | null)[]>(() => Array(letterCount).fill(null));
  const [text, setText] = useState('');
  const right = result && typeof result.correct === 'string' ? [...(result.correct as string)] : null;

  const commit = (next: (number | null)[]): void => {
    setFilled(next);
    onChange(next.every(x => x !== null) ? spellAnswer(p, next as number[]) : null);
  };
  const put = (t: number): void => {
    if (locked || filled.includes(t)) return;
    const i = filled.indexOf(null);
    if (i < 0) return;
    const next = filled.slice(); next[i] = t; commit(next);
  };
  const clear = (k: number): void => {
    if (locked || filled[k] === null) return;
    uiSound('tap');
    const next = filled.slice(); next[k] = null; commit(next);
  };

  if (p.typing) {
    return (
      <div class="s-lspell s-lspell--typed">
        {right ? (
          <div class={cx('s-lspell__answer', 'is-right')}>{right.join('')}</div>
        ) : (
          <input class="s-linput s-lspell__input" value={text} disabled={locked} aria-label="Escribe la palabra"
            autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck={false} enterkeyhint="done"
            placeholder="Escribe aquí"
            onInput={e => { const v = (e.currentTarget as HTMLInputElement).value; setText(v); onChange(v.trim() ? v : null); }} />
        )}
        {right && !result!.ok && text.trim() && <p class="s-lwidget-note">Tú escribiste: <span>{text.trim()}</span></p>}
      </div>
    );
  }

  let k = -1;
  const firstEmpty = filled.indexOf(null);
  const long = p.slots.length > 9;
  return (
    <div class={cx('s-lspell', big && 's-lspell--big', long && 's-lspell--long')}>
      <div class="s-lspell__slots" aria-label="La palabra">
        {p.slots.map((s, i) => {
          if (s !== null) return <span key={i} class={cx('s-lspell__fixed', s === ' ' && 'is-space')}>{s === ' ' ? '' : s}</span>;
          k += 1;
          const kk = k;
          const letter = right ? right[i] : filled[kk] !== null ? p.tiles[filled[kk]!] : null;
          return (
            <button key={i} type="button" disabled={locked || !!right}
              class={cx('s-lspell__slot', letter !== null && 'is-filled', right && 'is-right', !right && kk === firstEmpty && !locked && 'is-next')}
              onClick={() => clear(kk)} aria-label={letter ? `${letter}: quitar` : `Letra ${kk + 1}`}>
              {letter !== null && <span class="s-ltile__face">{letter}</span>}
            </button>
          );
        })}
      </div>
      {/* once the word is shown, the empty places of the pool would look like more slots: hide it */}
      {!right && (
        <div class="s-lpool s-lpool--letters" aria-label="Letras">
          {p.tiles.map((t, d) => <Tile key={d} onTap={() => put(d)} ghost={filled.includes(d)} disabled={locked} label={t} class="s-ltile--letter">{t}</Tile>)}
        </div>
      )}
    </div>
  );
}
