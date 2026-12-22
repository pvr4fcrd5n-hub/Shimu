/**
 * Opciones → "Voces grabadas": keeps every recorded line on this device, so stories and films are read
 * with their own voice without a connection. Nothing is saved in the game: what is kept is asked to the
 * browser's cache. Not shown while there are no recordings (docs/VOICES.md).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveEnd } from '../../../audio';
import { useApp } from '../../app/context';
import { Button, Icon, ProgressBar } from '../../kit';
import { Section } from './common';

export const mb = (bytes: number): string => { const n = bytes / 1e6; return `${n < 10 ? Math.max(0.1, n).toFixed(1) : Math.round(n)} MB`; };

export const SORRY: Partial<Record<SaveEnd, string>> = {
  space: 'No hay espacio suficiente en este dispositivo. Libera un poco e inténtalo otra vez.',
  network: 'Se cortó la conexión. Lo que ya llegó está guardado: toca otra vez para seguir.',
};

export function VoicesRow() {
  const { clips } = useApp().audio;
  /** Bytes kept here; null = not known yet, or this browser cannot keep them. */
  const [have, setHave] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState('');
  const stop = useRef<AbortController | null>(null);
  const look = async (): Promise<void> => { await clips.ready(); const s = await clips.saved(); setHave(s ? s.bytes : null); };
  useEffect(() => { void look(); return () => stop.current?.abort(); }, []);

  if (!clips.count || have === null) return null;
  const all = clips.bytes, done = have >= all;
  const save = async (): Promise<void> => {
    if (busy) return;
    const ac = stop.current = new AbortController();
    setBusy(true); setSorry('');
    const end = await clips.saveAll(b => { if (!ac.signal.aborted) setHave(b); }, ac.signal);
    if (ac.signal.aborted) return;
    setBusy(false); setSorry(SORRY[end] ?? '');
    void look();
  };
  return (
    <Section title="Voces grabadas" icon="speaker" tone="peach">
      <div class="s-parent__voices" data-voices={done ? 'saved' : busy ? 'saving' : 'some'}>
        <p class="s-parent__muted">Los cuentos, las películas y los amigos se oyen con su voz aunque no haya internet.</p>
        {busy && <ProgressBar value={have} max={all} label="Guardando las voces" />}
        {done
          ? <p class="s-parent__voices-ok" role="status"><Icon name="check" size={26} /> Guardadas</p>
          : <Button variant="secondary" size="md" icon="save" disabled={busy} onClick={() => void save()}>{busy ? 'Guardando…' : `Guardar en este dispositivo (${mb(all - have)})`}</Button>}
        {sorry && <p class="s-parent__muted" role="status">{sorry}</p>}
      </div>
    </Section>
  );
}
