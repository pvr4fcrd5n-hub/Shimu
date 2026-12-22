/**
 * Opciones → "Voz natural": the voice that lives on this device and reads what has no recording (src/audio/natural.ts,
 * docs/VOICES.md): its download, who reads, and taking it away. Nothing is saved in the game: every device has its
 * own. Not shown where it cannot run, nor while there is nothing to download and nothing here; once shown it stays,
 * with or without a connection.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, Icon, ProgressBar } from '../../kit';
import { Choices, Section } from './common';
import { mb, SORRY } from './VoicesRow';

const SAMPLE = '¡Hola! Así voy a leer las tareas y las lecciones.';
const DEVICE = '-';
/** Set by the first page's note: the section comes into view as soon as it is there. */
export const bring = { now: false };

export function NaturalRow() {
  const { audio } = useApp(), { natural } = audio;
  const aloud = useSave(s => s.settings.voice);
  const [now, setNow] = useState(natural.status);
  /** Bytes still to come from the site (null = unknown: no connection, or nothing there), and whether some came already. */
  const [{ left, some }, setOffer] = useState<{ left: number | null; some: boolean }>({ left: null, some: false });
  const shown = useRef(false);
  const [sure, setSure] = useState(false);
  /** A voice was touched and is not ready to be heard yet. */
  const sample = useRef<string | null>(null);
  const { state, voice, voices, have, total, end } = now;

  useEffect(() => natural.onChange(() => setNow(natural.status())), []);
  const resting = state !== 'saving', ask = useRef(0);
  const look = (): void => { const mine = ++ask.current; void natural.offer().then(o => { if (mine === ask.current && o) setOffer(o); }); };
  useEffect(() => {
    if (!resting) return;
    look();
    window.addEventListener('online', look);
    return () => { ask.current++; window.removeEventListener('online', look); };
  }, [resting, state === 'none']);
  useEffect(() => { if (state === 'ready' && sample.current) { audio.say(SAMPLE, 'es', { voice: sample.current }); sample.current = null; } }, [state]);

  shown.current ||= state !== 'none' || left !== null || some;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (bring.now && box.current) { bring.now = false; box.current.scrollIntoView({ block: 'center' }); } });
  if (!natural.able || !shown.current) return null;

  const choose = (id: string): void => {
    audio.stopSay();
    sample.current = null;
    if (id === DEVICE) { natural.choose(null); audio.say(SAMPLE, 'es'); return; }
    natural.choose(id);
    if (natural.ready) audio.say(SAMPLE, 'es', { voice: id }); else sample.current = id;
  };
  const get = <Button variant={state === 'none' ? 'primary' : 'secondary'} size="md" icon="save" onClick={() => void natural.save()}>{`${state === 'none' ? 'Descargar' : 'Descargar lo nuevo'}${left ? ` (${mb(left)})` : ''}`}</Button>;
  const again = <Button variant="secondary" size="md" onClick={() => natural.retry()}>Probar otra vez</Button>;

  return (
    <Section title="Voz natural" icon="speaker" tone="lilac">
      <div class="s-parent__voices" data-natural={state} ref={box}>
        {state === 'none' && <>
          <p class="s-parent__muted">Una voz que suena como una persona lee las lecciones, las tareas y los nombres. Funciona sin internet, y nada de lo que lee sale de este dispositivo.</p>
          {get}
        </>}
        {state === 'saving' && <>
          <p class="s-parent__muted">Ya viene la voz. Mientras llega, pueden seguir jugando.</p>
          <ProgressBar value={have} max={total || 1} label="Descargando la voz" valueText={total ? `${Math.floor((have / total) * 100)} %` : ''} />
          <Button variant="secondary" size="md" icon="pause" onClick={() => natural.stopSaving()}>Parar</Button>
        </>}
        {(state === 'slow' || state === 'failed') && <>
          <p class="s-parent__muted" role="status">{state === 'slow'
            ? 'A este dispositivo le cuesta trabajo esta voz, así que aquí sigue leyendo la del dispositivo.'
            : 'Esta voz no pudo empezar aquí, así que sigue leyendo la del dispositivo.'}</p>
          {again}
        </>}
        {(state === 'ready' || state === 'loading' || state === 'off') && <>
          <Choices label="¿Qué voz lee?" value={state === 'off' ? DEVICE : voice} onChange={choose}
            options={[...voices.map(v => ({ value: v.id, label: v.name })), { value: DEVICE, label: 'La voz del dispositivo' }]} />
          <p class="s-parent__muted" role="status">{!aloud ? 'La lectura en voz alta está apagada en «Sonido y voz».'
            : state === 'loading' ? 'Preparando la voz…'
              : state === 'off' ? 'Toca una voz para oírla.' : 'Toca una voz para oírla. Los amigos de la isla leen con la suya.'}</p>
          {!!left && get}
        </>}
        {end && SORRY[end] && <p class="s-parent__muted" role="status">{SORRY[end]}</p>}
        {(state === 'none' ? some : resting) && <Button variant="secondary" size="md" icon="trash" onClick={() => setSure(true)}>{state === 'none' ? 'Quitar lo descargado' : 'Quitar de este dispositivo'}</Button>}
        <p class="s-parent__muted"><Icon name="info" size={22} /> Voz: Phonon, de Gradium</p>
      </div>
      <ConfirmDialog open={sure} title="¿Quitar la voz natural?" icon="speaker" iconTone="lilac" confirmLabel="Quitar" confirmVariant="warn"
        message="Se libera espacio en este dispositivo y aquí lee su propia voz. Puedes descargarla otra vez cuando quieras."
        onConfirm={() => { setSure(false); audio.stopSay(); void natural.remove().then(look); }} onCancel={() => setSure(false)} />
    </Section>
  );
}
