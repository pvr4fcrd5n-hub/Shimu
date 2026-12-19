/**
 * The card of a tab that is no longer the one that plays (src/app/tabOwner.ts): the game was
 * opened in a newer tab. It covers everything; "Jugar aquí" reloads this tab, which makes it the
 * newest one (and the other tab then shows this card).
 */
import { render } from 'preact';
import { useState } from 'preact/hooks';
import '../ui/styles/index.css';
import { Button, Card, EmptyState } from '../ui/kit';
import './tabAway.css';

function TabAway({ onPlayHere }: { onPlayHere: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div class="tab-away" role="alertdialog" aria-modal="true" aria-label="Shimu se abrió en otra pestaña">
      <Card padding="lg" enter class="tab-away__card">
        <EmptyState
          icon="home"
          title="Shimu se abrió en otra pestaña."
          text="Tu avance está guardado. ¿Quieres jugar aquí?"
          action={<Button size="lg" icon="play" busy={busy} onClick={() => { if (busy) return; setBusy(true); onPlayHere(); }}>Jugar aquí</Button>}
        />
      </Card>
    </div>
  );
}

/** Shows the card over the whole page (once). The game under it can no longer be touched. */
export function showTabAway(onPlayHere: () => void): void {
  if (document.getElementById('tab-away')) return;
  const host = document.createElement('div');
  host.id = 'tab-away';
  document.body.appendChild(host);
  for (const id of ['app', 'world']) document.getElementById(id)?.setAttribute('inert', '');
  render(<TabAway onPlayHere={onPlayHere} />, host);
}
