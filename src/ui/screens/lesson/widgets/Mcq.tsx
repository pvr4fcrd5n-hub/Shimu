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
  const scenes = p.options.every(o => o.visual?.kind === 'picture' && !o.text); // each answer is a whole photo
  const weeks = p.options.some(o => o.visual?.kind === 'week'); // seven days need the whole row
  // short options sit two by two; long sentences take a whole row each.
  // Three of them go side by side, or one under another: nobody is left alone in a row.
  // Under a picture a name may take two lines ("soccer ball"), so there only its longest word counts.
  const word = Math.max(0, ...texts.flatMap(t => t.split(/\s+/).map(w => [...w].length)));
  const three = p.options.length === 3, small = pics ? word <= 10 && longest <= 16 : longest <= 8;
  const cols = weeks ? 1 : scenes ? 2 : three && small ? 3 : three && !pics ? 1 : pics || longest <= (big ? 12 : 16) ? 2 : 1;
  const tap = (d: number): void => {
    if (locked) return;
    uiSound('tap');
    setSel(d);
    onChange(mcqAnswer(p, d));
    const o = p.options[d];
    if (o.say) speakChoice(o);
  };
  return (
    <div class={cx('s-lmcq', `s-lmcq--c${cols}`, p.options.length > 4 && 's-lmcq--many', cols === 3 && longest > 6 && 's-lmcq--tight', scenes && 's-lmcq--scenes')} role="radiogroup" aria-label="Opciones">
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
