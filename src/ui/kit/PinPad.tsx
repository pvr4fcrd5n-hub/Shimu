import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';
import { cx, useMountedRef } from './motion';
import { uiSound } from './sound';
import './pinpad.css';

export interface PinPadProps {
  /**
   * Called when all digits are in. Return false (or a promise of false) to
   * reject: the dots shake, the error shows and the pad clears.
   */
  onComplete: (pin: string) => boolean | void | Promise<boolean | void>;
  length?: number;
  title?: string;
  hint?: string;
  errorText?: string;
  /** Extra link-like action under the pad (e.g. "Olvidé el PIN"). */
  onForgot?: () => void;
  forgotLabel?: string;
  disabled?: boolean;
  class?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** 4-digit PIN entry with big keys, dots, shake on error. Digits also work from a keyboard. */
export function PinPad({
  onComplete,
  length = 4,
  title = 'Zona de papás',
  hint = 'Escribe el PIN de 4 números',
  errorText = 'Ese no es. Intenta otra vez.',
  onForgot,
  forgotLabel = 'Olvidé el PIN',
  disabled,
  class: cls,
}: PinPadProps) {
  const [pin, setPinState] = useState('');
  // Ref mirrors the state so fast taps / key repeats never read a stale value.
  const pinRef = useRef('');
  const setPin = (v: string) => {
    pinRef.current = v;
    setPinState(v);
  };
  const [state, setStateRaw] = useState<'idle' | 'checking' | 'error' | 'ok'>('idle');
  const stateRef = useRef<'idle' | 'checking' | 'error' | 'ok'>('idle');
  const setState = (v: 'idle' | 'checking' | 'error' | 'ok') => {
    stateRef.current = v;
    setStateRaw(v);
  };
  const [shakeKey, setShakeKey] = useState(0);
  const mounted = useMountedRef();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const busy = disabled || state === 'checking' || state === 'ok';
  const isBusy = () => disabled || stateRef.current === 'checking' || stateRef.current === 'ok';

  const submit = async (full: string) => {
    setState('checking');
    let ok: boolean | void;
    try {
      ok = await onComplete(full);
    } catch {
      ok = false;
    }
    if (!mounted.current) return;
    if (ok === false) {
      uiSound('error');
      setState('error');
      setShakeKey((k) => k + 1);
      timer.current = setTimeout(() => {
        if (mounted.current) setPin('');
      }, 420);
    } else {
      uiSound('success');
      setState('ok');
    }
  };

  const press = (d: string) => {
    const cur = pinRef.current;
    if (isBusy() || cur.length >= length) return;
    uiSound('tap');
    const next = cur + d;
    setPin(next);
    if (stateRef.current === 'error') setState('idle');
    if (next.length === length) void submit(next);
  };
  const back = () => {
    const cur = pinRef.current;
    if (isBusy() || !cur.length) return;
    uiSound('tap');
    setPin(cur.slice(0, -1));
  };

  return (
    <div
      class={cx('k-pin', state === 'error' && 'is-error', state === 'ok' && 'is-ok', cls)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          press(e.key);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          back();
        }
      }}
    >
      <div class="k-pin__head">
        <span class="k-pin__medal" aria-hidden="true">
          <Icon name={state === 'ok' ? 'unlock' : 'lock'} size={40} />
        </span>
        {title && <h2 class="k-pin__title">{title}</h2>}
        <p class={cx('k-pin__hint', state === 'error' && 'is-error')} role="status" aria-live="polite">
          {state === 'error' ? errorText : hint}
        </p>
      </div>
      <div class="k-pin__dots" key={shakeKey} aria-label={`${pin.length} de ${length} números`} role="img">
        {Array.from({ length }, (_, i) => (
          <span key={i} class={cx('k-pin__dot', i < pin.length && 'is-filled')} />
        ))}
      </div>
      <div class="k-pin__keys">
        {KEYS.map((k) => (
          <button key={k} type="button" class="k-pin__key" disabled={busy} onClick={() => press(k)}>
            {k}
          </button>
        ))}
        <span aria-hidden="true" />
        <button type="button" class="k-pin__key" disabled={busy} onClick={() => press('0')}>
          0
        </button>
        <button type="button" class="k-pin__key k-pin__key--back" disabled={busy || !pin.length} onClick={back} aria-label="Borrar">
          <Icon name="back" size={28} mono />
        </button>
      </div>
      {onForgot && (
        <button type="button" class="k-pin__forgot" onClick={onForgot}>
          {forgotLabel}
        </button>
      )}
    </div>
  );
}
