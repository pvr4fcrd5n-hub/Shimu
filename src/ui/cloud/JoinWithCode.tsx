/**
 * "Unirme con un código" (shared: parents' "Familia" page and the title screen). The code box, what
 * happens to this device's players (docs/FAMILY_CLOUD.md §5.5), "Unirme" with progress, and every
 * failure in words (`cloudErrorText(error, 'join')`).
 *
 * Connected:
 *   <JoinWithCode onJoined={r => setStep('who')} onCancel={() => setStep('intro')} />
 *   `r` = the client's join result: { local, copies, parked, renamed?, synced }.
 * Pure view for the gallery: `JoinWithCodeView`.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { cloudErrorText, type CloudError, type CloudJoinResult, type CloudResult } from '../../core/cloud';
import { CONFIG } from '../../core/config';
import { useApp, useSave } from '../app/context';
import { Button, Icon } from '../kit';
import { CodeInput } from './CodeInput';
import { namesText, readCode } from './model';
import './cloud.css';

export type JoinResult = CloudJoinResult & { synced: boolean };

export interface JoinWithCodeViewProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  busy?: boolean;
  error?: CloudError | null;
  /** Names of the players this device has now (they join the family). */
  localNames: string[];
  autoFocus?: boolean;
  title?: string;
}

export function JoinWithCodeView({ value, onChange, onSubmit, onCancel, busy, error, localNames, autoFocus, title = 'Escribe el código de familia' }: JoinWithCodeViewProps) {
  const entry = readCode(value);
  // on a phone the keyboard covers the lower half: once the code is complete, bring "Unirme" into view
  const go = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (entry.complete) go.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [entry.complete]);
  return (
    <div class="s-cloud-join">
      <header class="s-cloud-join__head">
        <span class="s-cloud-join__medal tone-sky" aria-hidden="true"><Icon name="cloud" size={40} /></span>
        <h2 class="s-cloud-join__title">{title}</h2>
        <p class="s-cloud-join__lead">Lo ves en otro dispositivo de la familia: Zona de papás → Familia.</p>
      </header>
      <CodeInput value={value} onChange={onChange} onEnter={onSubmit} error={error ? cloudErrorText(error, 'join') : undefined} disabled={busy} autoFocus={autoFocus} />
      {localNames.length > 0 && (
        <div class="s-cloud-join__warn">
          <p><b>{namesText(localNames)}</b> {localNames.length === 1 ? 'se suma' : 'se suman'} a la familia y {localNames.length === 1 ? 'sigue' : 'siguen'} jugando aquí.</p>
          <ul>
            <li><b>Las tareas, los premios, las opciones y el PIN de la familia reemplazan a los de este dispositivo.</b></li>
            <li>Si la familia ya tiene a alguno de ellos, se queda la versión de la familia y la de aquí se guarda como «avance guardado».</li>
            <li>Si la familia ya tiene {CONFIG.limits.maxProfiles} jugadores, no se puede y nada cambia.</li>
          </ul>
        </div>
      )}
      <div class="s-cloud-join__actions" ref={go}>
        {onCancel && <Button variant="secondary" size="lg" disabled={busy} onClick={onCancel}>Volver</Button>}
        <Button variant="primary" size="lg" icon="check" busy={busy} disabled={!entry.code} onClick={onSubmit} class="s-cloud-join__go">Unirme</Button>
      </div>
    </div>
  );
}

export interface JoinWithCodeProps {
  onJoined: (r: JoinResult) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  title?: string;
}

/** Connected "Unirme con un código". */
export function JoinWithCode({ onJoined, onCancel, autoFocus = true, title }: JoinWithCodeProps) {
  const app = useApp();
  const localNames = useSave(save => save.order.filter(id => save.profiles[id]).map(id => save.profiles[id].name));
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CloudError | null>(null);

  const submit = async (): Promise<void> => {
    const code = readCode(value).code;
    if (!code || busy) return;
    setBusy(true);
    setError(null);
    const r: CloudResult<JoinResult> = await app.cloud.join(code);
    setBusy(false);
    if (r.ok) onJoined(r.value);
    else setError(r.error);
  };

  return (
    <JoinWithCodeView
      value={value}
      onChange={v => { setValue(v); setError(null); }}
      onSubmit={() => { void submit(); }}
      onCancel={onCancel}
      busy={busy}
      error={error}
      localNames={localNames}
      autoFocus={autoFocus}
      title={title}
    />
  );
}
