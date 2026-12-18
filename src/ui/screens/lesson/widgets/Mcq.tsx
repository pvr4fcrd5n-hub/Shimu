/** Multiple choice: 2-6 big option cards; tap selects, "Comprobar" confirms. */
import { useState } from 'preact/hooks';
import { mcqAnswer } from '../../../../core/learning';
import { Icon, cx, uiSound } from '../../../kit';
import { ChoiceView, SpeakerButton } from '../shared';
import type { WidgetProps } from './types';

export function McqWidget({ p, big, locked, result, onChange, speakChoice }: WidgetProps<'mcq'>) {
  const [sel, setSel] = useState<number | null>(null);
  const rightD = result ? p.order.indexOf(result.correct as number) : -1;
  const texts = p.options.map(o => o.text ?? '');
  const longest = Math.max(0, ...texts.map(t => [...t].length));
  const pics = p.options.every(o => !!o.visual);
  // short options sit two by two; long sentences take a whole row each
  const cols = pics || longest <= (big ? 12 : 16) ? 2 : 1;
  const tap = (d: number): void => {
    if (locked) return;
    uiSound('tap');
    setSel(d);
    onChange(mcqAnswer(p, d));
    const o = p.options[d];
    if (o.say) speakChoice(o);
  };
  return (
    <div class={cx('s-lmcq', `s-lmcq--c${cols}`, p.options.length > 4 && 's-lmcq--many')} role="radiogroup" aria-label="Opciones">
      {p.options.map((o, d) => {
        const right = result && d === rightD;
        const wrong = result && !result.ok && d === sel && d !== rightD;
        return (
          <div key={d} class={cx('s-lmcq__cell', o.say && 'has-say')} style={{ animationDelay: `${d * 50}ms` }}>
            <button
              type="button"
              role="radio"
              aria-checked={sel === d}
              class={cx('s-lopt', sel === d && 'is-selected', right && 'is-right', wrong && 'is-wrong', result && !right && !wrong && 'is-faded')}
              disabled={locked && !result}
              onClick={() => tap(d)}
            >
              <ChoiceView c={o} size={o.text ? 'sm' : 'md'} />
              {right && <span class="s-lopt__mark is-right" aria-hidden="true"><Icon name="check" size={22} /></span>}
              {wrong && <span class="s-lopt__mark is-wrong" aria-hidden="true"><Icon name="close" size={20} /></span>}
            </button>
            {o.say && <SpeakerButton onSpeak={() => speakChoice(o)} class="s-lopt__say" />}
          </div>
        );
      })}
    </div>
  );
}
