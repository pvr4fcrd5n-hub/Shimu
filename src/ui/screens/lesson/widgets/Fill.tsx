/**
 * Complete the sentence. With a word bank: tap a word to fill the next empty slot, tap a slot to
 * empty it. Without a bank (older players): a small text field in each blank.
 */
import { useState } from 'preact/hooks';
import { fillAnswer } from '../../../../core/learning';
import { cx, uiSound } from '../../../kit';
import { Tile } from '../shared';
import type { WidgetProps } from './types';

/** The marks that touch a gap stay on its line: `R,[   ],` never leaves a comma to start the next one. */
const OPENS = /["“‘«(¿¡]+$/, CLOSES = /^[.,;:!?…'’"”»)]+/;
function pieces(parts: readonly string[]): { text: string; open: string; close: string }[] {
  return parts.map((part, i) => {
    const mine = i > 0 ? CLOSES.exec(part)?.[0].length ?? 0 : 0, text = part.slice(mine);
    if (i === parts.length - 1) return { text, open: '', close: '' };
    const open = OPENS.exec(text)?.[0] ?? '';
    return { text: open ? text.slice(0, -open.length) : text, open, close: CLOSES.exec(parts[i + 1])?.[0] ?? '' };
  });
}

export function FillWidget({ p, big, locked, result, onChange }: WidgetProps<'fill'>) {
  const blanks = Math.max(0, p.parts.length - 1);
  const [slots, setSlots] = useState<(number | null)[]>(() => Array(blanks).fill(null));
  const [typed, setTyped] = useState<string[]>(() => Array(blanks).fill(''));
  const bank = p.bank;
  const showRight = result && Array.isArray(result.correct) ? (result.correct as string[]) : null;

  const commitSlots = (next: (number | null)[]): void => {
    setSlots(next);
    onChange(next.every(x => x !== null) ? fillAnswer(p, next as number[]) : null);
  };
  const put = (d: number): void => {
    if (locked || slots.includes(d)) return;
    const i = slots.indexOf(null);
    if (i < 0) return;
    const next = slots.slice(); next[i] = d; commitSlots(next);
  };
  const clear = (i: number): void => {
    if (locked || slots[i] === null) return;
    uiSound('tap');
    const next = slots.slice(); next[i] = null; commitSlots(next);
  };
  const type = (i: number, v: string): void => {
    const next = typed.slice(); next[i] = v; setTyped(next);
    onChange(next.every(x => x.trim()) ? next.map(x => x.trim()) : null);
  };
  const firstEmpty = slots.indexOf(null);

  return (
    <div class={cx('s-lfill', big && 's-lfill--big', !bank && 's-lfill--typed')}>
      <p class="s-lfill__text" lang={undefined}>
        {pieces(p.parts).map(({ text, open, close }, i) => (
          <span key={i}>
            {text && <span class="s-lfill__part">{text}</span>}
            {i < blanks && <span class="s-lfill__keep">{open}{showRight ? (
              <span class={cx('s-lfill__slot is-filled', 'is-right')}>
                <span class="s-ltile__face">{showRight[i]}</span>
              </span>
            ) : bank ? (
              <button type="button" class={cx('s-lfill__slot', slots[i] !== null && 'is-filled', i === firstEmpty && !locked && 'is-next')}
                onClick={() => clear(i)} disabled={locked} aria-label={slots[i] !== null ? `${bank[slots[i]!]}: quitar` : `Espacio ${i + 1}`}>
                {slots[i] !== null ? <span class="s-ltile__face">{bank[slots[i]!]}</span> : <span class="s-lfill__dash" />}
              </button>
            ) : (
              <input class="s-linput s-lfill__input" value={typed[i]} disabled={locked} aria-label={`Espacio ${i + 1}`}
                autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck={false} enterkeyhint="done"
                size={Math.max(4, Math.min(14, (typed[i] ?? '').length + 2))}
                onInput={e => type(i, (e.currentTarget as HTMLInputElement).value)} />
            )}{close}</span>}
          </span>
        ))}
      </p>
      {bank && !showRight && (
        <div class="s-lpool" aria-label="Palabras">
          {bank.map((w, d) => <Tile key={d} onTap={() => put(d)} ghost={slots.includes(d)} disabled={locked} label={w}>{w}</Tile>)}
        </div>
      )}
      {showRight && !result!.ok && !bank && typed.some(t => t.trim()) && (
        <p class="s-lwidget-note">Tú escribiste: <span>{typed.map(t => t.trim() || '…').join(' · ')}</span></p>
      )}
    </div>
  );
}
