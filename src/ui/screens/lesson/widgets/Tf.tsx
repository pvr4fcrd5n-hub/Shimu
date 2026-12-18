/** True or false: two big cards, labelled in the prompt's language. */
import { useState } from 'preact/hooks';
import { Icon, cx, uiSound } from '../../../kit';
import type { WidgetProps } from './types';

export function TfWidget({ q, locked, result, promptLang, onChange }: WidgetProps<'tf'>) {
  const [sel, setSel] = useState<boolean | null>(null);
  const en = (q.lang ?? promptLang) === 'en';
  const opts: { v: boolean; label: string }[] = [
    { v: true, label: en ? 'True' : 'Verdadero' },
    { v: false, label: en ? 'False' : 'Falso' },
  ];
  return (
    <div class="s-ltf" role="radiogroup" aria-label={en ? 'True or false' : 'Verdadero o falso'}>
      {opts.map(o => {
        const right = result && result.correct === o.v;
        const wrong = result && !result.ok && sel === o.v && !right;
        return (
          <button
            key={String(o.v)}
            type="button"
            role="radio"
            aria-checked={sel === o.v}
            class={cx('s-lopt s-ltf__card', o.v ? 'is-true' : 'is-false', sel === o.v && 'is-selected', right && 'is-right', wrong && 'is-wrong', result && !right && !wrong && 'is-faded')}
            onClick={() => { if (locked) return; uiSound('tap'); setSel(o.v); onChange(o.v); }}
          >
            <span class={cx('s-ltf__icon', o.v ? 'tone-leaf' : 'tone-coral')} aria-hidden="true">
              <Icon name={o.v ? 'check' : 'close'} size={40} />
            </span>
            <span class="s-ltf__label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
