/**
 * The PIN gate of the Zona de papás: enter the PIN (`checkPin`), create one when there is none
 * (`setPin`, typed twice), or the "forgot" multiplication (`pinChallenge` → `resetPin`), after which
 * a new PIN is chosen right away. The reset is one step: the right answer only opens the "new PIN"
 * pads, and the old PIN is replaced when the new one has been typed twice (`resetPin` with the new
 * PIN). Closing half-way keeps the old PIN; there is never a moment without one (on a linked device
 * a sync round in between would otherwise carry an empty PIN). The PIN is never shown: only the kit
 * PinPad dots.
 *
 * On a device in a family cloud the PIN is the whole family's (it syncs to every device), so
 * "forgot" asks for the family code instead of a multiplication a child could solve
 * (`resetPinWithCode`); without the code, the device can leave the family first (its players stay
 * here) and then reset as any device. After CONFIG.pinPad.wrongMax wrong PINs in a row the pad
 * rests a while (kept while the page lives, never saved).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PinChallenge } from '../../../core/family';
import type { Result } from '../../../core/ctx';
import { CONFIG } from '../../../core/config';
import { useApp, useSave } from '../../app/context';
import { Button, Icon, IconButton, PinPad, TextField, cx, uiSound } from '../../kit';
import { CodeInput } from '../../cloud/CodeInput';
import { readCode } from '../../cloud/model';

type Step = 'enter' | 'create' | 'repeat' | 'forgot';

/** PINs a kid would guess first. */
const TOO_EASY = new Set(['1234', '4321', '0123', '3210', '9876', '6789', '1212', '2580', '1122']);
export const tooEasy = (pin: string): boolean => /^(\d)\1{3}$/.test(pin) || TOO_EASY.has(pin);

/** Wrong PINs in a row (CONFIG.pinPad), kept while the page lives, so closing and reopening the gate does not start over. */
const wrong = { misses: 0, until: 0 };
/** For tests (tests/ui): forget the wrong tries. */
export function resetPinTries(): void { wrong.misses = 0; wrong.until = 0; }

