/**
 * Type a number on the game's own pad (never the device keyboard): 0-9, erase, and only the extra
 * keys this question needs (minus for a negative answer, a point for a decimal one).
 */
import { useState } from 'preact/hooks';
import { Icon, cx, formatNumber, uiSound } from '../../../kit';
import type { WidgetProps } from './types';

const MAX = 9;

export function NumberWidget({ p, q, big, locked, result, onChange }: WidgetProps<'number'>) {
  const [text, setText] = useState('');
  const minus = q.answer < 0;
  const dot = !Number.isInteger(q.answer);
  const set = (v: string): void => {
    setText(v);
    onChange(/\d/.test(v) && !/[.]$/.test(v) ? v.replace('−', '-') : null);
  };
  const key = (k: string): void => {
    if (locked) return;
    uiSound('tap');
    if (k === 'del') { set(text.slice(0, -1)); return; }
    if (k === '−') { set(text.startsWith('−') ? text.slice(1) : '−' + text); return; }
    if (k === '.') { if (!text.includes('.') && /\d$/.test(text)) set(text + '.'); return; }
    if (text.replace(/[−.]/g, '').length >= MAX) return;
    set(text === '0' ? k : text === '−0' ? '−' + k : text + k);
  };
  const shown = result && !result.ok && typeof result.correct === 'number'
    ? formatNumber(result.correct as number).replace(/^-/, '−')
    : text.replace(/^(−?)(\d+)/, (_, s: string, d: string) => s + formatNumber(Number(d)));
  // 0-9 and erase; a negative and/or decimal answer adds its keys (both: erase gets a row of its own)
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', minus ? '−' : dot ? '.' : '', '0', minus && dot ? '.' : 'del', ...(minus && dot ? ['del'] : [])];
  return (
    <div class={cx('s-lnum', big && 's-lnum--big')}>
      <div class={cx('s-lnum__display', result && (result.ok ? 'is-right' : 'is-fixed'), !text && !result && 'is-empty')} aria-live="polite" aria-label="Tu número">
        <span class="s-lnum__value t-num">{shown || ' '}</span>
        {!result && !locked && <span class="s-lnum__caret" aria-hidden="true" />}
        {p.unit && <span class="s-lnum__unit">{p.unit}</span>}
      </div>
      {result && !result.ok && text && <p class="s-lwidget-note">Tú pusiste: <span>{text}</span></p>}
      <div class="s-lnum__pad" role="group" aria-label="Teclado de números">
        {keys.map((k, i) => k === ''
          ? <span key={i} class="s-lnum__gap" />
          : <PadKey key={i} k={k} onKey={key} disabled={locked} wide={i === 12} />)}
      </div>
    </div>
  );
}

function PadKey({ k, onKey, disabled, wide }: { k: string; onKey: (k: string) => void; disabled: boolean; wide?: boolean }) {
  return (
    <button type="button" class={cx('s-lkey', k === 'del' && 's-lkey--del', wide && 's-lkey--wide', (k === '−' || k === '.') && 's-lkey--extra')} disabled={disabled}
      onClick={() => onKey(k)} aria-label={k === 'del' ? 'Borrar' : k === '−' ? 'Menos' : k === '.' ? 'Punto' : k}>
      <span class="s-lkey__face">{k === 'del' ? <Icon name="back" size={28} /> : k}</span>
    </button>
  );
}
