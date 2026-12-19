/**
 * The family code box (shared: parents' "Familia" page and the title screen's "Ya tenemos familia").
 *
 *   const [text, setText] = useState('');
 *   <CodeInput value={text} onChange={setText} onEnter={join} error={err} autoFocus />
 *   readCode(text).code   // the normalized code once ten valid characters are typed, else null
 *
 * Ten large boxes in two groups of five over one real text field, so typing, deleting and pasting
 * work as in any field. Forgiving: lower case, spaces and dashes are accepted (and dropped); at most
 * ten characters are kept. Characters that never appear in a code are marked and say so.
 * No autocomplete, autocorrect or spellcheck; the keyboard offers capitals.
 * The code is a secret: this component never logs it and never puts it in an attribute other than
 * the field's own value.
 */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { cloudErrorText } from '../../core/cloud';
import { Icon, cx } from '../kit';
import { codeBoxes, readCode } from './model';
import './cloud.css';

export interface CodeInputProps {
  /** What the parent typed (raw: keep it as is; `readCode(value)` reads it). */
  value: string;
  onChange: (value: string) => void;
  /** Enter on the keyboard (called only when ten valid characters are typed). */
  onEnter?: () => void;
  /** An error under the boxes (e.g. `cloudErrorText(error, 'join')`). Typing again should clear it. */
  error?: string;
  label?: string;
  hint?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  class?: string;
}

export function CodeInput({ value, onChange, onEnter, error, label = 'Código de familia', hint, disabled, autoFocus, class: cls }: CodeInputProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  const entry = readCode(value);
  const boxes = codeBoxes(entry.chars);
  const badText = entry.badAt.length ? cloudErrorText('bad_code', 'join') : '';
  const shown = error || badText;

  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the field's own text equal to what the boxes show (cleaned), caret at the end
  const onInput = (raw: string): void => {
    const next = readCode(raw).chars;
    const el = ref.current;
    if (el && el.value !== next) el.value = next;
    if (next !== value) onChange(next);
  };

  const at = Math.min(entry.chars.length, boxes.length - 1);
  return (
    <div class={cx('s-cloud-code', shown && 'is-error', disabled && 'is-disabled', cls)}>
      <label class="k-field__label" for={id}>{label}</label>
      <div class="s-cloud-code__frame" onClick={() => ref.current?.focus()}>
        <div class="s-cloud-code__boxes" aria-hidden="true">
          {[0, 1].map(g => (
            <div class="s-cloud-code__group" key={g}>
              {boxes.slice(g * 5, g * 5 + 5).map((ch, j) => {
                const i = g * 5 + j;
                return (
                  <span key={i} class={cx('s-cloud-code__box', ch && 'is-full', entry.badAt.includes(i) && 'is-bad', focus && i === at && !entry.complete && 'is-here')}>
                    {ch}
                  </span>
                );
              })}
              {g === 0 && <span class="s-cloud-code__dash">–</span>}
            </div>
          ))}
        </div>
        <input
          ref={ref}
          id={id}
          class="s-cloud-code__input"
          type="text"
          value={entry.chars}
          disabled={disabled}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellcheck={false}
          inputMode="text"
          enterKeyHint="go"
          aria-invalid={shown ? true : undefined}
          aria-describedby={`${id}-u`}
          onInput={e => onInput(e.currentTarget.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onKeyDown={e => { if (e.key === 'Enter' && entry.code) { e.preventDefault(); onEnter?.(); } }}
        />
      </div>
      <div class="s-cloud-code__under" id={`${id}-u`} aria-live="polite">
        {shown
          ? <span class="s-cloud-code__error"><Icon name="info" size={20} />{shown}</span>
          : <span class="s-cloud-code__hint">{hint ?? `${entry.chars.length} de 10`}</span>}
      </div>
    </div>
  );
}
