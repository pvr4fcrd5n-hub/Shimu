/**
 * The PIN gate of the Zona de papás: enter the PIN (`checkPin`), create one when there is none
 * (`setPin`, typed twice), or the "forgot" multiplication (`pinChallenge` → `resetPin`), after which
 * a new PIN is created right away. The PIN is never shown: only the kit PinPad dots.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PinChallenge } from '../../../core/family';
import { useApp } from '../../app/context';
import { Button, Icon, IconButton, PinPad, TextField, cx, uiSound } from '../../kit';

type Step = 'enter' | 'create' | 'repeat' | 'forgot';

/** PINs a kid would guess first. */
const TOO_EASY = new Set(['1234', '4321', '0123', '3210', '9876', '6789', '1212', '2580', '1122']);
const tooEasy = (pin: string): boolean => /^(\d)\1{3}$/.test(pin) || TOO_EASY.has(pin);

export function Gate({ hasPin, setupDone, onUnlock, onClose }: {
  hasPin: boolean; setupDone: boolean; onUnlock: () => void; onClose: () => void;
}) {
  const app = useApp();
  const [step, setStep] = useState<Step>(hasPin ? 'enter' : 'create');
  const [reset, setReset] = useState(false);
  const first = useRef('');
  const [round, setRound] = useState(0); // remounts the pad (clears it)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); first.current = ''; }, []);

  // the PIN can disappear while this is open (a backup restored elsewhere): follow the save
  useEffect(() => { if (!hasPin && step === 'enter') setStep('create'); }, [hasPin, step]);

  const later = (fn: () => void, ms: number): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  const go = (s: Step): void => { setStep(s); setRound(r => r + 1); };

  const creating = step === 'create' || step === 'repeat';
  const lead = creating
    ? (reset ? { title: 'Un PIN nuevo', text: 'Elige 4 números nuevos. Te los pediremos cada vez que entres.' }
      : setupDone ? { title: 'Crea tu PIN', text: 'Elige 4 números que solo sepan los adultos de la casa.' }
      : { title: '¡Hola! Te damos la bienvenida', text: 'Esta zona es para los adultos. Primero, elige un PIN de 4 números que solo sepan ustedes.' })
    : step === 'forgot'
      ? { title: '¿Olvidaste el PIN?', text: 'Resuelve la multiplicación y podrás crear uno nuevo. Usa una calculadora si quieres.' }
      : { title: 'Solo para adultos', text: 'Aquí se agregan las tareas, se aprueba lo que hicieron y se guarda el respaldo.' };

  return (
    <div class="s-parent-gate">
      <IconButton icon="close" label="Cerrar" size="md" class="s-parent-gate__close" sound="close" onClick={onClose} />
      <div class="s-parent-gate__lead">
        <span class="s-parent-gate__medal tone-honey" aria-hidden="true"><Icon name="parent" size={56} /></span>
        <h2 class="s-parent-gate__title">{lead.title}</h2>
        <p class="s-parent-gate__text">{lead.text}</p>
        {creating && (
          <ol class="s-parent-gate__steps" aria-label="Pasos">
            <li class={cx(step === 'create' && 'is-on', step === 'repeat' && 'is-done')}>
              <span>{step === 'repeat' ? <Icon name="check" size={18} mono /> : '1'}</span>Elige
            </li>
            <li class={cx(step === 'repeat' && 'is-on')}><span>2</span>Repite</li>
          </ol>
        )}
      </div>

      <div class="s-parent-gate__card" key={`${step}-${round}`}>
        {step === 'enter' && (
          <PinPad
            title="Escribe el PIN"
            hint="4 números"
            errorText="Ese no es. Intenta otra vez."
            onComplete={pin => {
              if (!app.actions.checkPin(pin)) return false;
              later(onUnlock, 380);
              return true;
            }}
            onForgot={() => go('forgot')}
          />
        )}
        {step === 'create' && (
          <PinPad
            title="Elige tu PIN"
            hint="4 números fáciles de recordar para ti"
            errorText="Muy fácil de adivinar. Prueba otro."
            onComplete={pin => {
              if (tooEasy(pin)) return false;
              first.current = pin;
              later(() => go('repeat'), 260);
              return true;
            }}
          />
        )}
        {step === 'repeat' && (
          <PinPad
            title="Repite tu PIN"
            hint="Escríbelo otra vez"
            errorText="No son iguales. Escríbelo otra vez."
            forgotLabel="Elegir otro PIN"
            onForgot={() => { first.current = ''; go('create'); }}
            onComplete={pin => {
              if (pin !== first.current) return false;
              first.current = '';
              if (app.ok(app.actions.setPin(pin)) === null) return false;
              later(onUnlock, 380);
              return true;
            }}
          />
        )}
        {step === 'forgot' && <Forgot onBack={() => go('enter')} onReset={() => { setReset(true); go('create'); }} />}
      </div>
    </div>
  );
}

function Forgot({ onBack, onReset }: { onBack: () => void; onReset: () => void }) {
  const app = useApp();
  const [ch, setCh] = useState<PinChallenge>(() => app.actions.pinChallenge());
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);

  const check = (): void => {
    const n = Number(answer.trim());
    if (!answer.trim() || !Number.isFinite(n)) { setError('Escribe el resultado con números.'); return; }
    const r = app.actions.resetPin(ch, n);
    if (r.ok) { uiSound('success'); onReset(); return; }
    uiSound('error');
    setError('Ese no es el resultado. Revisa y prueba otra vez.');
    setShake(s => s + 1);
  };

  return (
    <div class="s-parent-forgot">
      <p class="s-parent-forgot__q" aria-label={`¿Cuánto es ${ch.a} por ${ch.b}?`}>
        <span>{ch.a}</span><span class="s-parent-forgot__op">×</span><span>{ch.b}</span><span class="s-parent-forgot__op">=</span><span class="s-parent-forgot__blank">?</span>
      </p>
      <div class={cx('s-parent-forgot__field', shake > 0 && 's-parent__shake')} key={shake}>
        <TextField
          label="Resultado"
          value={answer}
          inputMode="numeric"
          type="tel"
          maxLength={5}
          placeholder="0000"
          error={error || undefined}
          autoFocus
          onInput={v => { setAnswer(v.replace(/\D/g, '')); setError(''); }}
          onEnter={check}
        />
      </div>
      <Button variant="primary" size="lg" icon="check" block onClick={check} disabled={!answer}>Comprobar</Button>
      <div class="s-parent-forgot__more">
        <Button variant="ghost" size="sm" icon="refresh" onClick={() => { setCh(app.actions.pinChallenge()); setAnswer(''); setError(''); }}>Otra multiplicación</Button>
        <Button variant="ghost" size="sm" icon="back" onClick={onBack}>Volver</Button>
      </div>
    </div>
  );
}