export function Gate({ hasPin, setupDone, onUnlock, onClose, reason }: {
  hasPin: boolean; setupDone: boolean; onUnlock: () => void; onClose: () => void;
  /** Why the PIN is asked when it is not to open the Zona de papás (e.g. "Para traer a Sol a este dispositivo."). */
  reason?: string;
}) {
  const app = useApp();
  const linked = useSave(save => !!save.cloud);
  const [step, setStep] = useState<Step>(hasPin ? 'enter' : 'create');
  const [restUntil, setRestUntil] = useState(wrong.until);
  const resting = restUntil > Date.now();
  useEffect(() => {
    if (!resting) return undefined;
    const t = setTimeout(() => setRestUntil(0), Math.max(0, restUntil - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [resting, restUntil]);
  // after a right answer to "forgot": replaces the PIN with the new one in one step (null: not resetting)
  const reset = useRef<ApplyPin | null>(null);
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
    ? (reset.current ? { title: 'Un PIN nuevo', text: 'Elige 4 números nuevos. Te los pediremos cada vez que entres.' }
      : setupDone ? { title: 'Crea tu PIN', text: 'Elige 4 números que solo sepan los adultos de la casa.' }
      : { title: '¡Hola! Te damos la bienvenida', text: 'Esta zona es para los adultos. Primero, elige un PIN de 4 números que solo sepan ustedes.' })
    : step === 'forgot'
      ? { title: '¿Olvidaste el PIN?', text: linked
        ? 'Este dispositivo está en una familia de la nube. Escribe el código de familia y podrás crear un PIN nuevo.'
        : 'Resuelve esta multiplicación y podrás crear un PIN nuevo.' }
      : reason
        ? { title: 'PIN de papás', text: reason }
        : { title: 'Solo para adultos', text: 'Aquí se agregan las tareas, se aprueba lo que hicieron y se guarda el respaldo.' };

  // The pad's own "forgot" button stands under the keys. On a phone held sideways there is no room
  // under them, so the same button also stands under the words on the left; the styles show one.
  const forgot = step === 'enter' ? { label: 'Olvidé el PIN', run: () => go('forgot') }
    : step === 'repeat' ? { label: 'Elegir otro PIN', run: () => { first.current = ''; go('create'); } }
      : null;

  return (
    <div class={cx('s-parent-gate', `is-${step}`)}>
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
        {forgot && <button type="button" class="k-pin__forgot s-parent-gate__forgot" onClick={forgot.run}>{forgot.label}</button>}
      </div>

      <div class="s-parent-gate__card" key={`${step}-${round}`}>
        {step === 'enter' && (
          <PinPad
            title="Escribe el PIN"
            hint={resting ? 'Espera un momento y vuelve a intentar.' : '4 números'}
            errorText="Ese no es. Intenta otra vez."
            disabled={resting}
            onComplete={pin => {
              if (wrong.until > Date.now()) return false;
              if (!app.actions.checkPin(pin)) {
                wrong.misses++;
                if (wrong.misses >= CONFIG.pinPad.wrongMax) {
                  wrong.until = Date.now() + CONFIG.pinPad.restMs;
                  setRestUntil(wrong.until);
                  later(() => go('enter'), 700); // after the shake: a fresh pad with the calm sentence
                }
                return false;
              }
              wrong.misses = 0;
              later(onUnlock, 380);
              return true;
            }}
            forgotLabel={forgot?.label}
            onForgot={forgot?.run}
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
            forgotLabel={forgot?.label}
            onForgot={forgot?.run}
            onComplete={pin => {
              if (pin !== first.current) return false;
              first.current = '';
              const apply = reset.current;
              if (app.ok(apply ? apply(pin) : app.actions.setPin(pin)) === null) return false;
              reset.current = null;
              later(onUnlock, 380);
              return true;
            }}
          />
        )}
        {step === 'forgot' && (linked
          ? <ForgotLinked onBack={() => go('enter')} onReset={apply => { reset.current = apply; go('create'); }} />
          : <Forgot onBack={() => go('enter')} onReset={apply => { reset.current = apply; go('create'); }} />)}
      </div>
    </div>
  );
}

/** What a right answer hands back: puts the new PIN in place of the old one (checks the answer again). */
type ApplyPin = (pin: string) => Result;

function Forgot({ onBack, onReset }: { onBack: () => void; onReset: (apply: ApplyPin) => void }) {
  const app = useApp();
  const [ch, setCh] = useState<PinChallenge>(() => app.actions.pinChallenge());
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);

  const check = (): void => {
    const n = Number(answer.trim());
    if (!answer.trim() || !Number.isFinite(n)) { setError('Escribe el resultado con números.'); return; }
    const r = app.actions.resetPin(ch, n); // only checks: the PIN changes when the new one is typed
    if (r.ok) { uiSound('success'); onReset(pin => app.actions.resetPin(ch, n, pin)); return; }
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

/**
 * "Forgot the PIN" on a device in a family cloud: the family code, or leave the family first.
 * Leaving without the code is a grown-up step like any device's "forgot": the multiplication first
 * (a young child cannot take the device out of the family by tapping through), then a quiet button
 * that says what it does; after leaving, the same right answer goes straight on to the new PIN.
 */
function ForgotLinked({ onBack, onReset }: { onBack: () => void; onReset: (apply: ApplyPin) => void }) {
  const app = useApp();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ch, setCh] = useState<PinChallenge>(() => app.actions.pinChallenge());
  const [answer, setAnswer] = useState('');
  const [shake, setShake] = useState(0);
  const entry = readCode(text);

  const check = (): void => {
    if (!entry.code) { setError('Escribe los 10 caracteres del código.'); return; }
    const code = entry.code;
    const r = app.actions.resetPinWithCode(code); // only checks: the PIN changes when the new one is typed
    if (r.ok) { uiSound('success'); setText(''); onReset(pin => app.actions.resetPinWithCode(code, pin)); return; }
    uiSound('error');
    setError('Ese no es el código de esta familia. Revísalo, por favor.');
  };

  const leave = async (): Promise<void> => {
    if (busy) return;
    const n = Number(answer.trim());
    if (!answer.trim() || !Number.isFinite(n)) { setError('Escribe el resultado con números.'); return; }
    // the device is still in the family here (resetPin refuses a linked device): the answer is checked by hand
    if (n !== ch.a * ch.b) {
      uiSound('error');
      setError('Ese no es el resultado. Revisa y prueba otra vez.');
      setShake(s => s + 1);
      return;
    }
    setBusy(true);
    const r = await app.cloud.unlink();
    setBusy(false);
    if (!r.ok) {
      uiSound('error');
      setError(r.error === 'not_allowed'
        ? 'Este dispositivo guarda avance de un jugador que se movió. Para no perderlo, hace falta el código de familia.'
        : 'No se pudo. Intenta de nuevo en un ratito.');
      setLeaving(false);
      return;
    }
    uiSound('success');
    // not linked any more: the same right answer opens the "new PIN" pads (resetPin checks it again)
    onReset(pin => app.actions.resetPin(ch, n, pin));
  };

  if (leaving) {
    return (
      <div class="s-parent-forgot">
        <p class="s-parent-forgot__note">
          Sin el código, este dispositivo puede salir de la familia de la nube. Sus jugadores se quedan aquí con
          todo su avance; los de otros dispositivos ya no se verán aquí. Después podrás crear un PIN nuevo
          solo para este dispositivo; los otros dispositivos de la familia conservan el suyo. Para volver a la
          familia hará falta el código. Para salir, resuelve esta multiplicación.
        </p>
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
            onInput={v => { setAnswer(v.replace(/\D/g, '')); setError(''); }}
          />
        </div>
        <Button variant="warn" size="lg" icon="cloud" block onClick={() => { void leave(); }} disabled={busy || !answer} busy={busy}>Salir de la familia</Button>
        <div class="s-parent-forgot__more">
          <Button variant="ghost" size="sm" icon="refresh" disabled={busy} onClick={() => { setCh(app.actions.pinChallenge()); setAnswer(''); setError(''); }}>Otra multiplicación</Button>
          <Button variant="ghost" size="sm" icon="back" disabled={busy} onClick={() => { setLeaving(false); setAnswer(''); setError(''); }}>Volver</Button>
        </div>
      </div>
    );
  }

  return (
    <div class="s-parent-forgot">
      <CodeInput value={text} onChange={v => { setText(v); setError(''); }} onEnter={check} error={error || undefined} autoFocus />
      <Button variant="primary" size="lg" icon="check" block onClick={check} disabled={!entry.code}>Comprobar</Button>
      <div class="s-parent-forgot__more">
        <Button variant="ghost" size="sm" icon="info" onClick={() => { setLeaving(true); setError(''); }}>No tengo el código</Button>
        <Button variant="ghost" size="sm" icon="back" onClick={onBack}>Volver</Button>
      </div>
    </div>
  );
}
