/**
 * Join the pairs: tap a card on one side, then its partner on the other; the pair takes the same
 * pastel colour and a small number. Tapping a paired card undoes that pair. A card with a sound
 * (`say`) reads itself when it is picked.
 */
import { useState } from 'preact/hooks';
import { matchAnswer } from '../../../../core/learning';
import { cx, uiSound, type Tone } from '../../../kit';
import { ChoiceView } from '../shared';
import type { WidgetProps } from './types';

export const PAIR_TONES: Tone[] = ['sky', 'leaf', 'honey', 'berry', 'lilac', 'peach', 'coral', 'paper'];

export function MatchWidget({ p, big, locked, result, onChange, speakChoice }: WidgetProps<'match'>) {
  const n = p.left.length;
  const [pairs, setPairs] = useState<(number | null)[]>(() => Array(n).fill(null));
  const [sel, setSel] = useState<{ side: 'l' | 'r'; i: number } | null>(null);

  const commit = (next: (number | null)[]): void => {
    setPairs(next);
    onChange(next.every(x => x !== null) ? matchAnswer(p, next as number[]) : null);
  };
  const join = (l: number, r: number): void => {
    const next = pairs.map(x => (x === r ? null : x));
    next[l] = r;
    setSel(null);
    uiSound('toggle');
    commit(next);
  };
  const tapLeft = (i: number): void => {
    if (locked) return;
    if (pairs[i] !== null) { const next = pairs.slice(); next[i] = null; setSel(null); commit(next); return; }
    if (sel?.side === 'r') { join(i, sel.i); return; }
    setSel(sel?.side === 'l' && sel.i === i ? null : { side: 'l', i });
    const c = p.left[i];
    if (c.say) speakChoice(c);
  };
  const tapRight = (d: number): void => {
    if (locked) return;
    const owner = pairs.indexOf(d);
    if (owner >= 0) { const next = pairs.slice(); next[owner] = null; setSel(null); commit(next); return; }
    if (sel?.side === 'l') { join(sel.i, d); return; }
    setSel(sel?.side === 'r' && sel.i === d ? null : { side: 'r', i: d });
    const c = p.right[d];
    if (c.say) speakChoice(c);
  };

  // after the answer: the right pairs, with the child's slips marked
  const shown: (number | null)[] = result && Array.isArray(result.correct)
    ? (result.correct as number[]).map(orig => p.rightOrder.indexOf(orig))
    : pairs;
  const slip = (i: number): boolean => !!result && !result.ok && pairs[i] !== null && pairs[i] !== shown[i];

  return (
    <div class={cx('s-lmatch', big && 's-lmatch--big')} style={{ gridTemplateRows: `repeat(${n}, auto)` }}>
      {p.left.map((c, i) => {
        const paired = shown[i] !== null && shown[i] !== undefined;
        const tone = paired ? PAIR_TONES[i % PAIR_TONES.length] : undefined;
        return (
          <div key={'l' + i} class="s-lmatch__cell" style={{ gridColumn: 1, gridRow: i + 1 }}>
            <button type="button" class={cx('s-lopt s-lmatch__card', tone && `tone-${tone} is-paired`, sel?.side === 'l' && sel.i === i && 'is-selected', slip(i) && 'is-slip')}
              aria-pressed={sel?.side === 'l' && sel.i === i} onClick={() => tapLeft(i)}>
              <ChoiceView c={c} size="sm" />
              {paired && <span class="s-lmatch__num" aria-label={`pareja ${i + 1}`}>{i + 1}</span>}
            </button>
          </div>
        );
      })}
      {p.right.map((c, d) => {
        const owner = shown.indexOf(d);
        const tone = owner >= 0 ? PAIR_TONES[owner % PAIR_TONES.length] : undefined;
        return (
          <div key={'r' + d} class="s-lmatch__cell" style={{ gridColumn: 2, gridRow: d + 1 }}>
            <button type="button" class={cx('s-lopt s-lmatch__card', tone && `tone-${tone} is-paired`, sel?.side === 'r' && sel.i === d && 'is-selected')}
              aria-pressed={sel?.side === 'r' && sel.i === d} onClick={() => tapRight(d)}>
              <ChoiceView c={c} size="sm" />
              {owner >= 0 && <span class="s-lmatch__num" aria-label={`pareja ${owner + 1}`}>{owner + 1}</span>}
            </button>
          </div>
        );
      })}
    </div>
  );
}
